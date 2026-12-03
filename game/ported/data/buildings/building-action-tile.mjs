import {shape,list} from '../machines/schema-helpers.mjs';
import {sourceInteger} from '../wild-trees/schema-utils.mjs';
import {geometry} from './schema-helpers.mjs';
export const BUILDINGACTIONTILE_DEFAULTS=Object.freeze({"Id":null,"Tile":{"x":0,"y":0},"Action":null});
export function normalizeBuildingActionTile(v={}){const d=shape(v,BUILDINGACTIONTILE_DEFAULTS,{"Id":"string","Action":"string"});d.Tile=geometry(d.Tile,'Point','Tile');return d;}
