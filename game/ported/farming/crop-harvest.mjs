/** Crop.harvest numeric rules separated from engine effects and storage.
 * The host owns seeded randomness, inventory capacity, animation, and the single
 * authoritative commit. Quality applies to the first item; source extra drops
 * are separate base-quality items. Do not flatten this into a quality inventory. */
import {normalizeCropData,HarvestMethod} from './crop-data.mjs';
const integer=n=>Number.isSafeInteger(n)&&n>=0;
const invalid=()=>{throw new TypeError('Invalid crop harvest context')};
function random(rng){const value=rng();if(!Number.isFinite(value)||value<0||value>=1)invalid();return value;}
function level(value){if(!integer(value))invalid();return value;}
export function cropHarvestQuality(data,{farmingLevel=0,fertilizerLevel=0,rng}={}){
 const crop=normalizeCropData(data);level(farmingLevel);level(fertilizerLevel);if(typeof rng!=='function')invalid();
 const gold=.2*(farmingLevel/10)+.2*fertilizerLevel*((farmingLevel+2)/12)+.01,silver=Math.min(.75,gold*2);
 if(!Number.isFinite(gold))invalid();
 let quality=0;
 if(fertilizerLevel>=3&&random(rng)<gold/2)quality=4;
 else if(random(rng)<gold)quality=2;
 else if(random(rng)<silver||fertilizerLevel>=3)quality=1;
 return Math.max(crop.HarvestMinQuality,Math.min(crop.HarvestMaxQuality??quality,quality));
}
export function cropHarvestQuantity(data,{farmingLevel=0,rng}={}){
 const crop=normalizeCropData(data);level(farmingLevel);
 const extra=Math.floor(farmingLevel*crop.HarvestMaxIncreasePerFarmingLevel),max=Math.max(crop.HarvestMinStack,crop.HarvestMaxStack)+extra;
 if(!integer(max)||!integer(max-crop.HarvestMinStack+1))invalid();
 let count=crop.HarvestMinStack;
 if(max!==count){if(typeof rng!=='function')invalid();count+=Math.floor(random(rng)*(max-count+1));}
 if(crop.ExtraHarvestChance>0){
  if(typeof rng!=='function')invalid();let draws=0;
  // Reject a broken/infinite random stream instead of hanging the UI or
  // committing a truncated yield. At p<=.9 this guard is astronomically remote.
  while(random(rng)<Math.min(.9,crop.ExtraHarvestChance)){
   if(++draws>4096||!integer(count+1))throw new RangeError('Harvest random stream did not terminate safely');count++;
  }
 }
 return count;
}
export function cropRegrowth(data,requiredDays,{rainToday=false}={}){
 const crop=normalizeCropData(data);if(!integer(requiredDays)||requiredDays<1||typeof rainToday!=='boolean')invalid();
 if(crop.RegrowDays<=0)return {retain:false,completedDays:null,wateredToday:false};
 // The existing compact save encodes remaining days as completed progress.
 // Longer regrowth requires a new versioned representation, never truncate it.
 if(crop.RegrowDays>requiredDays)throw new RangeError('Regrowth needs a versioned remaining-days save');
 return {retain:true,completedDays:requiredDays-crop.RegrowDays,wateredToday:rainToday};
}
export function cropHarvestMethodAllowed(data,{usingScythe=false,forcedScythe=false}={}){
 const crop=normalizeCropData(data);if(typeof usingScythe!=='boolean'||typeof forcedScythe!=='boolean')invalid();
 return forcedScythe||crop.HarvestMethod===HarvestMethod.Scythe?usingScythe||forcedScythe:!usingScythe;
}
