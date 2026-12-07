// Pure interval arithmetic. Missing meals or expenditure are never converted to zero.
export function energyBalance(meals={},rows=[],member,dirty=new Set(),estimate=null){
 let min=0,max=0,count=0,complete=true;
 for(const kind of ['breakfast','lunch','dinner','snack']){
  const source=meals[kind],present=source?.photos?.length||source?.notes||source?.photoCount>0||source?.hasNotes;
  if(kind==='snack'&&!present&&!dirty.has(kind))continue;
  if(source?.skipped&&!dirty.has(kind))continue;
  const r=rows.find(x=>x.member===member&&x.kind===kind&&x.status==='ready')?.result;
  if(dirty.has(kind)||!present||!validRange(r?.minKcal,r?.maxKcal)){complete=false;continue;}
  min+=r.minKcal;max+=r.maxKcal;count++;
 }
 const measured=validRange(estimate?.naturalMin,estimate?.naturalMax)?[estimate.naturalMin,estimate.naturalMax]:null;
 const basal=estimate?.basalKcal,weight=estimate?.weightKg;
 const resting=Number.isFinite(basal)&&basal>=300?basal:Number.isFinite(weight)&&weight>=20?24*weight:null;
 const fallback=!measured&&estimate?.mode!=='total'&&resting!=null;
 // Approximate adult resting energy from 1 kcal/kg/h when measured BMR is unavailable.
 const natural=measured??(fallback?[Math.floor(resting*1.15/10)*10,Math.ceil(resting*1.25/10)*10]:null);
 const recordedExercise=validRange(estimate?.exerciseMin,estimate?.exerciseMax)?[estimate.exerciseMin,estimate.exerciseMax]:null;
 const noExercise=!recordedExercise&&estimate?.activityRecorded===false&&estimate.mode!=='total';
 const exercise=recordedExercise??(noExercise?[0,0]:null);
 const total=estimate?.mode==='total'&&validRange(estimate.totalMin,estimate.totalMax)?[estimate.totalMin,estimate.totalMax]:estimate?.mode!=='total'&&natural&&exercise?[natural[0]+exercise[0],natural[1]+exercise[1]]:null;
 return {intake:[min,max],count,complete,natural,exercise,total,fallback,noExercise,balance:complete&&total?[total[0]-max,total[1]-min]:null};
}
export const validRange=(a,b)=>Number.isFinite(a)&&Number.isFinite(b)&&a>=0&&b>=a;
export const energyRange=r=>r?`${Math.round(r[0])}–${Math.round(r[1])} kcal`:'待补充';
