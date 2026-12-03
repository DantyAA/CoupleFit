/** Source-shaped metadata. Engine Point becomes {x,y}; no asset is loaded. */
import {sourceObject,nullableString,sourceInteger,sourceFloat,nullableList,nullableStringMap,record,reject} from '../wild-trees/schema-utils.mjs';
import {normalizeGiantCropHarvestItemData} from './giant-crop-harvest-item-data.mjs';
export const GIANT_CROP_DATA_DEFAULTS=Object.freeze({FromItemId:null,HarvestItems:null,Texture:null,TexturePosition:Object.freeze({x:0,y:0}),TileSize:Object.freeze({x:3,y:3}),Health:3,Chance:.01,Condition:null,CustomFields:null});
function point(value,name){if(!record(value)||Object.keys(value).sort().join(',')!=='x,y')reject(name);sourceInteger(value.x,`${name}.x`);sourceInteger(value.y,`${name}.y`);return{x:value.x,y:value.y};}
export function normalizeGiantCropData(input={},options={}){
 const d=sourceObject(input,GIANT_CROP_DATA_DEFAULTS,options);
 for(const key of ['FromItemId','Texture','Condition'])nullableString(d[key],key);
 d.TexturePosition=point(d.TexturePosition,'TexturePosition');d.TileSize=point(d.TileSize,'TileSize');sourceInteger(d.Health,'Health');sourceFloat(d.Chance,'Chance');if(d.Chance<0||d.Chance>1)reject('Chance');
 d.HarvestItems=nullableList(d.HarvestItems,normalizeGiantCropHarvestItemData,'HarvestItems');d.CustomFields=nullableStringMap(d.CustomFields,'CustomFields');return d;
}
/** Retain established core's compact drop shape, freeze contract, playable
 * dimensions/health limits and strict string map rather than widen old saves. */
export function normalizeGiantCropDataForRuntime(input){
 if(!record(input))reject('object');const d=normalizeGiantCropData(input);
 if(d.FromItemId!==null&&!d.FromItemId||d.Texture!==null&&!d.Texture||d.Health<1||d.TexturePosition.x<0||d.TexturePosition.y<0||d.TileSize.x<1||d.TileSize.y<1||d.TileSize.x>256||d.TileSize.y>256)reject('runtime giant crop limits');
 if(d.CustomFields!==null&&Object.values(d.CustomFields).some(v=>typeof v!=='string'))reject('CustomFields');
 if(d.HarvestItems!==null){if(d.HarvestItems.length>256)reject('HarvestItems');d.HarvestItems=d.HarvestItems.map((drop,index)=>{for(const key of ['ScaledMinStackWhenShaving','ScaledMaxStackWhenShaving'])if(drop[key]!==null&&drop[key]<0)reject(key);if(drop.ScaledMinStackWhenShaving!==null&&drop.ScaledMaxStackWhenShaving!==null&&drop.ScaledMinStackWhenShaving>drop.ScaledMaxStackWhenShaving)reject('shaving stack range');const keys=new Set([...Object.keys(GIANT_CROP_HARVEST_DEFAULT_KEYS),...Object.keys(input.HarvestItems[index])]);return Object.freeze(Object.fromEntries(Object.entries(drop).filter(([key])=>keys.has(key))));});}
 return Object.freeze(d);
}
const GIANT_CROP_HARVEST_DEFAULT_KEYS=Object.freeze({Chance:true,Condition:true,ForShavingEnchantment:true,ScaledMinStackWhenShaving:true,ScaledMaxStackWhenShaving:true});
