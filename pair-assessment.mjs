import {displayName} from './pair-profiles.mjs';
import {shanghaiClock} from './health-daily-tasks.mjs';
let backend,version=0;
const $=id=>document.getElementById(id),day=$('pairAssessmentDay'),results=$('pairAssessmentResults'),status=$('pairAssessmentStatus');
const today=()=>shanghaiClock().day;
day.value=day.max=today();day.min='2026-12-07';
const labels={nutrition:'均衡营养',activity:'活动与恢复',sleep:'睡眠照护',adaptation:'计划适配'},states={met:'证据支持',partial:'部分满足',notMet:'未满足',review:'待核对'};
const node=(tag,text)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;return n;};
async function load(){const host=backend,v=++version;results.replaceChildren();if(!host?.assessment){status.textContent='登录并绑定后查看双方评分。';return;}status.textContent='正在读取双方已保存评分…';
 try{const date=day.value;const [data,food,reports]=await Promise.all([host.assessment(date),host.feedback?host.feedback(date).catch(()=>null):null,host.reports?host.reports(date.slice(0,7)).catch(()=>[]):[]]);if(v!==version||host!==backend)return;
 for(const row of data.members||[]){const ai=reports.find(report=>report.day===date&&report.member===row.member)?.report?.management;const score=ai||(row.revision?row.report:null);const points=Object.values(score?.parts||{}).reduce((sum,part)=>sum+(part.points??0),0);const card=node('article');card.className='pair-assessment-card';card.append(node('h2',displayName(row.member)+(row.mine?' · 我':'')),node('strong',score?.score!=null?score.score+'/100':score?.coverage>0?points+'/'+score.coverage:'暂无评分'));
 card.append(node('p',score?(ai?'AI 日报':'本人评分')+' · 评分覆盖 '+score.coverage+'%':'当天尚无评分记录'));
 const details=node('details'),toggle=node('summary','？');toggle.className='assessment-help';toggle.setAttribute('aria-label','完整评分明细');toggle.title='完整评分明细';details.append(toggle);card.append(details);
 const dl=node('dl');for(const [key,label]of Object.entries(labels)){const part=score?.parts?.[key];dl.append(node('dt',label),node('dd',(states[part?.state||row.answers?.[key]]||'尚未记录')+' · '+(part?.points==null?'—':part.points)+' / '+(part?.weight??{nutrition:30,activity:30,sleep:25,adaptation:15}[key])));}details.append(dl);const foods=(food?.rows||[]).filter(f=>f.member===row.member&&f.status==='ready');if(foods.length){details.append(node('h3','当天已识别饮食'));for(const f of foods){const label={breakfast:'早餐',lunch:'午餐',dinner:'晚餐',snack:'加餐'}[f.kind];details.append(node('p',label+' · '+(f.result?.minKcal==null?'图片待补充':f.result.minKcal+'–'+f.result.maxKcal+' kcal')+' · AI估算'));}}results.append(card);}
 status.textContent='';
 }catch{if(v===version)status.textContent='双方评分暂时读取失败，请重试；没有把错误记成零分。';}}
$('pairAssessmentRefresh').onclick=load;day.onchange=()=>void load();
for(const event of ['hashchange','cf-management-updated','cf-screen-changed','cf-profiles-updated'])window.addEventListener(event,()=>{if(document.body.dataset.screen==='assessment')void load();});
export function setPairAssessmentBackend(value){backend=value;++version;results.replaceChildren();status.textContent='登录并绑定后查看双方评分。';if(value&&document.body.dataset.screen==='assessment')void load();}
