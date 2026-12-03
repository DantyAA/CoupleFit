import {CROPS} from '../../overworld-systems.mjs';
import {normalizeCropData} from './crop-data.mjs';
/** Existing CoupleFit catalog stays authoritative during the first migration.
 * Texture names are our registered art keys, never original Content paths. */
const definitions=Object.fromEntries(Object.entries(CROPS).map(([id,crop])=>[id,normalizeCropData({
 Seasons:[0,1,2,3],DaysInPhase:Array(crop.waters).fill(1),RegrowDays:crop.regrowDays??-1,
 HarvestItemId:crop.produce,HarvestMinStack:crop.yield,HarvestMaxStack:crop.yield,Texture:id
})]));
export function currentCropData(id){if(typeof id!=='string'||!Object.hasOwn(definitions,id))throw new TypeError('Unknown crop');return definitions[id];}
/** Keep CoupleFit's current seasonal bonus and seed-return policy explicit.
 * The original engine's crop-specific loot/XP and quality inventory are pending. */
export function currentCropSeasonBonus(id,season){
 if(!['spring','summer','autumn','winter'].includes(season))throw new TypeError('Unknown season');
 currentCropData(id);return CROPS[id].bonusSeasons.includes(season)?1:0;
}
