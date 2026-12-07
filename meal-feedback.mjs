import {FOOD_ENTRIES} from './health-daily-tasks.mjs';
let backend,snapshot,version=0,rows=[],budget,busy=new Set(),dirty=new Set(),notice='';
const $=id=>document.getElementById(id),node=(tag,text)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;return n;};
const range=r=>r?.minKcal!=null&&r?.maxKcal!=null?`${r.minKcal}–${r.maxKcal} kcal`:null;
function paint(){let min=0,max=0,count=0,confirmed=0;
 for(const [kind,label]of Object.entries(FOOD_ENTRIES)){const item=document.querySelector(`.task-photo-group[data-kind="${kind}"]`);if(!item)continue;let badge=item.querySelector('.meal-energy');if(!badge){badge=node('span');badge.className='meal-energy';item.querySelector('summary').insertBefore(badge,item.querySelector('.meal-chevron'));}let panel=item.querySelector('.meal-feedback');if(!panel){panel=node('div');panel.className='meal-feedback';item.querySelector('.meal-content').append(panel);}panel.replaceChildren();const source=snapshot?.tasks?.meals?.[kind],row=rows.find(r=>r.member===snapshot?.member&&r.kind===kind),stale=dirty.has(kind);const estimate=range(row?.result);
 badge.textContent=stale?'保存后更新热量':busy.has(kind)||row?.status==='processing'?'正在分析…':source?.skipped?'未进食':row?.status==='ready'?(estimate?estimate+(row.confirmed?' · 已核对':' · 待核对'):'份量待补充'):source?.photos?.length||source?.notes?'尚未分析':'';
 if(!backend||!snapshot){panel.hidden=true;continue;}panel.hidden=false;
 if(stale){panel.append(node('p','本餐已修改。保存后重新分析，旧估算不计入当前合计。'));continue;}
 if(row?.status==='ready'){panel.append(node('strong',estimate?'整餐估算 '+estimate:'暂不能可靠估算热量'),node('p',(row.result.foods||[]).join('、')),node('p','份量假设：'+row.result.assumptions),node('p',row.result.advice));if(estimate){min+=row.result.minKcal;max+=row.result.maxKcal;count++;if(row.confirmed)confirmed++;else{const confirm=node('button','份量与这餐一致');confirm.type='button';confirm.onclick=async()=>{confirm.disabled=true;try{const data=await backend.confirmMeal(snapshot.day,kind,row.hash);rows=data.rows||[];paint();}catch{panel.append(node('p','核对未保存，请刷新后重试。'));confirm.disabled=false;}};panel.append(confirm);}}}
 else panel.append(node('p',source?.skipped?'如实记录即可，无需识别。':row?.status==='failed'?'识别未成功，记录和图片仍已保存。':'保存本餐后分析食物与热量，识别只提供估算。'));
 if(!source?.skipped&&(source?.photos?.length||source?.notes)){const b=node('button',busy.has(kind)?'正在分析…':row?.status==='ready'?'刷新本餐分析':'分析已保存的本餐');b.type='button';b.disabled=busy.has(kind);b.onclick=()=>void analyze(kind);panel.append(b);}
 }
 const total=$('mealEnergyTotal');total.className='energy-summary';total.textContent=count?`已识别 ${count} 项饮食合计 ${min}–${max} kcal · ${confirmed} 项已核对。仅含已记录内容，不代表全天摄入或热量缺口。`:'今日热量：保存饮食后自动估算；未识别项不按 0 计算。';
 const service=$('mealAiStatus');if(service)service.textContent=notice||(budget?`本月 AI 预算 ¥${budget.limit}，估算用量及预留 ¥${Number(budget.reservedAndUsed).toFixed(2)}。两人共用；保存不限次数。`:'AI 分析与保存分开，识别失败不会丢失记录。');
}
export function markMealFeedbackDirty(kind){dirty.add(kind);paint();}
async function load(){const host=backend,v=version;if(!host?.feedback||!snapshot)return;try{const data=await host.feedback(snapshot.day);if(host!==backend||v!==version)return;rows=data.rows||[];budget=data.budget;paint();}catch{if(host===backend&&$('mealAiStatus'))$('mealAiStatus').textContent='热量分析状态读取失败，普通保存不受影响。';}}
async function analyze(kind){const host=backend,day=snapshot?.day,v=version;if(!host?.analyzeMeal||!day||busy.has(kind))return;busy.add(kind);notice='';paint();try{const result=await host.analyzeMeal(day,kind);if(v!==version||host!==backend)return;if(result?.state==='budget')notice='AI 额度或费用预留已达上限，分析暂停；可以继续不限次数保存，图片保留。';else if(result?.state==='provider_unavailable')notice='AI 服务暂不可用，记录已保存。';await load();if(result?.state==='budget')notice='AI 额度或费用预留已达上限，分析暂停；保存不受影响。';}catch{if(host===backend)notice='本次识别未成功，已保存内容不受影响，可稍后重试。';}finally{if(v===version){busy.delete(kind);paint();}}}
export async function analyzeSavedMeals(){const v=version;for(const kind of Object.keys(FOOD_ENTRIES)){if(v!==version)return;const source=snapshot?.tasks?.meals?.[kind];if(source&&!source.skipped&&(source.photos?.length||source.notes))await analyze(kind);}}
export function setMealFeedbackSnapshot(value){snapshot=value;dirty.clear();paint();void load();}
export function setMealFeedbackBackend(value){backend=value;snapshot=null;++version;rows=[];budget=null;busy=new Set();dirty=new Set();notice='';paint();}
