/** WildTreeData source schema. Null lists remain null unless the existing Tree
 * runtime explicitly requests its historical empty-list view. No texture loads. */
import {sourceObject,sourceBoolean,sourceFloat,nullableString,nullableList,nullableStringMap,reject} from './schema-utils.mjs';
import {normalizeWildTreeTextureData} from './wild-tree-texture-data.mjs';
import {normalizeWildTreeSeedDropItemData} from './wild-tree-seed-drop-item-data.mjs';
import {normalizeWildTreeChopItemData} from './wild-tree-chop-item-data.mjs';
import {normalizeWildTreeTapItemData} from './wild-tree-tap-item-data.mjs';
import {normalizeWildTreeItemData} from './wild-tree-item-data.mjs';
import {normalizeCropData,PlantableRuleContext,PlantableResult} from '../../farming/crop-data.mjs';
import {enumValue} from './schema-utils.mjs';
export const WILD_TREE_DEFAULTS=Object.freeze({Textures:null,SeedItemId:null,SeedPlantable:true,GrowthChance:.2,FertilizedGrowthChance:1,SeedSpreadChance:.15,SeedOnShakeChance:.05,SeedOnChopChance:.75,DropWoodOnChop:true,DropHardwoodOnLumberChop:true,IsLeafy:true,IsLeafyInWinter:false,IsLeafyInFall:true,PlantableLocationRules:null,GrowsInWinter:false,IsStumpDuringWinter:false,AllowWoodpeckers:true,UseAlternateSpriteWhenNotShaken:false,UseAlternateSpriteWhenSeedReady:false,DebrisColor:null,SeedDropItems:null,ChopItems:null,TapItems:null,ShakeItems:null,CustomFields:null,GrowsMoss:false});
const lists={Textures:normalizeWildTreeTextureData,SeedDropItems:normalizeWildTreeSeedDropItemData,ChopItems:normalizeWildTreeChopItemData,TapItems:normalizeWildTreeTapItemData,ShakeItems:normalizeWildTreeItemData};
export function normalizeWildTreeData(input={}, {runtimeLists=false,preserveUnknown=false}={}){
 const d=sourceObject(input,WILD_TREE_DEFAULTS,{preserveUnknown});
 for(const [key,defaultValue]of Object.entries(WILD_TREE_DEFAULTS))if(typeof defaultValue==='boolean')sourceBoolean(d[key],key);
 for(const key of ['GrowthChance','FertilizedGrowthChance','SeedSpreadChance','SeedOnShakeChance','SeedOnChopChance']){sourceFloat(d[key],key);if(d[key]<0||d[key]>1)reject(key);}
 for(const key of ['SeedItemId','DebrisColor'])nullableString(d[key],key);
 for(const [key,normalize]of Object.entries(lists)){d[key]=nullableList(d[key],normalize,key);if(runtimeLists&&d[key]===null)d[key]=[];}
 d.CustomFields=nullableStringMap(d.CustomFields,'CustomFields');
 if(d.PlantableLocationRules!==null){
  // Reuse the existing PlantableRule implementation rather than a parallel evaluator.
  const rules=nullableList(d.PlantableLocationRules,r=>({...r,PlantedIn:enumValue(r.PlantedIn??3,PlantableRuleContext,'PlantedIn'),Result:enumValue(r.Result??0,PlantableResult,'Result')}),'PlantableLocationRules');
  d.PlantableLocationRules=normalizeCropData({PlantableLocationRules:rules}).PlantableLocationRules;
 }
 return d;
}
/** Source method checks only presence/count, not season or condition. */
export function canWildTreeBeTapped(data){return data.TapItems!==null&&data.TapItems!==undefined&&data.TapItems.length>0;}
