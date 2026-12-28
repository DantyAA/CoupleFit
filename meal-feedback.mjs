import {nutritionPlan} from './nutrition-plan.mjs';
import {paintDiary,foodLines} from './energy-diary.mjs';
import {analysisDisclosure} from './analysis-disclosure.mjs';
import {energyBalance,energyRange} from './energy-balance.mjs';
import {FOOD_ENTRIES,shanghaiClock} from './health-daily-tasks.mjs';
let backend,snapshot,version=0,readVersion=0,rows=[],budget,busy=new Set(),dirty=new Set(),queued=new Set(),notice='',energyMeals=null,energyFeedback=null,energy=null,energyState='missing',energyBusy=false,energyTimer,batch=false,mealTimer,mealPollUntil=0,billing=null,billingLastGood=null,billingAt=0,billingBusy=false,billingTimer;
let completedTextMeals='';
const $=id=>document.getElementById(id),node=(tag,text)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;return n;};
const range=r=>r?.minKcal!=null&&r?.maxKcal!=null?`${r.minKcal}–${r.maxKcal} kcal`:null;
function breakdown(panel,result){
 if(!result.items?.length&&!result.needsInfo?.length&&!result.advice)return;
 const details=node('details'),toggle=analysisDisclosure('分析','完整饮食分析');details.append(toggle);
 if(result.advice)details.append(node('p',result.advice));
 const table=node('table');table.className='meal-breakdown';table.append(node('caption','逐项热量依据'));
 for(const item of result.items||[]){const row=node('tr'),name=node('th',item.name+' · '+item.portion);name.scope='row';row.append(name,node('td',range(item)||'—'));table.append(row);}if(result.items?.length)details.append(table);
 panel.append(details);
}
let goals={};
const goalKey=()=>backend?.diaryOwner?'couplefit-diary-'+backend.diaryOwner:null;
const goalForm=$('goalForm'),goalSummary=$('diaryGoal').querySelector('summary');
function previewGoal(){
 const input=Object.fromEntries(new FormData(goalForm));
 const preview=$('goalPreview'),submit=goalForm.querySelector('button');
 goalForm.querySelector('small').textContent='';
 submit.disabled=true;
 preview.dataset.error='false';
 if(Object.values(input).some(v=>!v)){
  preview.textContent='填完后自动显示每日热量和三大营养素。';
  return;
 }
 const start=shanghaiClock().day;
 const plan=nutritionPlan(input,start);
 if(plan.error||!goalForm.checkValidity()){
  preview.dataset.error='true';
  preview.textContent=plan.error||'请核对输入，体重和身高最多保留一位小数。';
  return;
 }
 const {days,kcal,maintenance,carbs,protein,fat}=plan;
 const diff=kcal-maintenance;
 preview.replaceChildren(node('strong','建议每天约 '+kcal+' 千卡'),
  node('span','碳水 '+carbs+' 克 · 蛋白质 '+protein+' 克 · 脂肪 '+fat+' 克'),
  node('span',days+' 天 · 维持约 '+maintenance+' 千卡/天'+(diff?' · 每天'+(diff>0?'增加':'减少')+Math.abs(diff)+' 千卡':'')),
  node('span','静息代谢估算 × 活动系数，按每公斤约 7700 千卡粗算调整量。供能比例为 50% / 20% / 30%，实际进度因人而异。'));
 submit.disabled=false;
 return {...plan,input,start};
}
function loadGoals(){
 goals={};
 try{if(goalKey())goals=JSON.parse(localStorage.getItem(goalKey()))||{};}catch{}
 goalForm.reset();
 goalForm.elements.sex.value=backend?.role==='女方'?'女':backend?.role==='男方'?'男':'';
 for(const field of goalForm.querySelectorAll('input,select')){
  if(goals.input?.[field.name])field.value=goals.input[field.name];
 }
 $('diaryGoal').open=false;
 previewGoal();
}
function activeGoals(){
 const expired=goals.input&&goals.input.date<=shanghaiClock().day;
 goalSummary.textContent=expired?'计划已到期 · 更新体重重新计算':goals.kcal?
  (goals.input?'每日约 '+goals.kcal+' 千卡 · 调整计划':'原目标 '+goals.kcal+' 千卡 · 重新计算'):'计算我的每日目标';
 return expired?{}:goals;
}
goalForm.addEventListener('input',previewGoal);
$('diaryGoal').addEventListener('toggle',()=>{if($('diaryGoal').open)previewGoal();});
goalForm.addEventListener('submit',event=>{
 event.preventDefault();
 const next=previewGoal();
 if(!next)return;
 try{
  if(!goalKey())throw Error();
  localStorage.setItem(goalKey(),JSON.stringify(next));
 }catch{goalForm.querySelector('small').textContent='无法保存到此设备。';return;}
 goals=next;paint();$('diaryGoal').open=false;
});
function paint(){
 for(const [kind,label]of Object.entries(FOOD_ENTRIES)){const item=document.querySelector(`.task-photo-group[data-kind="${kind}"]`);if(!item)continue;let badge=item.querySelector('.meal-energy');if(!badge){badge=node('span');badge.className='meal-energy';item.querySelector('summary').insertBefore(badge,item.querySelector('.meal-chevron'));}let panel=item.querySelector('.meal-feedback');if(!panel){panel=node('div');panel.className='meal-feedback';item.querySelector('.meal-content').append(panel);}const expanded=panel.querySelector('details')?.open;panel.replaceChildren();const source=snapshot?.tasks?.meals?.[kind],row=rows.find(r=>r.member===snapshot?.member&&r.kind===kind),stale=dirty.has(kind);const estimate=range(row?.result),saved=!!(source&&!source.skipped&&(source.photos?.length||source.notes));
 const header=item.querySelector('summary');
 const existing=header.querySelector('.food-icon img');
 header.querySelector('.diary-foods')?.remove();
 if(!stale&&!source?.skipped&&row?.status==='ready'&&!busy.has(kind)){
  const lines=foodLines(row.result),icon=lines.querySelector('.food-icon');
  header.append(lines);
  const path=source?.photos?.[0];
  if(icon&&path&&backend?.photo){
   if(existing?.photoPath===path)icon.replaceChildren(existing);
   else{
    const photo=new Image(44,44);photo.alt='本餐照片';photo.photoPath=path;
    const fallback=icon.textContent;
    photo.onerror=()=>{photo.parentElement?.replaceChildren(fallback);};
    icon.replaceChildren(photo);
    const host=backend;
    host.photo(path).then(url=>{if(host===backend&&photo.isConnected)photo.src=url;}).catch(()=>{photo.parentElement?.replaceChildren(fallback);});
   }
  }
 }
 badge.textContent=!stale&&row?.status==='ready'&&estimate?Math.round((row.result.minKcal+row.result.maxKcal)/2)+' 千卡':source?.skipped?'没吃':saved?(row?.status==='failed'?'分析未完成':row?.status==='ready'?source.photos?.length?'图片待辨认':'文字待估算':'等待分析'):kind==='snack'?'':'待记录';
 if(!backend||!snapshot){panel.hidden=true;continue;}panel.hidden=false;
 if(!stale&&(busy.has(kind)||row?.status==='processing')){badge.textContent='AI 分析中';panel.append(node('p','AI 分析中'));continue;}
 if(stale){badge.textContent='待保存';panel.append(node('p','本餐已修改。保存后重新分析，旧估算不计入当前合计。'));continue;}
 if(row?.status==='ready'&&!estimate){panel.append(node('p','正在更新本餐热量估算…'));continue;}
 if(row?.status==='ready'){panel.append(node('strong',estimate?'整餐估算 '+estimate:'暂不能可靠估算热量'),node('p',(row.result.foods||[]).join('、')));breakdown(panel,row.result);if(expanded)panel.querySelector('details')?.setAttribute('open','');}
 else panel.append(node('p',source?.skipped?'如实记录即可，无需识别。':row?.status==='failed'?'识别未成功，记录和图片仍已保存。':saved?'本餐已保存，等待热量估算。':'保存本餐后分析食物与热量，识别只提供估算。'));

 }
 const ledger=$('dailyEnergyLedger');
 const changed=snapshot&&$('taskActivity')&&$('taskActivity').value.trim()!==(snapshot.tasks?.activity||'').trim();
 if(ledger){
 const meals=snapshot?.tasks?.meals||energyMeals||{};
 const pending=new Set([...dirty,...busy]);
 const feedback=(energyFeedback||rows).filter(row=>!pending.has(row.kind));
 const e=energyBalance(meals,feedback,snapshot?.member,pending,energyState==='ready'?energy:null);
 const parts=Object.keys(FOOD_ENTRIES).flatMap(kind=>{
  const meal=meals?.[kind];
  const r=feedback.find(x=>x.member===snapshot?.member&&x.kind===kind&&x.status==='ready')?.result;
  if(kind==='snack'&&!meal?.notes&&!meal?.photos?.length&&!meal?.hasNotes&&!meal?.photoCount&&!r)return [];
  return [{kind,result:r,skipped:!dirty.has(kind)&&meal?.skipped,range:!dirty.has(kind)&&r?.minKcal!=null&&r?.maxKcal!=null?[r.minKcal,r.maxKcal]:null}];
 });
 paintDiary($('checkDial'),{...e,intake:e.count||e.complete?e.intake:null,...(changed?{exercise:null,total:null,balance:null}:{})},parts,activeGoals());
 const advice=parts.filter(m=>m.range&&!m.skipped&&m.result?.advice).map(m=>node('p',FOOD_ENTRIES[m.kind]+' · '+m.result.advice));
 $('mealAdvice').replaceChildren(...(advice.length?advice:[node('p','保存餐食并完成分析后，这里会显示逐餐建议。')]));

 $('mealEnergyTotal').textContent=e.count?energyRange(e.intake)+(e.complete?'':' · 未齐'):e.complete?'0 kcal（已记录未进食）':'待识别';
 for(const key of ['natural','exercise','total'])ledger.querySelector(`[data-energy=${key}]`).textContent=changed&&key!=='natural'?'保存后重算':key==='exercise'&&e.noExercise?'0 kcal（无运动记录）':energyRange(e[key])+(key==='natural'&&e.fallback?' · 低活动估算':'');
 const balance=ledger.querySelector('[data-energy=balance]');
 balance.textContent=changed?'运动已修改，保存后更新缺口。':e.balance?e.balance[0]>=0?'按已记录内容，估算缺口 '+energyRange(e.balance):e.balance[1]<0?'按已记录内容，估算盈余 '+energyRange([-e.balance[1],-e.balance[0]]):'摄入与消耗区间重叠，暂不能确定缺口。':'信息未齐，暂不计算缺口；未识别项不按 0 计算。';
 ledger.querySelector('[data-energy=evidence]').textContent=!changed&&energyState==='ready'?(energy?.evidence||'').replace(/\bnull\b/g,'未单独记录'):'';
 $('energyStatus').textContent=changed?'运动已修改，请保存。':(energyBusy||energyState==='processing')?'AI 分析中':dirty.size?'饮食有未保存修改，保存后自动更新综合计算。':energyState==='ready'?'已根据已保存记录自动更新 · 单位 kcal':energyState==='budget'?'AI 服务暂停，记录仍可保存。':energyState==='failed'?'自动分析未完成，资料已保存；下次提交或重新进入时自动重试。':'根据已保存的饮食、运动和体测记录自动计算。';
 }
 const service=$('mealAiStatus');if(service)service.textContent=notice||'';
 const setting=$('aiBudgetStatus'),meter=$('aiBudgetMeter');
 if(setting)setting.textContent=backend?'仅统计 AI 用量，应用内不设金额和调用次数上限。':'登录后查看 AI 使用情况。';
 if(meter)meter.hidden=true;
 const actual=$('aiActualCost');
 if(actual){
  const messages={billing_not_connected:'费用配置暂未生效，稍后自动重试。',billing_configuration_error:'项目编号配置有误，请检查服务端 OPENAI_PROJECT_ID。',billing_permission_required:'账单读取权限不足，请检查服务端管理密钥权限。',billing_rate_limited:'账单服务暂时繁忙，稍后自动刷新；不影响图片分析。',billing_unavailable:'费用暂时读取失败，正在自动重试；不影响图片分析。'};
  const shown=billing?.state==='ready'?billing:billingLastGood?.periodStart?.startsWith(new Date().toISOString().slice(0,7))?billingLastGood:null;
  actual.textContent=shown?`本项目本月已记录费用：$${shown.amount.toFixed(6)} USD` :!backend?'登录后直接查看本月费用。':messages[billing?.state]||'正在读取 OpenAI 实际费用…';
  const updated=$('aiBillingUpdated');if(updated)updated.textContent=shown?`更新于 ${new Date(shown.queriedAt).toLocaleString('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'})} · ${billing?.state==='ready'?'UTC 月度账期 · OpenAI 费用可能延迟入账':'上次成功读取的真实金额，正在重试刷新'}`:'';
 }
}
async function loadBilling(){
 const host=backend,v=version;if(!host?.billing||billingBusy||Date.now()-billingAt<(billing?.state==='ready'?300000:15000))return;
 clearTimeout(billingTimer);billingBusy=true;paint();
 try{const value=await host.billing();if(host===backend&&v===version){
  billing=value?.state==='ready'&&!Number.isFinite(value.amount)?{state:'billing_unavailable'}:value;
  billingAt=Date.now();if(billing?.state==='ready')billingLastGood=billing;
 }}catch{if(host===backend&&v===version){billing={state:'billing_unavailable'};billingAt=Date.now();}}
 finally{if(host===backend&&v===version){billingBusy=false;paint();if(billing?.state==='billing_unavailable'&&billingVisible())billingTimer=setTimeout(()=>{if(host===backend&&v===version&&billingVisible())void loadBilling();},15050);}}
}

