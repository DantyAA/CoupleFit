/** Phase progression independent of rendering, storage, rewards and real health. */
export function cropGrowthStage(daysInPhase,completedDays){
 if(!Array.isArray(daysInPhase)||!daysInPhase.every(n=>Number.isSafeInteger(n)&&n>=0)||!Number.isSafeInteger(completedDays)||completedDays<0)throw new TypeError('Invalid crop growth');
 const total=daysInPhase.reduce((sum,n)=>sum+n,0);if(!Number.isSafeInteger(total))throw new TypeError('Invalid crop growth');
 let remaining=completedDays;
 for(let phase=0;phase<daysInPhase.length;phase++){
  const days=daysInPhase[phase];if(remaining<days)return {phase,dayOfPhase:remaining,ready:false,totalDays:total};remaining-=days;
 }
 return {phase:daysInPhase.length,dayOfPhase:0,ready:true,totalDays:total};
}
export function advanceCropProgress({completedDays,wateredToday},{requiredDays,needsWatering=true,rainTomorrow=false}){
 if(!Number.isSafeInteger(completedDays)||completedDays<0||!Number.isSafeInteger(requiredDays)||requiredDays<1||completedDays>requiredDays||typeof wateredToday!=='boolean'||typeof needsWatering!=='boolean'||typeof rainTomorrow!=='boolean')throw new TypeError('Invalid crop day transition');
 const next=completedDays+(completedDays<requiredDays&&(wateredToday||!needsWatering)?1:0);
 return {completedDays:next,wateredToday:rainTomorrow&&next<requiredDays};
}
