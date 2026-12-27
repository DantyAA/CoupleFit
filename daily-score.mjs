import {energyRange} from './energy-balance.mjs';

import {energyObservation} from './scientific-assessment.mjs';
const round=value=>Math.round((value+Number.EPSILON)*100)/100;
export const formatScore=value=>value.toFixed(2);
const center=([min,max])=>(min+max)/2;
const clip=value=>Math.min(1,Math.max(0,value));
const part=(label,max,value,basis)=>({label,max,points:value===null?null:round(value),available:value===null?0:max,basis});
const clock=time=>/T\d\d:\d\d/.test(time||'')?Number(time.slice(11,13))*60+Number(time.slice(14,16)):null;
const distance=(a,b)=>Math.min(Math.abs(a-b),1440-Math.abs(a-b));
const median=values=>{const sorted=[...values].sort((a,b)=>a-b),i=(sorted.length-1)/2;return (sorted[Math.floor(i)]+sorted[Math.ceil(i)])/2;};
const mainSleep=report=>report.sleepSessions?.find(session=>session.kind==='night');
function sleepParts(report,prior){
  const night=mainSleep(report),start=clock(night?.start),wake=clock(night?.end);
  const duration=night?(Date.parse(night.end+'+08:00')-Date.parse(night.start+'+08:00'))/3600000:report.sleep;
  const hours=Number.isFinite(duration)&&duration>=0&&duration<=24?duration:null;
  const naps=(report.sleepSessions||[]).filter(session=>session.kind==='nap').length;
  const priorNights=prior.map(mainSleep).filter(Boolean);
  const starts=priorNights.map(n=>clock(n.start)).filter(n=>n!==null);
  const wakes=priorNights.map(n=>clock(n.end)).filter(n=>n!==null);
  const timing=(label,max,reference,current,time)=>{
    if(current===null||reference.length<2)return part(label,max,null,'需要当日时刻和至少两晚历史主睡；已有时长仍计分。');
    const usual=(current+median(reference.map(other=>(other-current+2160)%1440-720))+1440)%1440;
    const shift=distance(current,usual);
    return part(label,max,max*clip(1-Math.max(0,shift-30)/150),
      `${time.slice(11,16)} 较本人近期中位时刻偏移 ${formatScore(shift)} 分钟。前30分钟免扣，得分 = ${max} × max(0, 1 − max(0, ${formatScore(shift)} − 30) ÷ 150)。`);
  };
  return [
    part('主睡时长',6,hours===null?null:6*Math.min(hours/7,1),hours===null?'暂无有效睡眠时长。':
      `${night?'主睡':'已记录总睡眠'} ${formatScore(hours)} 小时${naps?'，另有 '+naps+' 段小睡':''}。得分 = 6 × min(${formatScore(hours)} ÷ 7, 1)。`),
    timing('入睡规律',2,starts,start,night?.start),
    timing('起床规律',2,wakes,wake,night?.end)
  ];
}
function bodyParts(report,prior){
  const date=Date.parse(report.day+'T00:00:00Z');
  const byDay=new Map([...prior,report].map(row=>[row.day,row]));
  const samples=[...byDay.values()].flatMap(row=>{
    if(row.period==='on'||row.analysis?.uncertainties?.some(note=>/体(重|脂|测).*冲突|冲突.*体(重|脂|测)/.test(note)))return [];
    const m=row.measurement;
    const kg=Number.isFinite(m?.weight)&&['kg','jin'].includes(m.unit)?m.weight*(m.unit==='jin'?.5:1):row.energyExpenditure?.weightKg;
    const fat=m?.bodyFat??row.energyExpenditure?.bodyFat;
    const age=(date-Date.parse(row.day+'T00:00:00Z'))/86400000;
    return Number.isFinite(kg)&&kg>=20&&Number.isFinite(fat)&&fat>=1&&fat<=75&&age>=0&&age<14?
      [{kg,fatMass:kg*fat/100,leanMass:kg*(1-fat/100),age}]:[];
  });
  let recent=samples.filter(x=>x.age<7),previous=samples.filter(x=>x.age>=7);
  let windowLabel='两段7日中值';
  if(previous.length<3&&samples.length>=6&&samples.some(x=>x.age>=6)){
    const ordered=[...samples].sort((a,b)=>a.age-b.age);
    recent=ordered.slice(0,3);previous=ordered.slice(-3);
    windowLabel='初步趋势（最早与最近各3个有效日中值）';
  }
  if(recent.length<3||previous.length<3){
    const note='初评需覆盖至少7天、6次有效同日体测，当前 '+samples.length+' 次。双周对比需每周至少3次。'+'近7天 '+recent.length+'/3 天，前7天 '+previous.length+'/3 天；使用同日体重和体脂率。';
    return [part('脂肪量变化',40,null,note),part('去脂体重保持',15,null,note)];
  }
  const weight=median(previous.map(x=>x.kg));
  const fatBefore=median(previous.map(x=>x.fatMass)),fatNow=median(recent.map(x=>x.fatMass));
  const leanBefore=median(previous.map(x=>x.leanMass)),leanNow=median(recent.map(x=>x.leanMass));
  const fatChange=100*(fatBefore-fatNow)/weight,leanLoss=100*(leanBefore-leanNow)/weight;
  return [
    part('脂肪量变化',40,40*clip((fatChange+.25)/.75),
      '脂肪量 = 体重 × 体脂率。'+windowLabel+' '+formatScore(fatBefore)+' → '+formatScore(fatNow)+' kg；变化 ÷ 前期体重中值 '+formatScore(weight)+' kg ≈ '+formatScore(fatChange)+'%。得分 = 40 × clamp((变化百分数 + 0.25) ÷ 0.75, 0, 1)，超过计分区间后不加分。'),
    part('去脂体重保持',15,15*clip(1-Math.max(0,leanLoss-.15)/.6),
      '去脂体重 = 体重 − 估算脂肪量。'+windowLabel+' '+formatScore(leanBefore)+' → '+formatScore(leanNow)+' kg；下降约占前期体重 '+formatScore(leanLoss)+'%。得分 = 15 × clamp(1 − max(0, 下降百分数 − 0.15) ÷ 0.60, 0, 1)。去脂体重包含水分。')
  ];
}

