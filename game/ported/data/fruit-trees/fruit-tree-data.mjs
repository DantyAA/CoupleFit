/** FruitTreeData.cs source-shaped defaults. Auto-property reference defaults
 * are null, distinct from the runtime adapter's convenient empty season list. */
import {sourceObject,nullableString,sourceInteger,nullableList,nullableStringMap,reject} from '../wild-trees/schema-utils.mjs';
import {normalizeFruitTreeFruitData} from './fruit-tree-fruit-data.mjs';
import {seasonName} from '../../farming/season.mjs';
import {normalizeCropData} from '../../farming/crop-data.mjs';
export const FRUIT_TREE_DATA_DEFAULTS=Object.freeze({PlantableLocationRules:null,DisplayName:null,Seasons:null,Fruit:null,Texture:null,TextureSpriteRow:0,CustomFields:null});
export function normalizeFruitTreeData(input={},options={}){
 const d=sourceObject(input,FRUIT_TREE_DATA_DEFAULTS,options);nullableString(d.DisplayName,'DisplayName');nullableString(d.Texture,'Texture');sourceInteger(d.TextureSpriteRow,'TextureSpriteRow');
 d.Seasons=nullableList(d.Seasons,seasonName,'Seasons');d.Fruit=nullableList(d.Fruit,normalizeFruitTreeFruitData,'Fruit');d.CustomFields=nullableStringMap(d.CustomFields,'CustomFields');
 if(d.PlantableLocationRules!==null)d.PlantableLocationRules=normalizeCropData({PlantableLocationRules:d.PlantableLocationRules}).PlantableLocationRules;
 return d;
}
/** Preserve the established terrain API's array defaults, strict row bound and
 * compact fruit record shape, while validating inherited spawn data in full.
 * Source-oriented callers should use normalizeFruitTreeData above. */
export function normalizeFruitTreeDataForRuntime(input){
 const d=normalizeFruitTreeData(input);if(d.TextureSpriteRow<0)reject('TextureSpriteRow');
 if(d.Fruit?.length>256)reject('Fruit');if(d.CustomFields!==null&&Object.values(d.CustomFields).some(x=>typeof x!=='string'))reject('CustomFields');
 if(d.Fruit!==null)d.Fruit=d.Fruit.map((drop,index)=>{const keys=new Set(['Chance','Condition','Season',...Object.keys(input.Fruit[index])]);return Object.fromEntries(Object.entries(drop).filter(([key])=>keys.has(key)));});
 d.Seasons??=[];return d;
}
