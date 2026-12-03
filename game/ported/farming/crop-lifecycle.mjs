/** Crop.cs phase state adapted without engine globals or rendering side effects.
 * PhaseDays has the source's terminal 99999-day phase. World effects from
 * newDay (giants, forage objects, dialogue) remain separate pending adapters.
 */
import {normalizeCropData} from './crop-data.mjs';
import {cropGrowthStage} from './crop-growth.mjs';
const keys=['phase','dayOfPhase','fullyGrown','dead'];
const exact=s=>s&&typeof s==='object'&&!Array.isArray(s)&&Object.keys(s).length===keys.length&&keys.every(k=>Object.hasOwn(s,k));
export function cropPhaseDays(data){return [...normalizeCropData(data).DaysInPhase,99999];}
export function validateCropLifecycle(state,data){
 const crop=normalizeCropData(data),phases=[...crop.DaysInPhase,99999];
 if(!exact(state)||!Number.isSafeInteger(state.phase)||state.phase<0||state.phase>=phases.length||!Number.isSafeInteger(state.dayOfPhase)||typeof state.fullyGrown!=='boolean'||typeof state.dead!=='boolean'||(state.fullyGrown?(state.phase!==phases.length-1||state.dayOfPhase>crop.RegrowDays||crop.RegrowDays<=0):(state.dayOfPhase<0||state.dayOfPhase>phases[state.phase])))throw new TypeError('Invalid crop lifecycle');
 return state;
}
export function createCropLifecycle(data,{completedDays=0}={}){
 const crop=normalizeCropData(data),total=crop.DaysInPhase.reduce((n,d)=>n+d,0);
 if(!Number.isSafeInteger(completedDays)||completedDays<0||completedDays>total)throw new TypeError('Invalid legacy crop progress');
 // Preserve the actual constructor state for newly planted zero-length phases.
 const stage=completedDays===0?{phase:0,dayOfPhase:0}:cropGrowthStage(crop.DaysInPhase,completedDays);
 return {phase:stage.phase,dayOfPhase:stage.dayOfPhase,fullyGrown:false,dead:false};
}
export function cropLifecycleReady(state,data){const crop=normalizeCropData(data);validateCropLifecycle(state,crop);return !state.dead&&state.phase===crop.DaysInPhase.length&&(!state.fullyGrown||state.dayOfPhase<=0);}
export function cropLifecycleProgress(state,data){
 const crop=normalizeCropData(data);validateCropLifecycle(state,crop);const total=crop.DaysInPhase.reduce((n,d)=>n+d,0);
 return state.fullyGrown?Math.max(0,total-Math.max(0,state.dayOfPhase)):Math.min(total,crop.DaysInPhase.slice(0,state.phase).reduce((n,d)=>n+d,0)+state.dayOfPhase);
}
export function cropIsInSeason(data,{season,ignoreSeasons=false}={}){
 const crop=normalizeCropData(data);
 if(!['spring','summer','autumn','winter'].includes(season)||typeof ignoreSeasons!=='boolean')throw new TypeError('Invalid crop season context');
 return ignoreSeasons||crop.Seasons.includes(season);
}
export function advanceCropLifecycle(state,data,{watered=false,outdoors=true,inSeason=true}={}){
 const crop=normalizeCropData(data);validateCropLifecycle(state,crop);
 if([watered,outdoors,inSeason].some(v=>typeof v!=='boolean'))throw new TypeError('Invalid crop day context');
 const next={...state};
 if(outdoors&&(next.dead||!inSeason)){next.dead=true;return next;}
 if(!watered&&crop.NeedsWatering)return next;
 const phases=cropPhaseDays(crop);
 if(next.fullyGrown){if(next.dayOfPhase===Number.MIN_SAFE_INTEGER)throw new RangeError('Crop regrowth counter limit');next.dayOfPhase--;}
 else next.dayOfPhase=Math.min(next.dayOfPhase+1,phases[next.phase]);
 if(next.dayOfPhase>=phases[next.phase]&&next.phase<phases.length-1){next.phase++;next.dayOfPhase=0;}
 while(next.phase<phases.length-1&&phases[next.phase]<=0)next.phase++;
 return next;
}
export function growCropCompletely(state,data){
 const crop=normalizeCropData(data);validateCropLifecycle(state,crop);
 return {...state,phase:crop.DaysInPhase.length,dayOfPhase:0,fullyGrown:crop.RegrowDays>0};
}
export function regrowCropAfterHarvest(state,data){
 const crop=normalizeCropData(data);validateCropLifecycle(state,crop);
 if(!cropLifecycleReady(state,crop))throw new TypeError('Crop is not harvestable');
 return crop.RegrowDays>0?{...state,fullyGrown:true,dayOfPhase:crop.RegrowDays}:null;
}
