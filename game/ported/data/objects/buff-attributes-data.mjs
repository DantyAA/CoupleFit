/** External GameData.Buffs dependency; all ten source float fields default 0. */
import {shape} from '../machines/schema-helpers.mjs';
export const BUFF_ATTRIBUTES_DEFAULTS=Object.freeze({FarmingLevel:0,FishingLevel:0,MiningLevel:0,LuckLevel:0,ForagingLevel:0,MaxStamina:0,MagneticRadius:0,Speed:0,Defense:0,Attack:0});
export function normalizeBuffAttributesData(input={}){return shape(input,BUFF_ATTRIBUTES_DEFAULTS,Object.fromEntries(Object.keys(BUFF_ATTRIBUTES_DEFAULTS).map(k=>[k,'float'])));}
