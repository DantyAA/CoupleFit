// Static starting estimate. Recalculate only from a new measurement supplied by the user.
export function nutritionPlan(input,day){
 const {sex,date}=input;
 const [height,weight,target,age,activity]=['height','weight','target','age','activity'].map(k=>Number(input[k]));
 const start=Date.parse(day+'T00:00:00Z'),end=Date.parse(date+'T00:00:00Z');
 const days=(end-start)/86400000;
 if(!['男','女'].includes(sex)||![1.2,1.375,1.55,1.725].includes(activity)||
    !(height>=120&&height<=230&&weight>=30&&weight<=300&&target>=30&&target<=300&&
    Number.isInteger(age)&&age>=20&&age<=78))return {error:'请核对身体数据，当前估算适用于 20–78 岁。'};
 if(!(days>0)||new Date(end).toISOString().slice(0,10)!==date)return {error:'请选择今天之后的目标日期。'};
 if(Math.min(weight,target)/(height/100)**2<18.5)return {error:'当前或目标体重偏低，请先和营养师确认合适的目标。'};
 const rest=10*weight+6.25*height-5*age+(sex==='男'?5:-161);
 const maintenance=Math.round(rest*activity);
 const floor=Math.max(Math.ceil(rest),sex==='男'?1500:1200);
 if(maintenance<floor)return {error:'预计日常消耗过低，请核对资料或咨询营养师。'};
 const change=target-weight;
 const limit=change<0?Math.min(500,maintenance-floor,maintenance*0.2):300;
 if(!limit&&change)return {error:'当前不建议继续减少摄入，请调整目标体重。'};
 const energy=change*7700;
 const required=change?Math.ceil(Math.abs(energy)/limit):0;
 if(required>days){
  const earliest=new Date(start+required*86400000).toISOString().slice(0,10);
  return {error:'时间太紧，建议延长至 '+earliest+' 或缩小体重变化幅度。',earliest};
 }
 const kcal=Math.round(maintenance+energy/days);
 return {kcal,maintenance,days,carbs:Math.round(kcal*.5/4),protein:Math.round(kcal*.2/4),fat:Math.round(kcal*.3/9)};
}