const billingVisible=()=>!document.hidden&&document.body.dataset.screen==='settings';
window.addEventListener('cf-screen-changed',()=>{if(billingVisible())void loadBilling();});
document.addEventListener('visibilitychange',()=>{if(billingVisible())void loadBilling();});
setInterval(()=>{if(billingVisible())void loadBilling();},60000);

export function markMealFeedbackDirty(kind){dirty.add(kind);paint();}
function pollMeals(){clearTimeout(mealTimer);if(Date.now()>=mealPollUntil)return;mealTimer=setTimeout(()=>{if(!document.hidden)void load();else pollMeals();},2500);}
async function load(){const host=backend,v=version,day=snapshot?.day,read=++readVersion;if(!host?.feedback||!day)return;try{const data=await host.feedback(day);if(host!==backend||v!==version||day!==snapshot?.day||read!==readVersion)return;rows=data.rows||[];const completed=rows.filter(row=>{const meal=snapshot.tasks?.meals?.[row.kind];return row.member===snapshot.member&&row.status==='ready'&&meal?.notes&&!meal?.photos?.length&&Number.isFinite(row.result?.minKcal)&&Number.isFinite(row.result?.maxKcal);}).map(row=>row.kind+':'+snapshot.tasks.meals[row.kind].notes).sort();const key=completed.length?day+':'+completed.join(','):'';if(key!==completedTextMeals){completedTextMeals=key;window.dispatchEvent(new Event('cf-text-meal-progress'));}energyFeedback=null;feedbackLoaded=true;budget=data.budget;paint();if(rows.some(r=>r.member===snapshot.member&&r.status==='processing')||busy.size)pollMeals();return true;}catch{if(host===backend){if($('mealAiStatus'))$('mealAiStatus').textContent='热量分析状态读取失败，普通保存不受影响。';pollMeals();}}}
async function analyze(kind){const host=backend,day=snapshot?.day,v=version;if(!host?.analyzeMeal||!day)return;if(busy.has(kind)){queued.add(kind);return;}busy.add(kind);mealPollUntil=Date.now()+135000;pollMeals();notice='';paint();try{const result=await host.analyzeMeal(day,kind);if(v!==version||host!==backend)return;if(result?.state==='budget')notice='AI 分析已暂停，可在设置查看服务状态。记录仍可保存。';else if(result?.state==='provider_unavailable')notice='AI 服务暂不可用，记录已保存。';await load();if(result?.state==='budget')notice='AI 分析已暂停，可在设置查看服务状态。记录仍可保存。';}catch{if(host===backend){notice='分析请求失败，记录已保存。请检查服务商余额或网络。';await load();}}finally{if(v===version){busy.delete(kind);paint();if(queued.delete(kind))void analyze(kind);}}}
let energyRevision=0,mealStart,feedbackLoaded=false;
export function refreshSavedEnergy(){
 clearTimeout(energyTimer);
 const revision=++energyRevision;
 energy=null;energyState='missing';paint();
 if(!energyBusy)void refreshEnergy(revision);
}
async function refreshEnergy(revision,analyze=true){
 const host=backend,day=snapshot?.day,v=version;
 if(!host?.energy||!day)return;
 const active=()=>host===backend&&v===version&&day===snapshot?.day&&revision===energyRevision;
 try{
  const data=await host.energy(day);
  if(!active())return;
  energyMeals=data?.meals||null;energyFeedback=feedbackLoaded?null:data?.feedback||null;
  energy=data?.result||null;energyState=data?.status||'missing';paint();
  if(energyState==='processing'){
   energyTimer=setTimeout(()=>{if(active())void refreshEnergy(revision,false);},2500);
   return;
  }
  if(!analyze||!data?.hasSource||energyState==='ready')return;
  energyBusy=true;paint();
  try{
   const r=await host.analyzeEnergy(day);
   if(!active())return;
   if(['ready','cached'].includes(r?.state))await refreshEnergy(revision,false);
   else energyState=r?.state==='budget'?'budget':'failed';
  }finally{
   if(host===backend&&v===version){
    energyBusy=false;
    // Coalesce all saves during inference into one fresh read.
    if(!active())void refreshEnergy(energyRevision);
    paint();
   }
  }
 }catch{if(active()){energyState='failed';paint();}}
}
export async function analyzeSavedMeals(changed){
 // A successful save is authoritative even if a concurrent poll returns stale rows.
 if(changed){
  clearTimeout(mealStart);
  await Promise.all(changed.map(analyze));
  return;
 }
 const v=version;batch=true;clearTimeout(mealStart);try{if(!await load())return;for(const kind of Object.keys(FOOD_ENTRIES)){if(v!==version)return;const source=snapshot?.tasks?.meals?.[kind],row=rows.find(r=>r.member===snapshot?.member&&r.kind===kind);if((!['ready','processing'].includes(row?.status)||(row?.status==='ready'&&row.result?.minKcal==null&&source?.photos?.length&&Number(row.result?.visionVersion||0)<2))&&source&&!source.skipped&&(source.photos?.length||source.notes))await analyze(kind);}}finally{if(v===version){batch=false;}}}