export function dailyScore(report,prior=[]){
  if(!report)return null;
  const energy=energyObservation(report);
  const expenditure=energy.total;
  const ratio=energy.complete&&energy.intake&&expenditure&&center(expenditure)>0?center(energy.intake)/center(expenditure):null;
  const outside=ratio===null?null:Math.max(.80-ratio,ratio-.95,0);
  const judgment=report.analysis?.judgment;
  const aiPart=(key,label,max,missing)=>{
    const input=judgment?.[key];
    if(!Number.isFinite(input?.score)||input.score<0||input.score>100||!input.basis?.trim())return part(label,max,null,missing);
    return part(label,max,input.score*max/100,'AI 依据：'+input.basis+' 得分 = '+formatScore(input.score)+' ÷ 100 × '+max+'。');
  };
  const activity=aiPart('activity','运动与恢复',15,'运动为选填，资料不足时不纳入分数。');
  const extra=energy.exercise&&center(energy.exercise);
  const baseline=energy.natural&&center(energy.natural);
  if(extra>0&&baseline>0){
    const fraction=extra/baseline;
    const effort=8*clip(fraction/.20);
    const explanation=`运动额外消耗中值 ${formatScore(extra)} ÷ 日常消耗中值 ${formatScore(baseline)} = ${formatScore(100*fraction)}%。运动量 = 8 × min(比例 ÷ 20%, 1) = ${formatScore(effort)}，封顶后不再奖励额外消耗。`;
    if(activity.points===null)Object.assign(activity,{...part('运动与恢复',15,effort,explanation+' 暂无恢复判断，仅计运动量。'),available:8});
    else{
      const recovery=activity.points;
      activity.points=Math.max(recovery,round(effort+judgment.activity.score*7/100));
      activity.basis=explanation+' 运动与恢复质量 = '+formatScore(judgment.activity.score)+' ÷ 100 × 7。两项相加，与单按恢复和训练质量计分的 '+formatScore(recovery)+' 分取较高值，避免轻运动反而减分。AI 依据：'+judgment.activity.basis;
    }
  }
  const sleepHistory=prior.filter(row=>!row.day||(row.day<report.day&&Date.parse(report.day+'T00:00:00Z')-Date.parse(row.day+'T00:00:00Z')<=7*86400000));
  const parts=[
    ...bodyParts(report,prior),
    part('减脂能量匹配',8,outside===null?null:8*clip(1-outside/(ratio < .80 ? .40 : .30)),outside===null?'需完整三餐和已记录的加餐热量、全天消耗。只凭体重或部分运动记录不推算全天缺口。':
      `摄入 ${energyRange(energy.intake)}，${energy.total?'全天':'日常'}消耗 ${energyRange(expenditure)}。中值比 = ${formatScore(center(energy.intake))} ÷ ${formatScore(center(expenditure))} × 100% ≈ ${formatScore(ratio*100)}%。估算缺口率 ${formatScore((1-ratio)*100)}%。比赛满分区间为估算缺口 5%–20%，不作为个人饮食目标。偏离 = max(80 − 中值比, 中值比 − 95, 0) ≈ ${formatScore(outside*100)} 个百分点；得分 = 8 × max(0, 1 − 偏离 ÷ ${ratio<.80?40:30})${energy.total?'':'，运动未计入总消耗'}。`),
    aiPart('nutrition','摄入与营养质量',12,'需要基于实际三餐的 AI 判断。'),
    ...sleepParts(report,sleepHistory),
    activity
  ];
  const available=parts.reduce((sum,item)=>sum+item.available,0);
  const points=round(parts.reduce((sum,item)=>sum+(item.points??0),0));
  const formula=parts.filter(item=>item.points!==null).map(item=>formatScore(item.points)).join(' + ')+' = '+formatScore(points)+' 分';
  const daily=parts.slice(2);
  const dailyMax=daily.reduce((sum,item)=>sum+item.available,0);
  const dailyPoints=round(daily.reduce((sum,item)=>sum+(item.points??0),0));
  const trendPoints=parts[0].available?round(parts[0].points+parts[1].points):null;
  const hasEnergy=parts[2].points!==null;
  const enough=hasEnergy&&dailyMax>=23;
  const dailyPercent=enough?round(dailyPoints/dailyMax*100):null;
  const percent=enough?round(points/available*100):null;
  const normalization=enough?`${formatScore(points)} ÷ ${available} × 100 = ${formatScore(percent)} 分`:'';
  return {parts,available,points,percent,formula,normalization,dailyMax,dailyPoints,dailyPercent,trendPoints,hasEnergy,label:enough?`${formatScore(percent)}/100`:'暂无参考分'};
}

export function recentScoreReports(rows,day,member){
  const cutoff=Date.parse(day+'T00:00:00Z');
  return rows.filter(row=>row.member===member&&row.day<day&&Date.parse(row.day+'T00:00:00Z')>=cutoff-13*86400000&&row.report)
    .map(row=>({...row.report,day:row.day}));
}

export function previousScoreMonth(month){
  return new Date(Date.parse(month+'-01T00:00:00Z')-86400000).toISOString().slice(0,7);
}
