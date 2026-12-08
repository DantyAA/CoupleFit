import {dailyScore,formatScore} from './daily-score.mjs';
import {analysisDisclosure} from './analysis-disclosure.mjs';
import {displayName} from './pair-profiles.mjs';
import {shanghaiClock} from './health-daily-tasks.mjs';
let backend,version=0;
const $=id=>document.getElementById(id),day=$('pairAssessmentDay'),results=$('pairAssessmentResults'),status=$('pairAssessmentStatus');
const today=()=>shanghaiClock().day;
day.value=day.max=today();day.min='2026-12-07';
const node=(tag,text)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;return n;};
async function load(){const host=backend,v=++version;results.replaceChildren();if(!host?.assessment){status.textContent='登录并绑定后查看双方评分。';return;}status.textContent='正在读取双方已保存评分…';
 try{const date=day.value;const [data,food,reports]=await Promise.all([host.assessment(date),host.feedback?host.feedback(date).catch(()=>null):null,host.reports?host.reports(date.slice(0,7)).catch(()=>[]):[]]);if(v!==version||host!==backend)return;
 for(const row of data.members||[]){const score=dailyScore(reports.find(report=>report.day===date&&report.member===row.member)?.report);const card=node('article');card.className='pair-assessment-card';card.append(node('h2',displayName(row.member)+(row.mine?' · 我':'')),node('strong',score?.label||'暂无评分'));
 card.append(node('p',score?'每日参考分 · 固定公式':'当天尚无日报评分'));
 const details=node('details'),toggle=analysisDisclosure('评分','完整评分明细');details.append(toggle);card.append(details);
 const dl=node('dl');for(const part of score?.parts||[]){dl.append(node('dt',part.label),node('dd',(part.points==null?'待计算':formatScore(part.points)+' / '+part.available)+' · '+part.basis));}details.append(dl);if(score)details.append(node('p','总分 = '+score.formula));const foods=(food?.rows||[]).filter(f=>f.member===row.member&&f.status==='ready');if(foods.length){details.append(node('h3','当天已识别饮食'));for(const f of foods){const label={breakfast:'早餐',lunch:'午餐',dinner:'晚餐',snack:'加餐'}[f.kind];details.append(node('p',label+' · '+(f.result?.minKcal==null?'—':f.result.minKcal+'–'+f.result.maxKcal+' kcal')+' · AI估算'));}}results.append(card);}
 status.textContent='';
 }catch{if(v===version)status.textContent='双方评分暂时读取失败，请重试；没有把错误记成零分。';}}
$('pairAssessmentRefresh').onclick=load;day.onchange=()=>void load();
for(const event of ['hashchange','cf-management-updated','cf-screen-changed','cf-profiles-updated'])window.addEventListener(event,()=>{if(document.body.dataset.screen==='assessment')void load();});
export function setPairAssessmentBackend(value){backend=value;++version;results.replaceChildren();status.textContent='登录并绑定后查看双方评分。';if(value&&document.body.dataset.screen==='assessment')void load();}
