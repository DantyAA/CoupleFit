import {shape,list} from '../machines/schema-helpers.mjs';
import {sourceInteger} from '../wild-trees/schema-utils.mjs';
import {geometry} from './schema-helpers.mjs';
export const BUILDINGMATERIAL_DEFAULTS=Object.freeze({"ItemId":null,"Amount":0});
export function normalizeBuildingMaterial(v={}){const d=shape(v,BUILDINGMATERIAL_DEFAULTS,{"ItemId":"string","Amount":"int"});return d;}
export const buildingMaterialId=data=>data.ItemId;
