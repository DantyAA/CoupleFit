import {shape,list} from '../machines/schema-helpers.mjs';
import {record,reject,sourceInteger,nullableString} from '../wild-trees/schema-utils.mjs';
import {normalizeFishPondReward} from './fish-pond-reward.mjs';
export const FISH_POND_DATA_DEFAULTS=Object.freeze({Id:null,RequiredTags:null,Precedence:0,SpawnTime:-1,ProducedItems:null,PopulationGates:null,CustomFields:null});
export function normalizeFishPondData(input={}){
 const d=shape(input,FISH_POND_DATA_DEFAULTS,{Id:'string',RequiredTags:'strings',Precedence:'int',SpawnTime:'int',CustomFields:'map'});
 d.ProducedItems=list(d.ProducedItems,normalizeFishPondReward,'ProducedItems');
 if(d.PopulationGates!==null){if(!record(d.PopulationGates))reject('PopulationGates');const gates={};for(const [key,value] of Object.entries(d.PopulationGates)){if(!/^-?(0|[1-9]\d*)$/.test(key))reject('PopulationGates.key');sourceInteger(Number(key),'PopulationGates.key');gates[key]=list(value,v=>nullableString(v,'PopulationGates.item'),'PopulationGates.items');}d.PopulationGates=gates;}
 return d;
}
/** Source GetRawData: all tags match, smaller precedence wins, equal keeps first. */
export function selectFishPondData(entries,tags){if(!Array.isArray(entries)||!Array.isArray(tags)||tags.some(t=>typeof t!=='string'))reject('FishPond.selection');const available=new Set(tags);let selected=null;for(const raw of entries){const d=normalizeFishPondData(raw);if(!(d.RequiredTags??[]).every(t=>available.has(t)))continue;if(selected===null||d.Precedence<selected.Precedence)selected=d;}return selected;}
