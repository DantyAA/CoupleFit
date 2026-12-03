import {shape,list} from '../machines/schema-helpers.mjs';
import {sourceInteger} from '../wild-trees/schema-utils.mjs';
import {geometry} from './schema-helpers.mjs';
export const INDOORITEMMOVE_DEFAULTS=Object.freeze({"Id":null,"Source":{"x":0,"y":0},"Destination":{"x":0,"y":0},"Size":{"x":1,"y":1},"UnlessItemId":null});
export function normalizeIndoorItemMove(v={}){const d=shape(v,INDOORITEMMOVE_DEFAULTS,{"Id":"string","UnlessItemId":"string"});d.Source=geometry(d.Source,'Point','Source');d.Destination=geometry(d.Destination,'Point','Destination');d.Size=geometry(d.Size,'Point','Size');return d;}
