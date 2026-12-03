import {shape,list} from '../machines/schema-helpers.mjs';
import {sourceInteger} from '../wild-trees/schema-utils.mjs';
import {geometry} from './schema-helpers.mjs';
export const BUILDINGTILEPROPERTY_DEFAULTS=Object.freeze({"Id":null,"Name":null,"Value":null,"Layer":null,"TileArea":{"x":0,"y":0,"width":0,"height":0}});
export function normalizeBuildingTileProperty(v={}){const d=shape(v,BUILDINGTILEPROPERTY_DEFAULTS,{"Id":"string","Name":"string","Value":"string","Layer":"string"});d.TileArea=geometry(d.TileArea,'Rectangle','TileArea');return d;}
