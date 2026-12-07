import {energyBalance,energyRange} from './energy-balance.mjs';
import {displayName} from './pair-profiles.mjs';
import {shanghaiClock} from './health-daily-tasks.mjs';
const node=(tag,text)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;return n;};
let backend,version=0,loading=false;
const host=document.createElement('section');host.id='pairDailyEnergy';host.className='pair-daily-energy';
const title=node('h2','今天的双人热量'),status=node('p','自动同步双方当天的已保存记录。'),body=node('div');body.className='pair-energy-grid';host.append(title,status,body);
const page=document.querySelector('[data-page=history]');page?.querySelector('.check-stage')?.after(host);
export function setHistoryEnergyBackend(value){backend=value;version++;loading=false;body.replaceChildren();status.textContent='自动同步双方当天的已保存记录。';}
export async function refreshHistoryEnergy(){const api=backend,v=version;if(!api?.energy||loading||document.hidden||document.body.dataset.screen!=='history')return;loading=true;
 try{const day=shanghaiClock().day,data=await api.energy(day);if(api!==backend||v!==version||day!==shanghaiClock().day)return;
 body.replaceChildren(...(data.members||[]).map(row=>{const section=node('article'),name=node('h3',displayName(row.member));section.append(name);const e=energyBalance(row.meals,row.feedback,row.member,new Set(),row.status==='ready'?row.result:null);const dl=node('dl');for(const [label,value]of [['饮食摄入',e.count?energyRange(e.intake)+(e.complete?'':' · 未齐'):e.complete?'0 kcal':'待识别'],['日常消耗（含基础代谢）',energyRange(e.natural)+(e.fallback?' · 低活动估算':'')],['运动额外消耗',e.noExercise?'0 kcal（无运动记录）':energyRange(e.exercise)],['全天消耗',energyRange(e.total)],['估算缺口',e.balance?e.balance[0]>=0?energyRange(e.balance):e.balance[1]<0?'盈余 '+energyRange([-e.balance[1],-e.balance[0]]):'区间重叠，无法确定':'资料未齐']]){const r=node('div');r.append(node('dt',label),node('dd',value));dl.append(r);}section.append(dl);return section;}));
 status.textContent=day+' · 当前已保存记录 · 页面打开时每10秒自动刷新；识别中数据稍后更新。';
 }catch{if(api===backend&&v===version)status.textContent='暂时同步失败，稍后自动重试，已显示内容保留。';}finally{if(v===version)loading=false;}
}
setInterval(()=>void refreshHistoryEnergy(),10000);
document.addEventListener('visibilitychange',()=>void refreshHistoryEnergy());
document.querySelector('nav [data-tab=history]')?.addEventListener('click',()=>queueMicrotask(()=>void refreshHistoryEnergy()));
window.addEventListener('cf-cloud-resumed',()=>void refreshHistoryEnergy());
