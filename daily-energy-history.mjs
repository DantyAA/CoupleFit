import {energyBalance,energyRange} from './energy-balance.mjs';
import {displayName} from './pair-profiles.mjs';
import {shanghaiClock} from './health-daily-tasks.mjs';
const node=(tag,text)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;return n;};
let backend,version=0,loading=false,selectedDay=shanghaiClock().day,selectedMember='男方';
const host=document.createElement('section');host.id='pairDailyEnergy';host.className='pair-daily-energy journal-energy';host.hidden=true;
const title=node('h3','当天热量'),status=node('p'),body=node('div');body.className='pair-energy-grid';host.append(title,status,body);
export function setHistoryEnergyBackend(value){backend=value;version++;loading=false;selectedDay=shanghaiClock().day;selectedMember=value?.role||'男方';body.replaceChildren();status.textContent='';host.hidden=true;}
export async function refreshHistoryEnergy(){const api=backend,v=version,day=selectedDay,member=selectedMember;if(!api?.energy||loading||document.hidden||document.body.dataset.screen!=='history'||!host.isConnected)return;loading=true;
 try{const data=await api.energy(day);if(api!==backend||v!==version||day!==selectedDay||member!==selectedMember)return;
 const row=(data.members||[]).find(row=>row.member===member);body.replaceChildren();title.textContent=displayName(member)+'的当天热量';
 if(row){const section=node('article');const e=energyBalance(row.meals,row.feedback,row.member,new Set(),row.status==='ready'?row.result:null);const dl=node('dl');for(const [label,value]of [['饮食摄入',e.count?energyRange(e.intake)+(e.complete?'':' · 已记录部分'):e.complete?'0 kcal':'—'],['日常消耗',energyRange(e.natural)],['运动消耗',e.noExercise?'0 kcal':energyRange(e.exercise)],['全天消耗',energyRange(e.total)],['估算缺口',e.balance?e.balance[0]>=0?energyRange(e.balance):e.balance[1]<0?'盈余 '+energyRange([-e.balance[1],-e.balance[0]]):'区间重叠':'—']]){const r=node('div');r.append(node('dt',label),node('dd',value));dl.append(r);}section.append(dl);body.append(section);host.hidden=false;}
 else host.hidden=true;
 status.textContent=day===shanghaiClock().day?'当天已保存数据 · 自动更新':'当日已保存数据';
 }catch{if(api===backend&&v===version){status.textContent='暂时同步失败，稍后自动重试。';host.hidden=false;}}finally{if(v===version)loading=false;}
}
window.addEventListener('cf-journal-selected',event=>{const {day,member}=event.detail||{};if(!day||!member)return;const target=document.querySelector('.journal-day-content');if(!target)return;target.prepend(host);if(day!==selectedDay||member!==selectedMember){selectedDay=day;selectedMember=member;version++;loading=false;body.replaceChildren();host.hidden=true;}void refreshHistoryEnergy();});
setInterval(()=>void refreshHistoryEnergy(),10000);
document.addEventListener('visibilitychange',()=>void refreshHistoryEnergy());
window.addEventListener('cf-cloud-resumed',()=>void refreshHistoryEnergy());
