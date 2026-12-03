import {shape,list} from '../machines/schema-helpers.mjs';
import {sourceInteger} from '../wild-trees/schema-utils.mjs';
import {geometry} from './schema-helpers.mjs';
export const BUILDINGPLACEMENTTILE_DEFAULTS=Object.freeze({"TileArea":{"x":0,"y":0,"width":0,"height":0},"OnlyNeedsToBePassable":false});
export function normalizeBuildingPlacementTile(v={}){const d=shape(v,BUILDINGPLACEMENTTILE_DEFAULTS,{"OnlyNeedsToBePassable":"bool"});d.TileArea=geometry(d.TileArea,'Rectangle','TileArea');return d;}
