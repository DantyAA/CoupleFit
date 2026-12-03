import {normalizeGenericSpawnItemDataWithCondition} from '../wild-trees/generic-spawn-item-data.mjs';
import {shape} from '../machines/schema-helpers.mjs';
export const OBJECT_GEODE_DROP_DEFAULTS=Object.freeze({Chance:1,SetFlagOnPickup:null,Precedence:0});
export function normalizeObjectGeodeDropData(input={}){const d=normalizeGenericSpawnItemDataWithCondition({...OBJECT_GEODE_DROP_DEFAULTS,...input},{extraFields:Object.keys(OBJECT_GEODE_DROP_DEFAULTS)});return shape(d,d,{Chance:'float',SetFlagOnPickup:'string',Precedence:'int'});}
