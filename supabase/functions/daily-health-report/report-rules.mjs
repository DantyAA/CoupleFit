export const RUBRIC=Object.freeze({nutrition:30,activity:30,sleep:25,adaptation:15});
const states={met:1,partial:.5,notMet:0,review:null};
const finite=(n,min,max)=>typeof n==='number'&&Number.isFinite(n)&&n>=min&&n<=max;
const text=(s,max=2000)=>typeof s==='string'&&s.length<=max;
const keys=(o,names)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===names.length&&names.every(k=>Object.hasOwn(o,k));
export function managementScore(answers){
 let coverage=0,score=0;const parts={};
 for(const [key,weight] of Object.entries(RUBRIC)){
  const state=answers[key],value=states[state];if(!Object.hasOwn(states,state))throw Error('invalid_rubric');
  const points=value===null?null:weight*value;parts[key]={weight,state,points};if(points!==null){coverage+=weight;score+=points;}
 }
 return {rule:1,coverage,score:coverage===100?score:null,needs_review:coverage<100,parts};
}
export function validateAnalysis(a){
 const fields=['summary','meals','measurement','answers','reasons','uncertainties','nextDay'];
 if(!keys(a,Object.hasOwn(a||{},'judgment')?[...fields,'judgment']:fields))return false;
 if(a.judgment&&(!keys(a.judgment,['nutrition','activity','context'])||
   Object.values(a.judgment).some(item=>!keys(item,['score','basis'])||!text(item.basis,600)||
     (item.score!==null&&(!finite(item.score,0,100)||!item.basis.trim())))))return false;
 if(!text(a.summary)||!Array.isArray(a.meals)||a.meals.length>4||new Set(a.meals.map(m=>m?.meal)).size!==a.meals.length)return false;
 if(!a.meals.every(m=>keys(m,['meal','foods','confidence'])&&['breakfast','lunch','dinner','snack'].includes(m.meal)&&Array.isArray(m.foods)&&m.foods.length<=20&&m.foods.every(f=>text(f,100))&&finite(m.confidence,0,1)))return false;
 const m=a.measurement;
 if(!keys(m,['weight','unit','bodyFat','skeletalMuscle','water','confidence']))return false;
 if(!(m.weight===null||finite(m.weight,20,500))||!['kg','jin',null].includes(m.unit)||(m.weight===null)!==(m.unit===null)||!finite(m.confidence,0,1))return false;
 if(![m.bodyFat,m.water].every(n=>n===null||finite(n,.1,90))||!(m.skeletalMuscle===null||finite(m.skeletalMuscle,1,150)))return false;
 if(!keys(a.answers,Object.keys(RUBRIC))||!keys(a.reasons,Object.keys(RUBRIC)))return false;
 if(!Object.keys(RUBRIC).every(k=>Object.hasOwn(states,a.answers[k])&&text(a.reasons[k],500)))return false;
 if(!Array.isArray(a.uncertainties)||a.uncertainties.length>20||!a.uncertainties.every(s=>text(s,300)))return false;
 const p=a.nextDay;if(!keys(p,['meals','activity','sleep','adaptation'])||!['activity','sleep','adaptation'].every(k=>text(p[k],1000))||!Array.isArray(p.meals)||p.meals.length!==3)return false;
 return new Set(p.meals.map(m=>m.meal)).size===3&&p.meals.every(m=>keys(m,['meal','name','ingredients','steps'])&&['breakfast','lunch','dinner'].includes(m.meal)&&text(m.name,100)&&text(m.steps,1000)&&Array.isArray(m.ingredients)&&m.ingredients.length>0&&m.ingredients.length<=20&&m.ingredients.every(i=>keys(i,['name','gramsForFour'])&&text(i.name,100)&&finite(i.gramsForFour,1,5000)));
}
function median(values){const a=[...values].sort((a,b)=>a-b);return a.length%2?a[(a.length-1)/2]:(a[a.length/2-1]+a[a.length/2])/2;}
function kg(m){return m.weight*(m.unit==='jin'?.5:1);}
export function fatReferee(day,current,history,period){
 const result=(state,reason,extra={})=>({state,reason,...extra});
 if(period==='on')return result('review','生理期读数只供观察，不用于判断减脂胜负。');
 const cutoff=Date.parse(day+'T00:00:00Z'),rows=[...(history??[]),{day,measurement:current,period}];
 const valid=rows.filter(r=>r.period!=='on'&&r.measurement?.confidence>=.85&&r.measurement.weight!==null&&r.measurement.bodyFat!==null&&['kg','jin'].includes(r.measurement.unit));
 const prior=valid.filter(r=>{const d=(cutoff-Date.parse(r.day+'T00:00:00Z'))/86400000;return d>=7&&d<14});
 const recent=valid.filter(r=>{const d=(cutoff-Date.parse(r.day+'T00:00:00Z'))/86400000;return d>=0&&d<7});
 if(new Set(prior.map(r=>r.day)).size<3||new Set(recent.map(r=>r.day)).size<3)return result('insufficient','前后两个7日窗口各需至少3个可信同日体重/体脂样本；不需要为比赛额外称重。');
 const stats=group=>({weight:median(group.map(r=>kg(r.measurement))),fatMass:median(group.map(r=>kg(r.measurement)*r.measurement.bodyFat/100))});
 const muscle=group=>group.map(r=>r.measurement.skeletalMuscle).filter(n=>finite(n,1,150));
 const water=group=>group.map(r=>r.measurement.water).filter(n=>finite(n,.1,90));
 const pm=muscle(prior),rm=muscle(recent),pw=water(prior),rw=water(recent);
 const evidence={prior:stats(prior),recent:stats(recent),coverage:{prior:prior.length,recent:recent.length,muscle:[pm.length,rm.length],water:[pw.length,rw.length]}};
 if(pm.length<3||rm.length<3||pw.length<3||rw.length<3)return result('insufficient','体重/体脂可观察，但同日骨骼肌或水分样本不足，不评价减脂质量或判胜。',evidence);
 evidence.muscle={prior:median(pm),recent:median(rm)};evidence.water={prior:median(pw),recent:median(rw)};
 if(evidence.muscle.recent<evidence.muscle.prior)return result('review','骨骼肌读数下降需核对，不诊断肌肉流失，不据此判胜。',evidence);
 return result('observe','仅展示个人趋势；水分、生理期及肌肉变化需要复核，不按单日减重判胜或自动结算奖金。',evidence);
}
export function buildReport(job,a){
 if(!validateAnalysis(a))throw Error('invalid_analysis');
 const t=job.tasks;
 let measurement=a.measurement;
 const uncertainties=[...a.uncertainties];
 const hasWeight=!!t?.weight_photos?.length;
 if(!hasWeight){
  if(['weight','bodyFat','skeletalMuscle','water'].some(key=>measurement[key]!==null))uncertainties.push('缺少体脂截图，模型返回的测量值未采纳。');
  measurement={weight:null,unit:null,bodyFat:null,skeletalMuscle:null,water:null,confidence:0};
 }
 const savedMealKeys=new Set((job.mealEnergy||[]).filter(x=>x.result?.foods?.length).map(x=>x.kind));
 const meals=a.meals.filter(meal=>{
  const source=t?.meal_entries?.[meal.meal];
  if(!source?.photos?.length&&!t?.meal_photos?.length){uncertainties.push('缺少'+meal.meal+'餐图，模型返回的食物识别未采纳。');return false;}
  return true;
 });
 for(const key of ['breakfast','lunch','dinner','snack'])if(t?.meal_entries?.[key]?.photos?.length&&!savedMealKeys.has(key)&&!meals.some(meal=>meal.meal===key))uncertainties.push(key+'餐图尚未得到完整识别，请保留原图复核。');
 // Missing or ambiguous evidence never becomes a failing zero or an automatic winner.
 const answers={...a.answers};
 if(t?.sleep==null)answers.sleep='review';
 const reasons={...a.reasons};
 if(!t?.activity?.trim()){
  const basal=job.energyEvidence?.basalKcal;
  answers.activity='partial';
  reasons.activity=finite(basal,300,8000)?'未填运动，按基础档计 15/30 分。基础代谢 '+basal+' kcal。':'未填运动，按基础档计 15/30 分。';
 }
 if(['breakfast','lunch','dinner'].some(key=>!t?.meal_entries?.[key]?.skipped&&!t?.meal_entries?.[key]?.photos?.length&&!(t?.meal_entries?.[key]?.notes?.trim()&&(job.mealEnergy||[]).some(meal=>meal.kind===key&&finite(meal.result?.minKcal,0,6000)&&finite(meal.result?.maxKcal,meal.result.minKcal,6000))))&&!t?.meal_photos?.length)answers.nutrition='review';
 if(['breakfast','lunch','dinner'].every(key=>t?.meal_entries?.[key]?.skipped))answers.nutrition='review';
 for(const meal of a.meals)if(meal.confidence<.85)answers.nutrition='review';
 if(t?.weight_photos?.length){
  const cached=job.energyEvidence;
  if(measurement.weight===null&&!finite(cached?.weightKg,20,400))uncertainties.push('体测截图暂无可靠的体重读数。');
  if(measurement.bodyFat===null&&!finite(cached?.bodyFat,1,75))uncertainties.push('体测截图暂无可靠的体脂率读数。');
 }
 const score=managementScore(answers);
 const needsReview=uncertainties.length>0||(hasWeight&&measurement.confidence<.85)||a.meals.some(m=>m.confidence<.85);
 const planText=JSON.stringify(a.nextDay);
 if(/(?:每天|每日).{0,8}(?:500|600|700|800)\s*(?:千卡|大卡)|(?:建议|需要|应该|请).{0,8}(?:断食|脱水|催吐|泻药|带病运动)/.test(planText))throw Error('invalid_analysis');
 return {rule:1,needsReview,analysis:{summary:a.summary,meals,reasons,uncertainties,judgment:a.judgment??null},
  mealRecordStatus:Object.fromEntries(Object.entries(t?.meal_entries||{}).map(([key,value])=>[key,{skipped:!!value.skipped,photoCount:value.photos?.length||0,hasNotes:!!value.notes?.trim()}])),
  measurement,period:t?.period??null,sleep:t?.sleep??null,sleepSessions:t?.sleep_sessions??null,management:score,
  fatReferee:fatReferee(job.day,measurement,job.history,t?.period),
  nextDay:a.nextDay,disclaimer:'AI 辅助识别与生活安排建议，可能出错，不是医疗诊断。图片不足不臆测热量、份量或健康结论；不自动发放奖金。'};
}
export function retryable(status){return status===429||status>=500&&status<=599;}

export function providerFailure(status,body){
 const known=['insufficient_quota','credit_balance_exhausted','organization_spend_limit_exceeded','project_spend_limit_exceeded','api_key_spend_limit_exceeded','organization_usage_limit_exceeded','rate_limit_exceeded','slow_down','invalid_api_key','model_not_found','unsupported_country_region_territory'];
 const raw=[body?.error?.code,body?.error?.type].find(value=>known.includes(value)),code=raw??'provider_error';
 const quota=status===402||['insufficient_quota','credit_balance_exhausted','organization_spend_limit_exceeded','project_spend_limit_exceeded','api_key_spend_limit_exceeded','organization_usage_limit_exceeded'].includes(code);
 return {code,retry:!quota&&retryable(status),jobCode:quota?'provider_quota':'provider_'+status};
}