export function setMealFeedbackSnapshot(value,changed){feedbackLoaded=false;clearTimeout(mealTimer);mealPollUntil=Date.now()+135000;snapshot=value;energyMeals=null;energyFeedback=null;rows=[];dirty.clear();energy=null;energyState='missing';paint();void load();refreshSavedEnergy();clearTimeout(mealStart);if(changed)void analyzeSavedMeals(changed);else mealStart=setTimeout(()=>{if(!batch)void analyzeSavedMeals();},800);}
export function setMealFeedbackBackend(value){clearTimeout(mealStart);completedTextMeals='';billing=null;billingLastGood=null;billingAt=0;billingBusy=false;clearTimeout(billingTimer);clearTimeout(mealTimer);mealPollUntil=0;clearTimeout(energyTimer);energyMeals=null;energyFeedback=null;energy=null;energyState='missing';energyBusy=false;batch=false;backend=value;loadGoals();snapshot=null;++version;rows=[];budget=null;busy=new Set();dirty=new Set();queued=new Set();notice='';paint();if(billingVisible())void loadBilling();}

// Dismiss the local explanation without changing the calculation or record.
addEventListener('keydown',event=>{if(event.key==='Escape')document.querySelector('.diary-more')?.removeAttribute('open');});
document.addEventListener('click',event=>{const tip=document.querySelector('.diary-more[open]');if(tip&&!tip.contains(event.target))tip.removeAttribute('open');});

document.getElementById('taskActivity')?.addEventListener('input',paint);
