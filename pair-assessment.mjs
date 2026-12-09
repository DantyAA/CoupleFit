import {dailyScore,formatScore,recentScoreReports,previousScoreMonth} from './daily-score.mjs';
import {displayAvatar,displayName,MEMBER_DISPLAY_ORDER} from './pair-profiles.mjs';
import {shanghaiClock} from './health-daily-tasks.mjs';

const byId=id=>document.getElementById(id);
const day=byId('pairAssessmentDay'),results=byId('pairAssessmentResults'),status=byId('pairAssessmentStatus');
const refresh=byId('pairAssessmentRefresh');
let backend,version=0;
day.value=day.max=shanghaiClock().day;
day.min='2026-12-07';

function node(tag,content,className){
  const el=document.createElement(tag);
  if(content!=null)el.textContent=content;
  if(className)el.className=className;
  return el;
}
function scoreCard(member,record,prior){
  const score=dailyScore(record?.report?{...record.report,day:record.day}:null,prior);
  const card=node('article',null,'pair-assessment-card');
  const header=node('header',null,'pair-score-header');
  const avatar=node('img',null,'pair-score-avatar');
  avatar.src=displayAvatar(member.member);
  avatar.alt='';
  header.append(avatar,node('h2',displayName(member.member)+(member.mine?' · 我':'')));
  card.append(header);
  if(!score?.available){
    card.append(node('p','当天的日报评分还未生成。','pair-score-empty'));
    return card;
  }
  const total=node('div',null,'pair-score-total');
  total.append(node('span','每日参考分'),node('strong',formatScore(score.points)),node('span','/ '+score.available+' 分'));
  card.append(total);
  if(score.available<100)card.append(node('p','当前仅计算已有数据的项目。','pair-score-empty'));

  const summary=node('dl',null,'pair-score-breakdown');
  for(const part of score.parts){
    const line=node('div',null,'pair-score-line');
    line.append(node('dt',part.label),node('dd',part.points==null?'未纳入':formatScore(part.points)+' / '+part.available));
    summary.append(line);
  }
  card.append(summary);
  return card;
}
async function load(){
  const host=backend,v=++version,date=day.value;
  if(!host?.assessment){status.textContent='登录并绑定后查看双方评分。';return;}
  status.textContent='正在读取双方评分…';
  results.setAttribute('aria-busy','true');
  refresh.disabled=true;
  if(results.dataset.day!==date)results.replaceChildren();
  try{
    const [data,reports,priorMonth]=await Promise.all([
      host.assessment(date),host.reports?host.reports(date.slice(0,7)):[],
      host.reports&&Number(date.slice(8))<14?host.reports(previousScoreMonth(date.slice(0,7))).catch(()=>[]):[]
    ]);
    if(v!==version||host!==backend)return;
    const cards=[...(data.members||[])].sort((a,b)=>MEMBER_DISPLAY_ORDER.indexOf(a.member)-MEMBER_DISPLAY_ORDER.indexOf(b.member)).map(member=>scoreCard(member,
      reports.find(row=>row.day===date&&row.member===member.member),
      recentScoreReports([...priorMonth,...reports],date,member.member)));
    results.replaceChildren(...cards);
    results.dataset.day=date;
    status.textContent=cards.length?'':'当天还没有双方评分。';
  }catch{
    if(v===version)status.textContent='暂时无法读取评分，请重试。';
  }finally{
    if(v===version){refresh.disabled=false;results.removeAttribute('aria-busy');}
  }
}
refresh.onclick=load;
day.onchange=load;
for(const event of ['hashchange','cf-management-updated','cf-screen-changed','cf-profiles-updated']){
  window.addEventListener(event,()=>{if(document.body.dataset.screen==='assessment')void load();});
}
export function setPairAssessmentBackend(value){
  backend=value;
  ++version;
  refresh.disabled=false;
  results.removeAttribute('aria-busy');
  results.replaceChildren();
  status.textContent='登录并绑定后查看双方评分。';
  if(value&&document.body.dataset.screen==='assessment')void load();
}
