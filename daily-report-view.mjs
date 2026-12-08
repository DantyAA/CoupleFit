import {energyBalance,energyRange} from './energy-balance.mjs';
import {displayName} from './pair-profiles.mjs';
// Native semantic tables: no extra grid library or client-side AI calls.
const labels={breakfast:'早餐',lunch:'午餐',dinner:'晚餐',snack:'加餐与饮品'};
const parts={nutrition:'均衡营养',activity:'活动与恢复',sleep:'睡眠照护',adaptation:'安全计划调整'};
const stateLabels={met:'证据支持',partial:'部分满足',notMet:'未满足',review:'证据不足'};
const num=(v,d=1)=>typeof v==='number'&&Number.isFinite(v)?new Intl.NumberFormat('zh-CN',{maximumFractionDigits:d}).format(v):'—';
const element=(tag,text,className)=>{const node=document.createElement(tag);if(text!=null){const value=String(text).split(/(?<=[。！？\n])/u).filter(sentence=>!/(待补充|请补充|需要补充)/.test(sentence)).join('').trim();node.textContent=value||(['td','th','dd'].includes(tag)?'—':'');if(!value&&tag==='p')node.hidden=true;}if(className)node.className=className;return node;};
function table(parent,title,columns,rows){
 const region=element('div',null,'report-table-wrap');region.tabIndex=0;region.setAttribute('role','region');region.setAttribute('aria-label',title+'，可横向滑动');
 const t=element('table');t.append(element('caption',title));const head=element('thead'),hr=element('tr');for(const name of columns){const th=element('th',name);th.scope='col';hr.append(th);}head.append(hr);t.append(head);
 const body=element('tbody');for(const row of rows){const tr=element('tr');row.forEach((value,index)=>{const cell=element(index===0?'th':'td',value??'—');if(index===0)cell.scope='row';tr.append(cell);});body.append(tr);}t.append(body);region.append(t);parent.append(region);return t;
}
function reportSection(root,title){
 const section=element('details',null,'report-section');section.open=true;section.append(element('summary',title));root.append(section);return section;
}
export function renderDailyReport(row){
 const root=element('div',null,'report-body'),r=row.report;
 const state={queued:'等待生成',processing:'AI 分析中',retry:'等待重试',failed:'生成失败',needs_review:'日报已生成'};
 root.append(element('p',row.status==='ready'?(row.cleanupPending?'正式日报已保存 · 原图清理中':'正式日报已保存 · 原始资料已清理'):(state[row.status]||'状态待确认')+' · 原始打卡和图片保留','report-status'));
 if(!r){table(root,'生成进度',['项目','当前状态'],[['尝试次数',row.attempts??0],['处理状态',row.code==='provider_quota'?'API 额度或使用上限需核对':row.status==='failed'?'本次处理已失败':state[row.status]||'等待后台处理'],['原始资料','保留']]);return root;}
 root.append(element('p',(row.day||'')+' / '+(displayName(row.member)||''),'report-kicker'),element('h2','每日健康报告'));
 const cachedMeals=r.mealEnergy||[],mealFoods=key=>cachedMeals.find(x=>x.kind===key)?.result?.foods||[];
 const recognized=Object.keys(labels).filter(key=>mealFoods(key).length||r.analysis?.meals?.some(x=>x.meal===key&&x.foods?.length));
 const withHeat=cachedMeals.filter(x=>Number.isFinite(x.result?.minKcal)&&Number.isFinite(x.result?.maxKcal));
 const strongest=withHeat.find(x=>withHeat.every(y=>x===y||x.result.minKcal>y.result.maxKcal));
 const mealFinding=strongest&&withHeat.length>1?labels[strongest.kind]+'的估算摄入高于其余已估算餐次':recognized.length?'已识别'+recognized.map(key=>labels[key]).join('、'):null;
 const energy=r.energyExpenditure;
 const heat=energy?energyBalance({},[],row.member,new Set(),energy):null;
 const keyFindings=[mealFinding,heat?.total?'全天消耗 '+energyRange(heat.total):heat?.natural?'日常消耗 '+energyRange(heat.natural):null,
  r.sleep!=null?'睡眠 '+num(r.sleep)+' 小时':null].filter(Boolean);
 const fullSummary=r.analysis?.summary?.trim()||'';
 const firstPoint=fullSummary.match(/^[^。！？\n]+[。！？]?/)?.[0]||fullSummary;
 const brief=firstPoint.length>86?firstPoint.slice(0,85)+'…':firstPoint;
 root.append(element('p',keyFindings.slice(0,2).join(' · ')||brief||'暂无分析结论','report-brief'));
 const details=element('div',null,'report-overview');
 const remaining=!keyFindings.length&&fullSummary.startsWith(brief)?fullSummary.slice(brief.length).trim():fullSummary;

 if(r.sleepSessions?.length){const section=reportSection(details,'睡眠时间与小睡');table(section,'实际记录的睡眠时间',['类型','入睡','起床'],r.sleepSessions.map(s=>[s.kind==='night'?'主要睡眠':'小睡',s.start.replace('T',' '),s.end.replace('T',' ')]));}
 if(r.energyExpenditure){const section=reportSection(details,'综合消耗账本'),e=energyBalance({},[],row.member,new Set(),r.energyExpenditure);table(section,'全天消耗预估',['类别','估算 kcal'],[['日常消耗（含基础代谢）',energyRange(e.natural)],['运动额外消耗',energyRange(e.exercise)],['全天总消耗',energyRange(e.total)]]);section.append(element('p',r.energyExpenditure.evidence));}
 if(r.mealEnergy?.length){const food=reportSection(details,'逐餐热量');table(food,'当天已识别饮食',['餐次','整餐估算 kcal','来源','识别食物'],r.mealEnergy.map(x=>[labels[x.kind]||x.kind,x.result?.minKcal==null?'无法可靠估算':x.result.minKcal+'–'+x.result.maxKcal,'LLM 识别估算',(x.result?.foods||[]).join('、')||'—']));}
 const scoredPoints=Object.values(r.management?.parts||{}).reduce((sum,part)=>sum+(part.points??0),0);
 const scoreText=r.management?.score!=null?num(r.management.score)+'/100':r.management?.coverage>0?num(scoredPoints)+'/'+num(r.management.coverage)+'（已评分项目）':'证据不足';
 const metrics=element('dl',null,'report-metrics');
 for(const [label,value,note] of [
  ['AI 辅助评分',scoreText,'缺失证据不计零'],
  ['评分证据覆盖',r.management?.coverage==null?'—':num(r.management.coverage)+'%','营养 / 活动 / 睡眠 / 调整'],
  ['睡眠记录',r.sleep==null?'未记录':num(r.sleep)+' 小时','记录时长不等于睡眠质量']
 ]){const item=element('div');item.append(element('dt',label),element('dd',value),element('small',note));metrics.append(item);}root.append(metrics,details);
 const evidence=reportSection(details,'评分依据');
 table(evidence,'健康管理评分明细',['维度','权重','得分','证据状态','依据'],Object.entries(parts).map(([key,label])=>{const p=r.management?.parts?.[key];return [label,(p?.weight??{nutrition:30,activity:30,sleep:25,adaptation:15}[key])+'%',p?.points==null?'待评':num(p.points),stateLabels[p?.state]||'证据不足',r.analysis?.reasons?.[key]||'尚无可靠依据'];}));
 const m=r.measurement||{},originalWeight=m.weight!=null&&['kg','jin'].includes(m.unit)?m.weight*(m.unit==='jin'?.5:1):null;
 const cachedWeight=r.energyExpenditure?.weightKg,cachedFat=r.energyExpenditure?.bodyFat;
 const bodyFat=m.bodyFat??(Number.isFinite(cachedFat)&&cachedFat>=1&&cachedFat<=75?cachedFat:null);
 const weightKg=originalWeight??(Number.isFinite(cachedWeight)&&cachedWeight>0?cachedWeight:null);
 const body=reportSection(details,'体测与趋势');body.open=weightKg!=null;
 const measurement=element('dl',null,'report-metrics');
 const readings=[
  ['体重',weightKg,'kg'],['体脂率',bodyFat,'%'],
  ['骨骼肌量',m.skeletalMuscle,'kg'],['身体水分',m.water,'%']
 ];
 for(const [label,value,unit] of readings){
  if(!Number.isFinite(value))continue;
  const item=element('div');item.append(element('dt',label),element('dd',num(value)+(unit==='%'?'%':' '+unit)));measurement.append(item);
 }
 if(measurement.childElementCount)body.append(measurement);
 else body.append(element('p','暂无可用体测读数。'));
 if(row.member==='女方'&&r.period==='on')body.append(element('p','已记录生理期。'));
 const meals=r.analysis?.meals||[],food=reportSection(details,'三餐观察');
 food.open=Object.keys(labels).some(key=>mealFoods(key).length||meals.some(x=>x.meal===key&&x.foods?.length));
 table(food,'三餐图像观察',['餐次','可辨识食物','识别来源 / 置信度'],Object.entries(labels).map(([key,label])=>{const meal=meals.find(x=>x.meal===key),cachedConfidence=cachedMeals.find(x=>x.kind===key)?.result?.confidence;return [label,meal?.foods?.join('、')||mealFoods(key).join('、')||(r.mealRecordStatus?.[key]?.skipped?'已记录未吃':'无可用识别结果'),meal?.foods?.length?(typeof meal.confidence==='number'?num(meal.confidence*100,0)+'%':'—'):mealFoods(key).length?'复用逐餐识别 · '+(Number.isFinite(cachedConfidence)?num(cachedConfidence*100,0)+'%':'置信度未记录'):'—'];}));
 food.append(element('p','食物份量与热量根据餐图、备注和已保存分析综合估算。','report-note'));
 const f=r.fatReferee||{},coverage=f.coverage||{};
 table(body,'前后 7 日趋势对照',['指标','前 7 日窗口','近 7 日窗口','变化'],[
  ['有效体重 / 体脂样本',coverage.prior==null?'不足':coverage.prior+' 日',coverage.recent==null?'不足':coverage.recent+' 日','每窗口至少 3 个可信同日样本'],
  ...[['体重中位数（kg）',f.prior?.weight,f.recent?.weight],['估算脂肪量中位数（kg）',f.prior?.fatMass,f.recent?.fatMass],['骨骼肌中位数（kg）',f.muscle?.prior,f.muscle?.recent],['水分中位数（%）',f.water?.prior,f.water?.recent]].map(([name,prior,recent])=>[name,num(prior),num(recent),prior!=null&&recent!=null?num(recent-prior):'证据不足'])
 ]);
 body.append(element('p',f.reason||'暂缺可靠趋势证据，不判胜负。','report-note'));
 const boilerplate=new Set(['日报综合了全天文字记录及已有逐餐分析，原图保留。']);
 if(weightKg!=null&&bodyFat!=null)boilerplate.add('体脂截图辨识置信度不足，请核对原图。');
 const uncertainties=[...new Set(r.analysis?.uncertainties||[])].filter(reason=>!boilerplate.has(reason)&&/冲突|疑似错位|读数异常/.test(reason));
 {const block=element('section',null,'report-review');block.append(element('h3','数据说明'),element('p','餐量和热量为估算。'));const list=element('ul');for(const reason of uncertainties)list.append(element('li',reason));if(uncertainties.length)block.append(list);details.append(block);}
 const synthesis=element('section',null,'report-review');
 synthesis.append(element('h3','综合分析'));
 const findings=[
  ['饮食',mealFinding],
  ['消耗',heat?.total?'全天消耗 '+energyRange(heat.total):heat?.natural?'日常消耗 '+energyRange(heat.natural)+'，全天总量暂缺':null],
  ['睡眠',r.sleep!=null?num(r.sleep)+' 小时'+(r.sleepSessions?.length?'，已记录 '+r.sleepSessions.length+' 段睡眠':''):null],
  ['体测',[weightKg!=null?num(weightKg)+' kg':null,bodyFat!=null?'体脂率 '+num(bodyFat)+'%':null].filter(Boolean).join(' · ')]
 ].filter(([,value])=>value);
 if(findings.length){const list=element('dl');for(const [label,value] of findings)list.append(element('dt',label),element('dd',value));synthesis.append(list);}
 if(brief)synthesis.append(element('p',brief));
 const extended=fullSummary.startsWith(brief)?fullSummary.slice(brief.length).trim():remaining;
 if(extended.length>100){
  const longAnalysis=element('details',null,'report-section');
  longAnalysis.append(element('summary','展开完整分析'),element('p',extended,'report-analysis-text'));
  synthesis.append(longAnalysis);
 }else if(extended)synthesis.append(element('p',extended,'report-analysis-text'));
 const detailedReasons=Object.entries(parts).filter(([key])=>r.management?.parts?.[key]?.points!=null&&r.analysis?.reasons?.[key]?.trim());
 if(detailedReasons.length){
  const list=element('dl');
  for(const [key,label] of detailedReasons)list.append(element('dt',label),element('dd',r.analysis.reasons[key]));
  synthesis.append(list);
 }
 if(!findings.length&&!remaining)synthesis.append(element('p','当天暂无可用分析。'));
 details.append(synthesis);
 const plan=reportSection(details,'明日安排与买菜清单');
 const shopping=new Map();
 for(const meal of r.nextDay?.meals||[]){
  const section=element('section',null,'report-recipe');section.append(element('h3','次日'+(labels[meal.meal]||'餐食')+' · '+(meal.name||'餐食建议')));
  table(section,'四人份食材用量',['食材','四人合计','单位'],(meal.ingredients||[]).map(i=>[i.name,num(i.gramsForFour,0),'g']));section.append(element('p',meal.steps||'暂无做法','report-recipe-steps'));plan.append(section);
  for(const i of meal.ingredients||[])if(typeof i.gramsForFour==='number'&&Number.isFinite(i.gramsForFour))shopping.set(i.name,(shopping.get(i.name)||0)+i.gramsForFour);
 }
 if(shopping.size)table(plan,'四人份买菜清单',['食材','三餐合计用量','单位'],[...shopping].map(([name,grams])=>[name,num(grams,0),'g']));
 const arrangements=[['活动与恢复',r.nextDay?.activity],['睡眠',r.nextDay?.sleep],['个体适配',r.nextDay?.adaptation]].filter(([,value])=>value?.trim());if(arrangements.length)table(plan,'次日生活安排',['项目','建议'],arrangements);
 plan.append(element('p','食材克数为四人合计建议量；按食欲、过敏和身体情况调整。','report-note'));
 details.append(element('p',r.disclaimer||'AI 辅助报告可能出错，不是医疗诊断。','report-disclaimer'));
 return root;
}
