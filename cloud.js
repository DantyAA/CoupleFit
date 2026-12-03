import {createPetRewardClient} from './game/pet-reward-client.mjs';
import {createPetGrowthClient} from './game/pet-growth-client.mjs';
import {createSharedHomeClient} from './game/shared-home-client.mjs';
import {createCoupleClient} from './game/couple-client.mjs';
// Static source remains usable without a build; production bundles the SDK for offline startup.
let createClient;
try { ({createClient} = import.meta.env?.PROD
 ? await import('@supabase/supabase-js')
 : await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.90.0/+esm')); }
catch { document.getElementById('authStatus').textContent='云端组件暂不可用，当前记录仅保存在本机。'; document.getElementById('mode').textContent='本机模式 · 记录仅保存在本机，未同步'; }
if(createClient){
const sb=createClient('https://uaedhyqvaiazpvfsixqg.supabase.co','sb_publishable_Uwj6ZDUgUtkJ9w-UCinUCQ_wAglezjG');const $=id=>document.getElementById(id);let member=null,user=null,cloudRows=[];const msg=s=>$('authStatus').textContent=s;
// Account-bound cloud preview and explicit free adoption; local saves remain separate.
let gameReadVersion=0,gameAccountVersion=0,gameSnapshot=null,gameBusy=false,loggingOut=false,accountChecking=true,stagePreview=null;
const gameNames={'1f430':'兔兔','1f431':'猫咪','1f436':'小狗','1f43b':'小熊','1f43c':'熊猫','1f98a':'狐狸','1f427':'企鹅','1f439':'仓鼠','1f9a6':'水獭'};
function clearGamePreview(message,canRefresh=false){gameSnapshot=null;clearStageReview();$('cloudReviewPanel').hidden=true;$('cloudReviewStage').replaceChildren();$('cloudStageForm').hidden=true;$('cloudStageSummary').textContent='';$('cloudAdoptForm').hidden=true;$('cloudPetData').hidden=true;$('cloudPetWallet').textContent='';$('cloudPetList').replaceChildren();$('cloudCreditForm').hidden=true;$('cloudCareProgress').textContent='';$('cloudDailyCredits').replaceChildren();$('cloudClaimCare').disabled=true;$('cloudClaimCare').dataset.locked='true';$('cloudPetStatus').textContent=message;$('cloudPetRefresh').disabled=!canRefresh}
function renderDailyCredits(data){
 const list=$('cloudDailyCredits');list.replaceChildren();
 if(!data.dailyCredits){const li=document.createElement('li');li.textContent='今日记录明细暂不可用；可核对服务端记录。';list.append(li);return}
 const slots={meal:'均衡饮食',activity:'活动 / 恢复',sleep:'照顾睡眠',measurement:'体测'},kinds={meal:'均衡饮食',movement:'计划内合理运动',rest:'主动休息 / 恢复',sleep:'照顾睡眠',measurement:'已保存云端体测'};
 for(const [slot,label] of Object.entries(slots)){const row=data.dailyCredits.find(r=>r.slot===slot),pet=row&&data.pets.find(p=>p.species===row.species),li=document.createElement('li');li.textContent=label+'：'+(!row?'尚未记录（无需补做）':kinds[row.kind]+' 已记录 · '+(pet?'成长归属：'+(pet.name||gameNames[pet.species]):'经验尚未分配，可确认归属，不重复领取资源'));list.append(li)}
}
const validCount=n=>Number.isSafeInteger(n)&&n>=0;
 const stageModes={observe:'观察与均衡习惯',maintain:'维持与稳定',recover:'主动恢复'};
 function validStageGoal(s){
   const g=s.stageGoal, start=Date.parse(g?.stage_start),end=Date.parse(g?.stage_end),day=Date.parse(s.serverDay),anchor=Date.parse('2026-12-02'),ms=86400000;
   return !!g&&/^\d{4}-\d{2}-\d{2}$/.test(g.stage_start)&&/^\d{4}-\d{2}-\d{2}$/.test(g.stage_end)&&start>=anchor&&(start-anchor)%(14*ms)===0&&end-start===13*ms&&day>=start&&day<=end&&validCount(g.version)&&Object.hasOwn(stageModes,g.mode)&&Number.isInteger(g.target)&&g.target>=1&&g.target<=14;
 }
 function renderStageGoal(s){
   const form=$('cloudStageForm'),summary=$('cloudStageSummary'),movement=$('cloudCreditKind').querySelector('[value="movement"]');
   form.hidden=!validStageGoal(s);
   movement.disabled=!form.hidden&&s.stageGoal.mode==='recover';
   if(form.hidden){summary.textContent='云端阶段安排暂不可用；请勿将本机安排视为已同步。';return;}
   const g=s.stageGoal;
   summary.textContent=g.stage_start+' 至 '+g.stage_end+' · '+stageModes[g.mode]+' · 自主目标 '+g.target+' 天'+(g.version?' · 版本 '+g.version:' · 尚未保存个人安排');
   $('cloudStageMode').value=g.mode;$('cloudStageTarget').value=g.target;
 }
 $('cloudStageForm').onsubmit=async e=>{
   e.preventDefault();
   const s=gameSnapshot, mode=$('cloudStageMode').value,target=Number($('cloudStageTarget').value);
   if(gameBusy||!s||!validStageGoal(s)||!user||!member||!Object.hasOwn(stageModes,mode)||!Number.isInteger(target)||target<1||target>14)return;
   const g=s.stageGoal, account=gameAccountVersion,owner=user.id;
   const current=()=>account===gameAccountVersion&&user?.id===owner&&!!member;
   setGameBusy(true);$('cloudPetActionStatus').textContent='正在保存本人云端安排…';
   try{
     const {data,error}=await sb.rpc('cf_save_current_stage_goal',{p_stage:g.stage_start,p_version:g.version,p_mode:mode,p_target:target});
     if(!current())return;
     if(error)throw error;
     if(data?.user_id!==owner||data.stage_start!==g.stage_start||data.mode!==mode||data.target!==target||!validCount(data.version)||data.version<Math.max(1,g.version))throw Error('unexpected goal response');
     $('cloudPetActionStatus').textContent='本人云端安排已确认；历史奖励保持不变。';
   }catch(error){
     if(!current())return;
     $('cloudPetActionStatus').textContent=error?.code==='40001'?'阶段或另一设备的安排已变化；正在刷新，请核对后自行修改。':'未能确认安排保存结果，已请求刷新；不会自动重试。';
   }finally{
     if(current()){try{await refreshGamePreview()}finally{if(current())setGameBusy(false)}}
   }
 };

 const stageActions={continue:'继续当前安排',adjust:'调整个人安排',recover:'优先休息恢复',consult:'咨询专业人士'};
 const stageMetrics={weight:['体重','斤'],fat:['体脂率','个百分点'],muscle:['骨骼肌量','kg'],water:['身体水分率','个百分点'],sleep:['睡眠','小时']};
 const stageDayMs=86400000,stageAnchor=Date.parse('2026-12-02');
 function clearStageReview(message=''){
   stagePreview=null;$('cloudReviewForm').hidden=true;$('cloudReviewStatus').textContent=message;
   $('cloudReviewMetrics').replaceChildren();$('cloudReviewAction').value='';
 }
 function renderStageReviewSelector(s){
   const select=$('cloudReviewStage');select.replaceChildren();clearStageReview();
   const current=validStageGoal(s)?Date.parse(s.stageGoal.stage_start):stageAnchor;
   // Completed periods only; no automatic read or write.
   const stages=(current-stageAnchor)/(14*stageDayMs);
   $('cloudReviewPanel').hidden=!(Number.isSafeInteger(stages)&&stages>0);
   if($('cloudReviewPanel').hidden)return;
   for(let i=stages-1;i>=0;i--){
     const from=stageAnchor+i*14*stageDayMs,option=document.createElement('option');
     option.value=new Date(from).toISOString().slice(0,10);
     option.textContent=option.value+' 至 '+new Date(from+13*stageDayMs).toISOString().slice(0,10);
     select.append(option);
   }
 }
 function validStagePreview(p,stage){
   const r=p?.report;
   if(!r||r.rule_version!==1||r.stage_start!==stage||Date.parse(r.stage_end)-Date.parse(stage)!==13*stageDayMs||
      !validCount(p.revision)||typeof p.awarded!=='boolean'||
      (p.revision===0?(p.action!==null||p.awarded):!Object.hasOwn(stageActions,p.action))||
      !Object.hasOwn(stageModes,r.goal_mode)||!validCount(r.goal_version)||!Number.isInteger(r.goal_target)||r.goal_target<1||r.goal_target>14||
      ![r.care_days,r.rest_days,r.special_days].every(n=>validCount(n)&&n<=14)||r.rest_days>r.care_days||
      typeof r.met!=='boolean'||r.met!==(r.care_days>=r.goal_target)||typeof r.trend_available!=='boolean')return false;
   return Object.keys(stageMetrics).every(k=>{
     const m=r.metrics?.[k];if(!m||![m.prior_n,m.recent_n].every(n=>validCount(n)&&n<=7))return false;
     return m.prior_n>=3&&m.recent_n>=3?[m.prior,m.recent,m.delta].every(Number.isFinite):[m.prior,m.recent,m.delta].every(v=>v===null);
   });
 }
 function renderStagePreview(p){
   stagePreview=p;const r=p.report;
   $('cloudReviewStatus').textContent='有效健康日 '+r.care_days+' / '+r.goal_target+' 天 · 恢复 '+r.rest_days+' 天 · 特殊状态 '+r.special_days+' 天 · '+(p.revision?'上次决定：'+stageActions[p.action]:'尚未确认')+' · '+(p.awarded?'已获得阶段星徽':'尚未获得阶段星徽')+'。'+(r.trend_available?'可观察多日趋势，不等同实际减脂或医学结论。':'趋势不足或有特殊状态，不作减脂结果判定。');
   const list=$('cloudReviewMetrics');list.replaceChildren();
   for(const [key,[label,unit]] of Object.entries(stageMetrics)){
     const m=r.metrics[key],li=document.createElement('li');
     li.textContent=label+'：'+(m.delta===null?'样本不足，暂不评价':(m.delta>0?'+':'')+m.delta.toFixed(1)+' '+unit)+'（有效日 '+m.prior_n+' / '+m.recent_n+'）';
     list.append(li);
   }
   $('cloudReviewAction').value='';$('cloudReviewForm').hidden=false;
 }
 function selectedCompletedStage(stage){
   return !!gameSnapshot&&validStageGoal(gameSnapshot)&&!$('cloudReviewPanel').hidden&&Array.from($('cloudReviewStage').options).some(o=>o.value===stage)&&Date.parse(stage)<Date.parse(gameSnapshot.stageGoal.stage_start);
 }
 async function loadStagePreview(stage,current){
   clearStageReview('正在读取本人阶段报告…');
   try{
     const {data,error}=await sb.rpc('cf_stage_review_preview',{p_start:stage});
     if(!current()||$('cloudReviewStage').value!==stage)return;
     if(error)throw error;
     if(!validStagePreview(data,stage))throw Error('unexpected stage preview');
     renderStagePreview(data);
   }catch(error){
     if(current())clearStageReview(['PGRST202','42883'].includes(error?.code)?'云端复核服务尚未部署。':'阶段报告暂不可用，请重新读取。');
   }
 }
 $('cloudReviewStage').onchange=()=>clearStageReview('请读取所选阶段。');
 $('cloudReviewRead').onclick=async()=>{
   const stage=$('cloudReviewStage').value;
   if(gameBusy||!user||!member||!selectedCompletedStage(stage))return;
   const owner=user.id,account=gameAccountVersion,current=()=>account===gameAccountVersion&&user?.id===owner&&!!member;
   setGameBusy(true);
   try{await loadStagePreview(stage,current)}finally{if(current())setGameBusy(false)}
 };
 $('cloudReviewForm').onsubmit=async e=>{
   e.preventDefault();
   const p=stagePreview,stage=$('cloudReviewStage').value,action=$('cloudReviewAction').value;
   if(gameBusy||!user||!member||!selectedCompletedStage(stage)||!validStagePreview(p,stage)||!Object.hasOwn(stageActions,action))return;
   const owner=user.id,account=gameAccountVersion,current=()=>account===gameAccountVersion&&user?.id===owner&&!!member;
   setGameBusy(true);$('cloudPetActionStatus').textContent='正在确认本人阶段复核…';
   try{
     const {data,error}=await sb.rpc('cf_confirm_stage_review',{p_start:stage,p_action:action,p_revision:p.revision,p_report:p.report});
     if(!current())return;if(error)throw error;
     const review=data?.review;
     if(![0,1].includes(data?.new_tokens)||review?.user_id!==owner||review.stage_start!==stage||review.action!==action||
        !validCount(review.revision)||review.revision<Math.max(1,p.revision))throw Error('unexpected review confirmation');
     $('cloudPetActionStatus').textContent=data.new_tokens?'本人阶段复核已确认，获得1枚星徽。':'本人阶段复核已确认，无新增星徽；已有奖励保留。';
   }catch(error){
     if(!current())return;
     $('cloudPetActionStatus').textContent=error?.code==='40001'?'阶段报告或另一设备的决定已变化；请核对新报告后自行确认。':'未能确认阶段复核结果，正在核对报告及钱包；不会自动重试。';
   }finally{
     if(current()){
       try{
         await refreshGamePreview();
         if(current()&&selectedCompletedStage(stage)){
           $('cloudReviewStage').value=stage;
           await loadStagePreview(stage,current);
         }
       }finally{if(current())setGameBusy(false)}
     }
   }
 };


async function refreshGamePreview(){
 const version=++gameReadVersion,owner=user?.id;
 if(!owner||!member){clearGamePreview('登录并绑定账号后可查看云端档案。');resetManagementAccount('登录后可读取本人评价。');return}
 clearGamePreview('正在读取本人云端档案…');
 try{
  const data=await createPetGrowthClient({client:sb}).read({expectedUserId:owner});
  if(version!==gameReadVersion||user?.id!==owner||!member)return;
  const names=gameNames;
  const stages={young:'幼年期',growing:'成长期',mature:'成熟期',companion:'陪伴期'};
  $('cloudPetWallet').textContent='星星 '+data.coins+' · 零食 '+data.food+' · 星徽 '+data.care.tokens;
  for(const pet of data.pets){
   const li=document.createElement('li');li.textContent=(pet.name||names[pet.species])+' · Lv.'+pet.level+' · '+pet.xp+' XP · '+stages[pet.stage]+(pet.scarf?' · 已解锁围巾':'')+(pet.keepsake?' · 已收藏挂饰':'');
   const form=document.createElement('form');form.className='cloud-rename-form';
   const label=document.createElement('label');label.textContent='修改 '+(pet.name||names[pet.species])+' 的名字';
   const input=document.createElement('input');input.type='text';input.required=true;input.maxLength=48;input.value=pet.name||names[pet.species];input.autocomplete='off';label.append(input);
   const button=document.createElement('button');button.type='submit';button.textContent='保存云端名字';input.disabled=button.disabled=gameBusy;
   form.append(label,button);li.append(form);form.onsubmit=e=>{e.preventDefault();void renameGamePet(pet,input.value)};
   const redeem=document.createElement('button');redeem.type='button';redeem.className='cloud-keepsake';
   redeem.textContent=pet.keepsake?'已收藏成长纪念挂饰':data.care.tokens<1?'纪念挂饰 · 需要1枚星徽':'兑换成长纪念挂饰 · 1枚星徽';
   redeem.dataset.locked=String(pet.keepsake||data.care.tokens<1);redeem.disabled=gameBusy||redeem.dataset.locked==='true';
   redeem.onclick=()=>void redeemGameKeepsake(pet);li.append(redeem);
   const purchases=document.createElement('div');purchases.className='cloud-purchases';
   for(const item of ['scarf','trip']){const button=document.createElement('button');button.type='button';button.className='cloud-buy-'+item;const state=gamePurchaseState(data,pet,item);button.textContent=state.label;button.dataset.locked=String(!state.allowed);button.disabled=gameBusy||!state.allowed;button.onclick=()=>void buyGameItem(pet,item);purchases.append(button)}
   li.append(purchases);$('cloudPetList').append(li);
  }
  if(!data.pets.length){const li=document.createElement('li');li.textContent='云端暂无已领养宠物；本机宠物未被迁移。';$('cloudPetList').append(li)}
  gameSnapshot=data;
  const cp=$('cloudCreditPet');cp.replaceChildren();for(const pet of data.pets){const option=document.createElement('option');option.value=pet.species;option.textContent=pet.name||names[pet.species];cp.append(option)}
  $('cloudCreditKind').value='';$('cloudCreditForm').hidden=!data.pets.length;
  renderDailyCredits(data);renderStageGoal(data);renderStageReviewSelector(data);
  $('cloudCareProgress').textContent='累计有效健康日 '+data.care.days+' 天 · 每7天可获1枚星徽；不限连续或领取期限。';
  if(data.care.available!==null)$('cloudCareProgress').textContent+=' 当前可领取 '+data.care.available+' 枚累计星徽（不含阶段奖励）。';
  $('cloudClaimCare').dataset.locked=String(data.care.days<7||data.care.available===0);$('cloudClaimCare').disabled=gameBusy||$('cloudClaimCare').dataset.locked==='true';
  const select=$('cloudSpecies');select.replaceChildren();
  for(const [id,label] of Object.entries(gameNames)){if(data.pets.some(p=>p.species===id))continue;const option=document.createElement('option');option.value=id;option.textContent=label;select.append(option)}
  $('cloudAdoptForm').hidden=!select.options.length;
  $('cloudPetData').hidden=false;$('cloudPetStatus').textContent='已读取本人云端档案 · 服务端日期 '+data.serverDay;$('cloudPetRefresh').disabled=gameBusy;
 }catch(error){
  if(version!==gameReadVersion||user?.id!==owner)return;
  const missing=['PGRST202','42883'].includes(error?.cause?.code);
  clearGamePreview(missing?'云端成长服务尚未部署；本机档案保持原样。':error?.code==='INVALID_RESPONSE'?'云端档案版本不兼容，未读取余额。':'暂时无法读取云端档案；未将错误当作零余额。',true);
 }
}
function setGameBusy(busy){gameBusy=busy;for(const el of $('cloudPetData').querySelectorAll('button,select,input'))el.disabled=busy||el.dataset.locked==='true';$('cloudPetRefresh').disabled=busy||!user||!member}
$('cloudAdoptForm').onsubmit=async e=>{
 e.preventDefault();const species=$('cloudSpecies').value;
 if(gameBusy||!gameSnapshot||!user||!member||!Object.hasOwn(gameNames,species)||gameSnapshot.pets.some(p=>p.species===species))return;
 const account=gameAccountVersion,owner=user.id,current=()=>account===gameAccountVersion&&user?.id===owner&&!!member;
 setGameBusy(true);$('cloudPetActionStatus').textContent='正在确认免费领养…';
 try{const {data,error}=await sb.rpc('cf_adopt_game_pet_bound',{p_expected_actor:owner,p_species:species});if(!current())return;if(error)throw error;if(data?.actor_id!==owner||data?.pet?.user_id!==owner||data?.pet?.species!==species)throw Error('unexpected adoption response');$('cloudPetActionStatus').textContent='免费领养已确认。'}
 catch{if(!current())return;$('cloudPetActionStatus').textContent='未能确认领养结果，已请求刷新；请核对云端档案后再操作。'}
 finally{if(current()){try{await refreshGamePreview()}finally{if(current())setGameBusy(false)}}}
};
async function renameGamePet(pet,rawName){
 if(gameBusy||!gameSnapshot||!user||!member||!gameSnapshot.pets.includes(pet))return;
 const name=rawName.trim(),length=Array.from(name).length;
 if(length<1||length>24||/[\u0000-\u001f\u007f-\u009f]/u.test(name)){$('cloudPetActionStatus').textContent='请输入1至24个字符，不含控制字符。';return}
 if(name===pet.name){$('cloudPetActionStatus').textContent='名字未变化。';return}
 const account=gameAccountVersion,owner=user.id,current=()=>account===gameAccountVersion&&user?.id===owner&&!!member;
 setGameBusy(true);$('cloudPetActionStatus').textContent='正在保存云端名字…';
 try{
  const {data,error}=await sb.rpc('cf_rename_game_pet_bound',{p_expected_actor:owner,p_species:pet.species,p_name:name,p_revision:pet.revision});
  if(!current())return;if(error)throw error;
  if(data?.actor_id!==owner||data?.pet?.species!==pet.species||data.pet.display_name!==name||!Number.isSafeInteger(data.pet.profile_revision)||data.pet.profile_revision<=pet.revision)throw Error('unexpected rename response');
  $('cloudPetActionStatus').textContent='云端名字已确认。';
 }catch(error){if(!current())return;$('cloudPetActionStatus').textContent=error?.code==='40001'?'另一设备已修改名字；正在刷新，请核对后自行决定是否修改。':'未能确认改名结果，已请求刷新；不会自动覆盖或重试。'}
 finally{if(current()){try{await refreshGamePreview()}finally{if(current())setGameBusy(false)}}}
}
async function redeemGameKeepsake(pet){
 if(gameBusy||!gameSnapshot||!user||!member||!gameSnapshot.pets.includes(pet)||pet.keepsake||gameSnapshot.care.tokens<1)return;
 const account=gameAccountVersion,owner=user.id,current=()=>account===gameAccountVersion&&user?.id===owner&&!!member;
 setGameBusy(true);$('cloudPetActionStatus').textContent='正在兑换永久纪念挂饰…';
 try{const result=await createPetRewardClient({client:sb}).redeemKeepsake({expectedUserId:owner,pet:pet.species});if(!current())return;$('cloudPetActionStatus').textContent=result.inserted?'永久纪念挂饰兑换已确认。':'该宠物已收藏纪念挂饰，不重复扣除星徽。'}
 catch{if(current())$('cloudPetActionStatus').textContent='未能确认兑换结果，已请求刷新；请核对收藏和星徽，不会自动重试。'}
 finally{if(current()){try{await refreshGamePreview()}finally{if(current())setGameBusy(false)}}}
}
function gamePurchaseState(snapshot,pet,item){
 if(item==='scarf')return pet.scarf?{allowed:false,label:'已永久解锁围巾'}:pet.xp<10?{allowed:false,label:'围巾 · 需要10经验'}:snapshot.coins<3?{allowed:false,label:'围巾 · 需要3颗星星'}:{allowed:true,label:'永久解锁围巾 · 3颗星星'};
 if(item==='trip')return pet.tripDay!==null&&pet.tripDay>snapshot.serverDay?{allowed:false,label:'旅行记录暂不可用'}:pet.tripDay===snapshot.serverDay?{allowed:false,label:'已记录今日旅行'}:pet.xp<30?{allowed:false,label:'旅行 · 需要30经验'}:snapshot.coins<2?{allowed:false,label:'旅行 · 需要2颗星星'}:{allowed:true,label:'记录宠物旅行 · 2颗星星'};
 return {allowed:false,label:'未知道具'};
}
async function buyGameItem(pet,item){
 const snapshot=gameSnapshot;if(gameBusy||!snapshot||!user||!member||!snapshot.pets.includes(pet)||!gamePurchaseState(snapshot,pet,item).allowed)return;
 const owner=user.id,account=gameAccountVersion,current=()=>account===gameAccountVersion&&user?.id===owner&&!!member;
 setGameBusy(true);$('cloudPetActionStatus').textContent='正在确认云端道具消费…';
 try{const result=await createPetRewardClient({client:sb}).spendItem({expectedUserId:owner,requestId:crypto.randomUUID(),pet:pet.species,item,day:snapshot.serverDay});if(!current())return;$('cloudPetActionStatus').textContent=result.inserted?(item==='scarf'?'云端围巾永久解锁已确认。':'云端旅行记录已确认；正式旅行场景尚未开放。'):'已确认此前的操作，不重复消费。'}
 catch{if(current())$('cloudPetActionStatus').textContent='未能确认消费结果，已请求刷新；请核对云端余额和记录，不会自动重试。'}
 finally{if(current()){try{await refreshGamePreview()}finally{if(current())setGameBusy(false)}}}
}
const creditKinds=['meal','movement','rest','sleep','measurement'];
$('cloudCreditForm').onsubmit=async e=>{
 e.preventDefault();const snapshot=gameSnapshot,species=$('cloudCreditPet').value,kind=$('cloudCreditKind').value;
 if(gameBusy||!snapshot||!user||!member||!creditKinds.includes(kind)||!snapshot.pets.some(p=>p.species===species))return;
 if(kind==='movement'&&validStageGoal(snapshot)&&snapshot.stageGoal.mode==='recover')return;
 const account=gameAccountVersion,owner=user.id,current=()=>account===gameAccountVersion&&user?.id===owner&&!!member;
 setGameBusy(true);$('cloudPetActionStatus').textContent='正在核对本人健康记录…';
 try{const result=await createPetRewardClient({client:sb}).claimCredit({expectedUserId:owner,kind,pet:species,day:snapshot.serverDay});if(!current())return;
  $('cloudPetActionStatus').textContent=(result.inserted?'云端健康记录已确认。':'此健康名额已记录，不重复发放资源。')+' 成长归属：'+(snapshot.pets.find(p=>p.species===result.pet)?.name||gameNames[result.pet])+'。';
 }catch(error){if(current())$('cloudPetActionStatus').textContent=error?.cause?.code==='22023'?'服务端未接受该记录；请核对服务端日期、已保存体测和个人恢复安排。不会自动重试。':'未能确认健康记录结果，已请求刷新；不会自动重试。'}
 finally{if(current()){try{await refreshGamePreview()}finally{if(current())setGameBusy(false)}}}
};
$('cloudClaimCare').onclick=async()=>{
 const snapshot=gameSnapshot;if(gameBusy||!snapshot||!user||!member||snapshot.care.days<7)return;
 const account=gameAccountVersion,owner=user.id,current=()=>account===gameAccountVersion&&user?.id===owner&&!!member;
 setGameBusy(true);$('cloudPetActionStatus').textContent='正在核对累计健康日…';
 try{const result=await createPetRewardClient({client:sb}).claimMilestones({expectedUserId:owner});if(current())$('cloudPetActionStatus').textContent=result.newTokens?'已确认领取 '+result.newTokens+' 枚纪念星徽。':'没有新的累计星徽可领取，已有收藏不受影响。'}
 catch{if(current())$('cloudPetActionStatus').textContent='未能确认星徽领取结果，已请求刷新；请核对钱包，不会自动重试。'}
 finally{if(current()){try{await refreshGamePreview()}finally{if(current())setGameBusy(false)}}}
};
$('cloudPetRefresh').onclick=()=>{if(!gameBusy){$('cloudPetActionStatus').textContent='';void refreshGamePreview()}};
let coupleReadVersion=0,coupleState=null,coupleBusy=false;
function resetCouple(message,enabled=false){++coupleReadVersion;coupleState=null;coupleBusy=false;$('coupleRefresh').disabled=!enabled;$('coupleCreate').hidden=true;$('coupleInvite').hidden=true;$('coupleJoin').hidden=true;$('coupleToken').value='';$('coupleSecret').value='';$('coupleSecretLabel').hidden=true;$('coupleStatus').textContent=message}
async function readCouple(){
 const owner=user?.id,account=gameAccountVersion,request=++coupleReadVersion;if(!owner||!member)return;
 const current=()=>request===coupleReadVersion&&account===gameAccountVersion&&user?.id===owner&&!!member;
 coupleBusy=true;$('coupleRefresh').disabled=true;$('coupleCreate').hidden=true;$('coupleInvite').hidden=true;$('coupleJoin').hidden=true;$('coupleSecret').value='';$('coupleSecretLabel').hidden=true;$('coupleStatus').textContent='正在读取绑定状态…';
 try{const state=await createCoupleClient({client:sb}).status(owner);if(!current())return;coupleState=state;
  $('coupleStatus').textContent=state.coupleId?(state.paired?'双人家园已绑定。':'家园已创建，等待伴侣加入。'):'尚未绑定双人家园。';
  $('coupleCreate').hidden=Boolean(state.coupleId);$('coupleJoin').hidden=Boolean(state.coupleId);$('coupleInvite').hidden=!state.coupleId||state.slot!==1||state.paired;
 }catch{if(current()){$('coupleStatus').textContent='无法读取绑定状态，请检查服务是否已部署。';coupleState=null}}
 finally{if(current()){coupleBusy=false;$('coupleRefresh').disabled=false}}
}
$('coupleRefresh').onclick=()=>{if(!coupleBusy)void readCouple()};
async function changeCouple(kind){
 const owner=user?.id,account=gameAccountVersion,state=coupleState;if(!owner||!member||!state||coupleBusy)return;
 const current=()=>account===gameAccountVersion&&user?.id===owner&&!!member;const token=$('coupleToken').value.trim();
 if(kind==='invite'&&!confirm('生成新邀请码会使之前的邀请码失效，继续吗？'))return;
 coupleBusy=true;$('coupleRefresh').disabled=true;$('coupleCreate').disabled=true;$('coupleInvite').disabled=true;$('coupleJoin').querySelector('button').disabled=true;$('coupleStatus').textContent='正在确认…';
 try{const api=createCoupleClient({client:sb});const result=kind==='create'?await api.create(owner):kind==='invite'?await api.invite(owner,state.coupleId):await api.join(owner,token);if(!current())return;
  $('coupleToken').value='';if(kind==='invite'){$('coupleSecret').value=result.invite;$('coupleSecretLabel').hidden=false;$('coupleStatus').textContent='邀请码已生成，请私下交给伴侣。'}else await readCouple();
 }catch(e){if(current()){$('coupleToken').value='';$('coupleSecret').value='';$('coupleSecretLabel').hidden=true;coupleState=null;$('coupleCreate').hidden=true;$('coupleInvite').hidden=true;$('coupleJoin').hidden=true;$('coupleStatus').textContent=e.message||'结果未确认，请先刷新状态。'}}
 finally{if(current()){coupleBusy=false;$('coupleRefresh').disabled=false;$('coupleCreate').disabled=false;$('coupleInvite').disabled=false;$('coupleJoin').querySelector('button').disabled=false}}
}
$('coupleCreate').onclick=()=>void changeCouple('create');$('coupleInvite').onclick=()=>void changeCouple('invite');$('coupleJoin').onsubmit=e=>{e.preventDefault();void changeCouple('join')};
let homeReadVersion=0;
function resetHomePreview(message,enabled=false){++homeReadVersion;$('cloudHomeRead').disabled=!enabled;$('cloudHomeStatus').textContent=message;$('cloudHomeList').replaceChildren()}
$('cloudHomeRead').onclick=async()=>{
 const owner=user?.id,account=gameAccountVersion,request=++homeReadVersion;if(!owner||!member)return;
 const current=()=>request===homeReadVersion&&account===gameAccountVersion&&user?.id===owner&&!!member;
 $('cloudHomeRead').disabled=true;$('cloudHomeList').replaceChildren();$('cloudHomeStatus').textContent='正在读取云端家具…';
 try{const snapshot=await createSharedHomeClient({client:sb}).readBound({expectedUserId:owner});if(!current())return;
  const names={bench:'长椅',lantern:'灯笼',planter:'花盆'};
  for(const item of snapshot.items){const li=document.createElement('li');li.textContent=names[item.kind]+' · '+(item.x===null?'已收起':`位置 ${item.x+1}, ${item.y+1}`);$('cloudHomeList').append(li)}
  $('cloudHomeStatus').textContent=snapshot.items.length?`已读取 ${snapshot.items.length} 件家具 · 云端版本 ${snapshot.version}`:'云端家园还没有家具。';
 }catch{if(current())$('cloudHomeStatus').textContent='无法读取云端家园，请检查家庭绑定或服务部署；本机农场未改变。'}
 finally{if(current())$('cloudHomeRead').disabled=false}
};
 // Private, explicit management evidence reads/writes, independent of the game snapshot.
 let managementRequest=0, managementPreview=null, managementBusy=false;
 const managementPanelControls=$('cloudManagementControls'), managementDay=$('cloudManagementDay'),
   managementForm=$('cloudManagementForm'), managementStatus=$('cloudManagementStatus');
 const managementUtcDay=()=>new Date().toISOString().slice(0,10);
 const validManagementDay=day=>typeof day==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(day)&&
   day>='2026-12-02'&&day<=managementUtcDay()&&Number.isFinite(Date.parse(day))&&new Date(day).toISOString().slice(0,10)===day;
 function validManagementPreview(p,day){
   if(!p||p.day!==day||!validCount(p.revision)||!p.answers||typeof p.answers!=='object'||Array.isArray(p.answers))return false;
   if(Object.entries(p.answers).some(([k,v])=>!managementRubric.some(([id])=>id===k)||typeof v!=='string'||!Object.hasOwn(managementStates,v)))return false;
   if(p.revision===0&&Object.keys(p.answers).length)return false;
   const expected=managementScore(p.answers),report=p.report;
   if(!report||report.rule!==1||report.coverage!==expected.coverage||report.score!==expected.score||
     report.needs_review!==expected.needsReview||!report.parts||Object.keys(report.parts).length!==expected.parts.length)return false;
   return expected.parts.every(x=>{
     const actual=report.parts[x.key];
     return !!actual&&actual.weight===x.weight&&actual.state===(x.state||null)&&actual.points===x.points;
   });
 }
 // Score sharing is explicit and never stores partner data locally.
 let sharePreview=null;
 const shareRead=$('cloudShareRead'),shareGrant=$('cloudShareGrant'),shareRevoke=$('cloudShareRevoke');
 const validShareDay=day=>validManagementDay(day)&&day<='2026-12-29';
 const shareUuid=id=>typeof id==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
 function validSharePreview(p,day,owner){
   if(!p||p.day!==day||!validCount(p.consent_version)||typeof p.partner_available!=='boolean'||
      (p.partner_available?(!shareUuid(p.partner_id)||p.partner_id===owner):p.partner_id!==null)||
      !(p.own_shared_revision===null||(p.partner_available&&p.consent_version>0&&Number.isSafeInteger(p.own_shared_revision)&&p.own_shared_revision>0)))return false;
   const q=p.partner_score;
   return q===null||(p.partner_available&&q?.rule===1&&Number.isSafeInteger(q.revision)&&q.revision>0&&
     Number.isFinite(q.score)&&q.score>=0&&q.score<=100&&Number.isInteger(q.score*2));
 }
 function savedScoreReady(day){
   const p=managementPreview;
   return validManagementPreview(p,day)&&p.revision>0&&p.report.score!==null&&managementRubric.every(([id])=>
     managementForm.querySelector('[data-cloud-management-field="'+id+'"]')?.value===(p.answers[id]||''));
 }
 function updateShareButtons(){
   const day=managementDay.value,p=sharePreview,available=!!user&&!!member&&validShareDay(day),ready=available&&validSharePreview(p,day,user?.id);
   shareRead.disabled=managementBusy||!available;
   shareGrant.disabled=managementBusy||!ready||!p.partner_available||!savedScoreReady(day)||p.own_shared_revision===managementPreview?.revision;
   shareRevoke.disabled=managementBusy||!ready;
 }

 // Explicit review of the exact server-issued pair; never store partner evidence locally.
 let confirmationPreview=null;
 const confirmationRead=$('cloudConfirmationRead'),confirmationAccept=$('cloudConfirmationAccept'),confirmationRevoke=$('cloudConfirmationRevoke');
 function validConfirmationPreview(p,day,owner){
   if(!p||p.day!==day||!validCount(p.version)||!['own_confirmed','partner_confirmed','both_confirmed'].every(k=>typeof p[k]==='boolean')||
      p.both_confirmed!==(p.own_confirmed&&p.partner_confirmed)||p.own_confirmed&&p.version===0)return false;
   if(p.pair_key===null)return p.scores===null&&!p.own_confirmed&&!p.partner_confirmed;
   const k=p.pair_key,m=k?.members,q=p.scores;
   if(k?.day!==day||k.rule!==1||!m||typeof m!=='object'||Array.isArray(m)||!q||typeof q!=='object'||Array.isArray(q))return false;
   const ids=Object.keys(m);
   return ids.length===2&&ids.includes(owner)&&Object.keys(q).length===2&&ids.every(id=>
     shareUuid(id)&&Number.isSafeInteger(m[id]?.revision)&&m[id].revision>0&&
     Number.isSafeInteger(m[id]?.consent_version)&&m[id].consent_version>0&&
     Object.hasOwn(q,id)&&Number.isFinite(q[id])&&q[id]>=0&&q[id]<=100&&Number.isInteger(q[id]*2));
 }
 function sameConfirmationPair(a,b){
   if(!a||!b||a.day!==b.day||a.rule!==b.rule)return false;
   const ids=Object.keys(a.members);
   return ids.length===Object.keys(b.members).length&&ids.every(id=>a.members[id].revision===b.members[id]?.revision&&a.members[id].consent_version===b.members[id]?.consent_version);
 }
 function updateConfirmationButtons(){
   if(!confirmationRead)return;
   const day=managementDay.value,p=confirmationPreview,available=!!user&&!!member&&validShareDay(day);
   const ready=available&&validConfirmationPreview(p,day,user?.id)&&p.pair_key!==null;
   confirmationRead.disabled=managementBusy||!available;
   confirmationAccept.disabled=managementBusy||!ready||p.own_confirmed;
   confirmationRevoke.disabled=managementBusy||!ready||!p.own_confirmed;
 }
 function clearConfirmation(message='尚未读取确认报告。'){
   confirmationPreview=null;
   if(!confirmationRead)return;
   $('cloudConfirmationDetails').hidden=true;
   for(const id of ['cloudConfirmationOwn','cloudConfirmationPartner','cloudConfirmationResult'])$(id).textContent='';
   $('cloudConfirmationStatus').textContent=message;updateConfirmationButtons();
 }
 function renderConfirmation(p,message=''){
   confirmationPreview=p;
   if(p.pair_key===null){clearConfirmation((message?message+' ':'')+'双方尚未共享同一日期的完整评分，暂无可确认报告。');return;}
   const owner=user.id,partner=Object.keys(p.pair_key.members).find(id=>id!==owner);
   const describe=id=>p.scores[id]+'/100 · 评价版本 '+p.pair_key.members[id].revision+' · 授权版本 '+p.pair_key.members[id].consent_version;
   $('cloudConfirmationOwn').textContent='本人：'+describe(owner)+' · '+(p.own_confirmed?'已确认':'未确认');
   $('cloudConfirmationPartner').textContent='伴侣（账号尾号 '+partner.slice(-8)+'）：'+describe(partner)+' · '+(p.partner_confirmed?'已确认':'未确认');
   $('cloudConfirmationResult').textContent=p.both_confirmed?'双方已确认同一版本健康证据。':'尚未完成双方确认。';
   $('cloudConfirmationDetails').hidden=false;
   $('cloudConfirmationStatus').textContent=message||'请核对所选日期和双方已保存评分后，自主决定是否确认。';
   updateConfirmationButtons();
 }
 async function readConfirmation(day,current,message=''){
   clearConfirmation('正在读取双方确认报告…');
   try{
     const {data,error}=await sb.rpc('cf_management_confirmation_preview',{p_day:day});
     if(!current())return;if(error)throw error;
     if(!validConfirmationPreview(data,day,user.id))throw Error('unexpected confirmation preview');
     renderConfirmation(data,message);
   }catch(error){
     if(current())clearConfirmation((message?message+' ':'')+(['PGRST202','42883'].includes(error?.code)?'云端确认服务尚未部署。':'确认报告暂不可用，请重新读取。'));
   }
 }
 async function changeConfirmation(accept){
   const day=managementDay.value,p=confirmationPreview;
   if(managementBusy||!user||!member||!validShareDay(day)||!validConfirmationPreview(p,day,user.id)||
      !p.pair_key||p.own_confirmed===accept)return;
   const current=managementContext(day);setManagementBusy(true);clearConfirmation('正在核对本人确认…');
   try{
     const {data,error}=await sb.rpc('cf_set_management_confirmation',{p_day:day,p_version:p.version,p_pair_key:accept?p.pair_key:null});
     if(!current())return;if(error)throw error;
     if(!validConfirmationPreview(data,day,user.id)||data.version<Math.max(1,p.version)||data.own_confirmed!==accept||
        (accept&&(!sameConfirmationPair(p.pair_key,data.pair_key)||Object.keys(p.scores).some(id=>p.scores[id]!==data.scores[id]))))throw Error('unexpected confirmation response');
     renderConfirmation(data,accept?'本人已确认此版本健康证据。':'本人确认已撤回。');
   }catch(error){
     if(current())await readConfirmation(day,current,error?.code==='40001'?'报告或确认版本已变化，请核对后自行操作。':'未能确认操作结果，已请求读取；不会自动重试。');
   }finally{if(current())setManagementBusy(false)}
 }
 if(confirmationRead){
   confirmationRead.onclick=async()=>{
     const day=managementDay.value;
     if(managementBusy||!user||!member||!validShareDay(day))return;
     const current=managementContext(day);setManagementBusy(true);
     try{await readConfirmation(day,current)}finally{if(current())setManagementBusy(false)}
   };
   confirmationAccept.onclick=()=>changeConfirmation(true);
   confirmationRevoke.onclick=()=>changeConfirmation(false);
 }
 function clearShare(message='尚未读取授权状态。'){
   clearConfirmation();
   sharePreview=null;$('cloudShareDetails').hidden=true;$('cloudShareOwn').textContent='';$('cloudSharePartner').textContent='';
   $('cloudShareStatus').textContent=message;updateShareButtons();
 }
 function renderShare(p,message){
   sharePreview=p;
   const role=member.role==='男方'?'女方':'男方';
   $('cloudShareOwn').textContent=p.own_shared_revision===null?'本人：当前无有效共享':'本人：已共享评价版本 '+p.own_shared_revision;
   $('cloudSharePartner').textContent=!p.partner_available?'尚无已绑定伴侣。':
     role+'（账号尾号 '+p.partner_id.slice(-8)+'）：'+(p.partner_score===null?'暂无对方授权的完整评分':p.partner_score.score+'/100 · 版本 '+p.partner_score.revision);
   $('cloudShareDetails').hidden=false;$('cloudShareStatus').textContent=message||'已读取授权状态。仅共享完整的已保存评分。';updateShareButtons();
 }
 async function readShare(day,current,message=''){
   clearShare('正在读取授权状态…');
   try{
     const {data,error}=await sb.rpc('cf_management_share_preview',{p_day:day});
     if(!current())return;if(error)throw error;
     if(!validSharePreview(data,day,user.id))throw Error('unexpected share preview');
     renderShare(data,message);
   }catch(error){
     if(current())clearShare((message?message+' ':'')+(['PGRST202','42883'].includes(error?.code)?'云端授权服务尚未部署。':'授权状态暂不可用，请重新读取。'));
   }
 }
 shareRead.onclick=async()=>{
   const day=managementDay.value;
   if(managementBusy||!user||!member||!validShareDay(day))return;
   const current=managementContext(day);setManagementBusy(true);
   try{await readShare(day,current)}finally{if(current())setManagementBusy(false)}
 };
 async function changeShare(grant){
   const day=managementDay.value,p=sharePreview,m=managementPreview;
   if(managementBusy||!user||!member||!validShareDay(day)||!validSharePreview(p,day,user.id)||
      (grant&&(!p.partner_available||!savedScoreReady(day)||p.own_shared_revision===m.revision)))return;
   const current=managementContext(day);setManagementBusy(true);clearShare('正在确认本人授权…');
   try{
     const {data,error}=await sb.rpc('cf_set_management_share',{p_day:day,p_consent_version:p.consent_version,
       p_evidence_revision:grant?m.revision:null,p_recipient:grant?p.partner_id:null});
     if(!current())return;if(error)throw error;
     if(!validSharePreview(data,day,user.id)||data.consent_version<Math.max(1,p.consent_version)||
       (grant?(data.partner_id!==p.partner_id||data.own_shared_revision!==m.revision):data.own_shared_revision!==null))throw Error('unexpected consent response');
     renderShare(data,grant?'本人已授权共享该日评分。':'本人该日共享已撤回。');
   }catch(error){
     if(current())await readShare(day,current,error?.code==='40001'?'授权、评价或绑定账号已变化，请核对后自行操作。':'未能确认授权结果，已请求读取；不会自动重试。');
   }finally{if(current())setManagementBusy(false)}
 }
 shareGrant.onclick=()=>changeShare(true);
 shareRevoke.onclick=()=>changeShare(false);
 managementForm.addEventListener('change',()=>{updateShareButtons();clearConfirmation('评价表单已变化，请核对已保存报告。');});
 function clearManagementPreview(message){
   clearShare();
   managementPreview=null;managementForm.hidden=true;$('cloudManagementFields').replaceChildren();
   $('cloudManagementScore').textContent='';managementStatus.textContent=message;
 }
 function setManagementBusy(busy){
   managementBusy=busy;
   for(const el of managementPanelControls.querySelectorAll('button,input,select'))el.disabled=busy;
   updateShareButtons();updateConfirmationButtons();
 }
 function resetManagementAccount(message,enabled=false){
   ++managementRequest;clearManagementPreview(message);managementPanelControls.hidden=!enabled;
   managementDay.max=managementUtcDay();managementDay.value=managementUtcDay();setManagementBusy(false);
 }
 function renderManagementPreview(p){
   managementPreview=p;
   const report=p.report;
   $('cloudManagementScore').textContent=report.score===null?'云端评分待评 · 有效覆盖 '+report.coverage+'/100':'云端健康管理评分 '+report.score+'/100';
   const fields=$('cloudManagementFields');fields.replaceChildren();
   for(const [id,label,weight,hint] of managementRubric){
     const part=report.parts[id],field=document.createElement('label');
     field.textContent=label+'（'+weight+'分） · '+(part.points===null?'待评':part.points+'分');
     const help=document.createElement('small');help.textContent=hint;field.append(help);
     const select=document.createElement('select');select.dataset.cloudManagementField=id;
     for(const [value,name] of [['','尚未记录'],...Object.entries(managementStates).map(([k,v])=>[k,v[0]])]){
       const option=document.createElement('option');option.value=value;option.textContent=name;select.append(option);
     }
     select.value=p.answers[id]||'';select.disabled=managementBusy;field.append(select);fields.append(field);
   }
   managementForm.hidden=false;updateShareButtons();
 }
 function managementContext(day){
   const request=++managementRequest,account=gameAccountVersion,owner=user?.id;
   return ()=>request===managementRequest&&account===gameAccountVersion&&!!owner&&user?.id===owner&&!!member&&managementDay.value===day;
 }
 function invalidateManagementDate(){
   ++managementRequest;clearManagementPreview('日期已变化，请读取所选日期。');setManagementBusy(false);
 }
 managementDay.addEventListener('input',invalidateManagementDate);
 managementDay.addEventListener('change',invalidateManagementDate);
 async function readCloudManagement(day,current,message=''){
   clearManagementPreview('正在读取本人云端评价…');
   try{
     const {data,error}=await sb.rpc('cf_management_preview',{p_day:day});
     if(!current())return;
     if(error)throw error;
     if(!validManagementPreview(data,day))throw Error('unexpected management preview');
     renderManagementPreview(data);
     managementStatus.textContent=message||((data.revision?'已读取本人记录 · 版本 '+data.revision:'本人该日暂无云端评价')+(data.report.needs_review?' · 有待复核项目，暂不计算总分。':'。'));
   }catch(error){
     if(current())clearManagementPreview((message?message+' ':'')+(['PGRST202','42883'].includes(error?.code)?'云端评价服务尚未部署。':'云端评价暂不可用，未将错误当作零分；请重新读取。'));
   }
 }
 $('cloudManagementRead').onclick=async()=>{
   const day=managementDay.value;
   if(managementBusy||!user||!member||!validManagementDay(day))return;
   const current=managementContext(day);setManagementBusy(true);
   try{await readCloudManagement(day,current)}finally{if(current())setManagementBusy(false)}
 };
 managementForm.onsubmit=async e=>{
   e.preventDefault();
   const p=managementPreview,day=managementDay.value;
   if(managementBusy||!user||!member||!validManagementDay(day)||!validManagementPreview(p,day))return;
   const answers={};
   for(const [id] of managementRubric){
     const value=managementForm.querySelector('[data-cloud-management-field="'+id+'"]')?.value;
     if(value==='')continue;
     if(typeof value!=='string'||!Object.hasOwn(managementStates,value))return;
     answers[id]=value;
   }
   const current=managementContext(day);setManagementBusy(true);clearShare('评价保存后请重新读取授权状态。');managementStatus.textContent='正在保存本人云端评价…';
   try{
     const {data,error}=await sb.rpc('cf_save_management_evidence',{p_day:day,p_revision:p.revision,p_answers:answers});
     if(!current())return;
     if(error)throw error;
     if(!validManagementPreview(data,day)||data.revision<Math.max(1,p.revision)||
       Object.keys(data.answers).length!==Object.keys(answers).length||
       Object.entries(answers).some(([k,v])=>data.answers[k]!==v))throw Error('unexpected management save');
     renderManagementPreview(data);managementStatus.textContent='本人云端评价已确认 · 版本 '+data.revision+'。未改变资源或比赛奖金。'+(data.report.needs_review?' 存在待复核项目。':'');
   }catch(error){
     if(current())await readCloudManagement(day,current,error?.code==='40001'?'另一设备已更新；已请求读取当前记录，请核对后自行修改。':'未能确认保存结果；已请求读取当前记录，不会自动重试。');
   }finally{if(current())setManagementBusy(false)}
 };


function invalidateCloudAccount(){resetManagementAccount('正在检查云端账号…');accountChecking=true;++gameAccountVersion;++gameReadVersion;user=null;member=null;cloudRows=[];$('history').replaceChildren();$('latest').textContent='';window.cfData.setCloudRecords([]);resetHomePreview('正在检查云端账号…');resetCouple('正在检查云端账号…');setGameBusy(false);$('cloudPetActionStatus').textContent='';clearGamePreview('正在检查云端账号…');$('mode').textContent='正在确认云端账号';$('cloud-export-status').textContent='';}
async function loginState(){invalidateCloudAccount();const account=gameAccountVersion;const {data,error}=await sb.auth.getUser();if(account!==gameAccountVersion)return;accountChecking=false;user=data?.user;if(!user){window.cfData.clearCloudRecords();resetHomePreview('登录并绑定账号后可查看。');resetCouple('登录并绑定账号后可查看。');member=null;$('authForm').hidden=false;$('logout').hidden=true;$('who').disabled=false;$('mode').textContent='本机模式 · 记录仅保存在本机，未同步';msg(error&&error.name!=='AuthSessionMissingError'?'暂时无法确认云端登录，当前记录仅保存在本机。':'当前未登录，记录仅保存在本机。');clearGamePreview('登录并绑定账号后可查看云端档案。');return} $('authForm').hidden=true;$('logout').hidden=false;const owner=user.id;const r=await sb.from('cf_members').select('role').eq('user_id',owner).maybeSingle();if(account!==gameAccountVersion||user?.id!==owner)return;member=r.data;if(!member){resetHomePreview('账号尚未绑定，无法读取云端家园。');resetCouple('账号尚未绑定，无法设置双人家园。');msg('账号已登录，等待管理员绑定比赛身份。');$('mode').textContent='尚未绑定，不可上传云端';clearGamePreview('账号尚未绑定，不能读取云端成长档案。');resetManagementAccount('账号尚未绑定，无法读取云端评价。');return} $('who').value=member.role;$('who').disabled=true;$('mode').textContent='云端同步 · '+member.role;msg('已登录：'+member.role);resetHomePreview('可查看已绑定家庭的云端家具。',true);resetCouple('可查看双人家园绑定状态。',true);resetManagementAccount('请选择日期并读取本人云端评价。',true);await Promise.all([refresh(),refreshGamePreview()])}
$('authForm').onsubmit=async e=>{e.preventDefault();const {error}=await sb.auth.signInWithPassword({email:$('email').value,password:$('password').value});if(error)msg(error.message);else{$('password').value='';await loginState()}};
$('signup').onclick=async()=>{if(!$('authForm').reportValidity())return;const {error}=await sb.auth.signUp({email:$('email').value,password:$('password').value,options:{emailRedirectTo:location.origin+location.pathname}});$('password').value='';msg(error?error.message:'注册请求已提交，请检查邮箱并验证，再登录。')};
$('logout').onclick=async()=>{loggingOut=true;resetManagementAccount('已退出云端评价。');accountChecking=true;++gameAccountVersion;++gameReadVersion;member=null;user=null;resetHomePreview('已退出云端账号。');resetCouple('已退出云端账号。');cloudRows=[];$('history').replaceChildren();$('latest').textContent='';window.cfData.setCloudRecords([]);setGameBusy(false);$('cloudPetActionStatus').textContent='';clearGamePreview('已退出云端档案预览。');await sb.auth.signOut();location.reload()};
async function refresh(){const account=gameAccountVersion,owner=user?.id,role=member?.role;if(!owner||!role)return false;const current=()=>account===gameAccountVersion&&user?.id===owner&&member?.role===role;const {data,error}=await sb.from('cf_records').select('*').order('day',{ascending:false});if(!current())return false;if(error){msg(error.message);return false}cloudRows=data;const el=$('history');el.replaceChildren();for(const r of data){const p=document.createElement('p');p.textContent=r.day+' · '+(r.user_id===user.id?member.role:member.role==='男方'?'女方':'男方')+' · '+r.weight+'斤 · 体脂 '+(r.fat??'未填');el.append(p);for(const path of (r.photos||[])){const b=document.createElement('button');b.textContent='查看截图';b.onclick=async()=>{const {data,error}=await sb.storage.from('cf-images').download(path);if(!current())return;if(error){alert(error.message);return}const img=document.createElement('img');img.src=URL.createObjectURL(data);img.onload=()=>URL.revokeObjectURL(img.src);b.replaceWith(img)};el.append(b)}}$('latest').textContent='云端打卡 '+data.length+' 条';window.cfData.setCloudRecords(data.map(r=>({who:r.user_id===user.id?member.role:member.role==='男方'?'女方':'男方',own:r.user_id===user.id,date:r.day,weight:r.weight,fat:r.fat,muscle:r.muscle,water:r.water,sleep:r.sleep,period:r.period,unwell:r.unwell})));return true;}

$('form').addEventListener('submit',async e=>{
 if(accountChecking){e.preventDefault();e.stopImmediatePropagation();$('status').textContent='正在确认云端账号，请稍候。';return}if(!user)return;e.preventDefault();e.stopImmediatePropagation();if(!member){$('status').textContent='请等待账号绑定';return}
 const owner=user.id,account=gameAccountVersion,current=()=>account===gameAccountVersion&&user?.id===owner&&!!member;
 const button=$('form').querySelector('button');button.disabled=true;const uploaded=[];let writeAttempted=false,cleanupAllowed=true;
 try{
  const day=$('date').value;const result=await sb.from('cf_records').select('*').eq('user_id',owner).eq('day',day);if(!current())return;
  if(result.error||!Array.isArray(result.data))throw new Error('无法读取最新云端记录，请检查网络后重试。');
  if(result.data.length>1)throw new Error('当天存在多条记录，请先检查云端档案。');
  const old=result.data[0];if(old&&!confirm('更新当天记录并保留原截图？'))return;if(!current())return;
  const photos=[...(old?.photos||[])];for(const f of $('photos').files){
   const path=owner+'/'+day+'/'+crypto.randomUUID();const {error}=await sb.storage.from('cf-images').upload(path,f,{contentType:f.type});
   if(!current())return;if(error)throw error;uploaded.push(path);photos.push(path);
  }
  const identity=await sb.auth.getUser();if(!current())return;
  if(identity.error||identity.data?.user?.id!==owner){cleanupAllowed=false;throw new Error('云端账号已变化，请重新登录后检查记录。')}
  const row={user_id:owner,day,photos,notes:$('notes').value,period:$('period').checked,unwell:$('unwell').checked};for(const k of ['weight','fat','muscle','water','sleep'])row[k]=$(k).value?Number($(k).value):null;
  writeAttempted=true;const {error}=await sb.from('cf_records').upsert(row);if(!current())return;if(error)throw error;
  uploaded.length=0;$('photos').value='';$('preview').replaceChildren();if($('photoCount'))$('photoCount').textContent='尚未选择截图';$('status').textContent='云端保存成功';
  try{if(!await refresh()&&current())$('status').textContent='云端保存成功，列表暂时无法刷新。'}catch{if(current())$('status').textContent='云端保存成功，列表暂时无法刷新。'}
 }catch(err){if(!current())return;if(writeAttempted){$('status').textContent='云端保存结果暂未确认，请先检查当天记录再重试。'}else{if(cleanupAllowed&&uploaded.length){try{await sb.storage.from('cf-images').remove(uploaded)}catch{}}if(current())$('status').textContent='保存失败：'+err.message}}
 finally{if(current())button.disabled=false}
},true);
$('export').addEventListener('click',async e=>{
 if(accountChecking){e.preventDefault();e.stopImmediatePropagation();$('cloud-export-status').textContent='正在确认云端账号，请稍候。';return}if(!user)return;e.stopImmediatePropagation();
 const button=$('export'),status=$('cloud-export-status');
 if(!member){status.textContent='账号尚未绑定，无法导出云端档案。';return}
 const account=gameAccountVersion,owner=user.id,current=()=>account===gameAccountVersion&&user?.id===owner&&!!member;
 button.disabled=true;status.textContent='正在准备云端记录和截图…';
 try{
  const rows=[];let offset=0;
  for(;;){
   const result=await sb.from('cf_records').select('*').order('day',{ascending:false}).order('user_id',{ascending:true}).range(offset,offset+999);
   if(!current())throw Error('账号已变化');
   if(result.error||!Array.isArray(result.data))throw new Error('无法读取云端记录');
   if(!result.data.length)break;
   rows.push(...result.data);offset+=result.data.length;
  }
  const records=[];
  for(const row of rows){
   if(!Array.isArray(row.photos||[]))throw new Error('截图列表格式异常');
   const photoFiles=[];
   for(const path of (row.photos||[])){
    if(typeof path!=='string')throw new Error('截图路径格式异常');
    const {data,error}=await sb.storage.from('cf-images').download(path);
    if(!current())throw Error('账号已变化');
    if(error||!(data instanceof Blob))throw new Error('截图下载失败');
    const dataUrl=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(reader.error);reader.readAsDataURL(data)});
    if(!current())throw Error('账号已变化');
    photoFiles.push({path,dataUrl});
   }
   records.push({...row,photoFiles});
  }
  const identity=await sb.auth.getUser();
  if(!current()||identity.error||identity.data?.user?.id!==owner)throw Error('账号已变化');
  const backup={schemaVersion:1,exportedAt:new Date().toISOString(),records};
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(backup)],{type:'application/json'}));a.download='couplefit-cloud-backup.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
  status.textContent='云端记录和截图备份已生成。';
 }catch{if(current())status.textContent='云端备份未生成，请检查网络及截图访问权限后重试。'}finally{button.disabled=false}
},true);
// Do not await SDK calls inside this callback: Supabase invokes it under its auth lock.
sb.auth.onAuthStateChange?.((event,session)=>{
 if(loggingOut||event==='INITIAL_SESSION')return;
 const nextId=session?.user?.id??null;
 if(nextId&&nextId===user?.id)return;
 invalidateCloudAccount();const ticket=gameAccountVersion;
 setTimeout(()=>{if(!loggingOut&&ticket===gameAccountVersion)void loginState().catch(()=>{if(ticket+1===gameAccountVersion)msg('暂时无法确认云端登录。')})},0);
});
await loginState();
}
