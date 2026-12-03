import {shape,list} from '../machines/schema-helpers.mjs';
import {sourceInteger} from '../wild-trees/schema-utils.mjs';
import {geometry} from './schema-helpers.mjs';
export const INDOORITEMADD_DEFAULTS=Object.freeze({"Id":null,"ItemId":null,"Tile":{"x":0,"y":0},"Indestructible":false});
export function normalizeIndoorItemAdd(v={}){const d=shape(v,INDOORITEMADD_DEFAULTS,{"Id":"string","ItemId":"string","Indestructible":"bool"});d.Tile=geometry(d.Tile,'Point','Tile');return d;}
