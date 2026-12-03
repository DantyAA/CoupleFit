import {shape,list} from '../machines/schema-helpers.mjs';
import {sourceInteger} from '../wild-trees/schema-utils.mjs';
import {geometry} from './schema-helpers.mjs';
import {normalizeGenericSpawnItemDataWithCondition} from '../wild-trees/generic-spawn-item-data.mjs';
export const BUILDINGITEMCONVERSION_DEFAULTS=Object.freeze({"Id":null,"RequiredTags":null,"RequiredCount":1,"MaxDailyConversions":1,"SourceChest":null,"DestinationChest":null,"ProducedItems":null});
export function normalizeBuildingItemConversion(v={}){const d=shape(v,BUILDINGITEMCONVERSION_DEFAULTS,{"Id":"string","RequiredTags":"strings","RequiredCount":"int","MaxDailyConversions":"int","SourceChest":"string","DestinationChest":"string"});d.ProducedItems=list(d.ProducedItems,normalizeGenericSpawnItemDataWithCondition,'ProducedItems');return d;}
