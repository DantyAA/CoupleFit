import {energyBalance,energyRange} from './energy-balance.mjs';

const meals=['breakfast','lunch','dinner'];
const round=value=>Math.round((value+Number.EPSILON)*100)/100;
export const formatScore=value=>value.toFixed(2);
const middle=([min,max])=>(min+max)/2;
const validSleep=value=>Number.isFinite(value)&&value>=0&&value<=24;

export function dailyScore(report){
  if(!report)return null;
  const saved=report.mealEnergy||[];
  const records={...report.mealRecordStatus};
  for(const {kind,result} of saved)if(!records[kind]&&result)records[kind]={hasNotes:true};
  const loggedMeals=meals.filter(kind=>records[kind]?.skipped||records[kind]?.photoCount>0||
    saved.some(meal=>meal.kind===kind&&meal.result)).length;
  const measurement=report.measurement;
  const measuredWeight=Number.isFinite(measurement?.weight)&&['kg','jin'].includes(measurement?.unit)
    ?measurement.weight*(measurement.unit==='jin'?.5:1):null;
  const estimate={...report.energyExpenditure};
  estimate.weightKg??=measuredWeight;
  const hasWeight=report.weightPhotoCount>0||measuredWeight!==null||Number.isFinite(estimate.weightKg);
  const weightKnown=Number.isInteger(report.weightPhotoCount)||hasWeight;
  const hasSleep=validSleep(report.sleep);
  const logs=loggedMeals+Number(hasWeight)+Number(hasSleep);
  const energy=energyBalance(records,saved.map(meal=>({...meal,member:undefined,status:'ready'})),undefined,new Set(),estimate);
  const expenditure=energy.total??energy.natural;
  const ratio=energy.complete&&expenditure&&middle(expenditure)>0?middle(energy.intake)/middle(expenditure):null;
  const outside=ratio===null?null:Math.max(.9-ratio,ratio-1.1,0);
  const sleepPoints=hasSleep?round(35*Math.min(report.sleep/7,1)):null;
  const energyPoints=outside===null?null:round(Math.max(0,40-outside*100));
  const parts=[
    {label:'打卡完整度',max:25,points:5*logs,available:weightKnown?25:20,
      basis:`三餐 ${loggedMeals}/3、睡眠 ${Number(hasSleep)}/1、体测 ${weightKnown?Number(hasWeight)+'/1':'历史上传状态未知'}。计算：5 × (${loggedMeals} + ${Number(hasSleep)} + ${Number(hasWeight)}) = ${formatScore(5*logs)} 分。`},
    {label:'睡眠时长',max:35,points:sleepPoints,available:hasSleep?35:0,
      basis:hasSleep?`min(${report.sleep} ÷ 7, 1) × 35 = ${formatScore(sleepPoints)} 分。单位为小时，封顶 35 分。`:'缺少睡眠时长。'},
    {label:'摄入与消耗匹配',max:40,points:energyPoints,available:outside===null?0:40,
      basis:outside===null?'需要完整餐次热量与至少一项消耗估算。':
        `摄入 ${energyRange(energy.intake)}，${energy.total?'全天':'日常'}消耗 ${energyRange(expenditure)}。区间中值 = (下限 + 上限) ÷ 2。比例 = ${formatScore(middle(energy.intake))} ÷ ${formatScore(middle(expenditure))} × 100% ≈ ${formatScore(ratio*100)}%。偏离 = max(90 − 比例, 比例 − 110, 0) ≈ ${formatScore(outside*100)} 个百分点。得分 = max(0, 40 − 偏离) = ${formatScore(energyPoints)} 分${energy.total?'':'，暂按日常消耗，未计入运动'}。`}
  ];
  const available=parts.reduce((sum,part)=>sum+part.available,0);
  const points=round(parts.reduce((sum,part)=>sum+(part.points??0),0));
  const formula=parts.filter(part=>part.points!==null).map(part=>formatScore(part.points)).join(' + ')+' = '+formatScore(points)+' 分';
  return {parts,available,points,formula,label:`${formatScore(points)}/${available}${available<100?'（可计算项）':''}`};
}
