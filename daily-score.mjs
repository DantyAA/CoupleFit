import {energyBalance,energyRange} from './energy-balance.mjs';

const meals=['breakfast','lunch','dinner'];
const round=value=>Math.round(value*10)/10;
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
  const parts=[
    {label:'打卡完整度',max:25,points:5*logs,available:weightKnown?25:20,
      basis:`三餐 ${loggedMeals}/3 · 睡眠${hasSleep?'已记录':'未记录'} · 体测${hasWeight?'已记录':weightKnown?'未上传':'历史上传状态未保存'}。每项 5 分。`},
    {label:'睡眠时长',max:35,points:hasSleep?round(35*Math.min(report.sleep/7,1)):null,available:hasSleep?35:0,
      basis:hasSleep?`${round(report.sleep)} 小时 ÷ 7 小时 × 35 分，最高 35 分。`:'缺少睡眠时长。'},
    {label:'摄入与消耗匹配',max:40,points:outside===null?null:round(40*Math.max(0,1-outside/.40)),available:outside===null?0:40,
      basis:outside===null?'需要完整餐次热量与至少一项消耗估算。':
        `摄入 ${energyRange(energy.intake)}，${energy.total?'全天':'日常'}消耗 ${energyRange(expenditure)}。区间中值之比 ${round(ratio*100)}%，90%–110% 为满分区，区间外每偏离 1 个百分点扣 1 分${energy.total?'':'，运动尚未计入'}。`}
  ];
  const available=parts.reduce((sum,part)=>sum+part.available,0);
  const points=round(parts.reduce((sum,part)=>sum+(part.points??0),0));
  return {parts,available,points,label:`${points}/${available}${available<100?'（可计算项）':''}`};
}
