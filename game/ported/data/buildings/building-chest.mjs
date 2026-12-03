import {shape,list} from '../machines/schema-helpers.mjs';
import {sourceInteger} from '../wild-trees/schema-utils.mjs';
import {geometry} from './schema-helpers.mjs';
import {normalizeBuildingChestType} from './building-chest-type.mjs';
export const BUILDINGCHEST_DEFAULTS=Object.freeze({"Id":null,"Type":0,"Sound":null,"InvalidItemMessage":null,"InvalidItemMessageCondition":null,"InvalidCountMessage":null,"ChestFullMessage":null,"DisplayTile":{"x":-1,"y":-1},"DisplayHeight":0});
export function normalizeBuildingChest(v={}){const d=shape(v,BUILDINGCHEST_DEFAULTS,{"Id":"string","Sound":"string","InvalidItemMessage":"string","InvalidItemMessageCondition":"string","InvalidCountMessage":"string","ChestFullMessage":"string","DisplayHeight":"float"});d.Type=normalizeBuildingChestType(d.Type);d.DisplayTile=geometry(d.DisplayTile,'Vector2','DisplayTile');return d;}
