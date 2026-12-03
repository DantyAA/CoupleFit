import {shape,list} from '../machines/schema-helpers.mjs';
import {sourceInteger} from '../wild-trees/schema-utils.mjs';
import {geometry} from './schema-helpers.mjs';
import {normalizeBuildingMaterial} from './building-material.mjs';
export const BUILDINGSKIN_DEFAULTS=Object.freeze({"Id":null,"Name":null,"Description":null,"Texture":null,"Condition":null,"BuildDays":null,"BuildCost":null,"BuildMaterials":null,"ShowAsSeparateConstructionEntry":false,"Metadata":{}});
export function normalizeBuildingSkin(v={}){const d=shape(v,BUILDINGSKIN_DEFAULTS,{"Id":"string","Name":"string","Description":"string","Texture":"string","Condition":"string","ShowAsSeparateConstructionEntry":"bool","Metadata":"map"});if(d.BuildDays!==null)sourceInteger(d.BuildDays,'BuildDays');if(d.BuildCost!==null)sourceInteger(d.BuildCost,'BuildCost');d.BuildMaterials=list(d.BuildMaterials,normalizeBuildingMaterial,'BuildMaterials');return d;}
