import {shape} from '../machines/schema-helpers.mjs';
export const FISH_POND_REWARD_DEFAULTS=Object.freeze({RequiredPopulation:0,Chance:1,ItemId:null,MinQuantity:1,MaxQuantity:1});
export function normalizeFishPondReward(input={}){return shape(input,FISH_POND_REWARD_DEFAULTS,{RequiredPopulation:'int',Chance:'float',ItemId:'string',MinQuantity:'int',MaxQuantity:'int'});}
