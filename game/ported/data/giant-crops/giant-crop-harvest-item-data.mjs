/** GiantCropHarvestItemData.cs fields with the existing shared spawn base. */
import {normalizeGenericSpawnItemDataWithCondition} from '../wild-trees/generic-spawn-item-data.mjs';
import {sourceFloat,sourceInteger,sourceBoolean,reject} from '../wild-trees/schema-utils.mjs';
export const GIANT_CROP_HARVEST_DEFAULTS=Object.freeze({Chance:1,ForShavingEnchantment:null,ScaledMinStackWhenShaving:2,ScaledMaxStackWhenShaving:2});
export function normalizeGiantCropHarvestItemData(input={},options={}){
 const d=normalizeGenericSpawnItemDataWithCondition({...GIANT_CROP_HARVEST_DEFAULTS,...input},{...options,extraFields:[...(options.extraFields??[]),...Object.keys(GIANT_CROP_HARVEST_DEFAULTS)]});
 sourceFloat(d.Chance,'Chance');if(d.Chance<0||d.Chance>1)reject('Chance');
 if(d.ForShavingEnchantment!==null)sourceBoolean(d.ForShavingEnchantment,'ForShavingEnchantment');
 for(const key of ['ScaledMinStackWhenShaving','ScaledMaxStackWhenShaving'])if(d[key]!==null)sourceInteger(d[key],key);
 return d;
}
