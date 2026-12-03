import {object,string,list} from './schema-utils.mjs';
export function normalizeStatIncrement(input={}){const d=object(input,{Id:null,RequiredItemId:null,RequiredTags:null,StatName:null});for(const k of ['Id','RequiredItemId','StatName'])string(d[k],k);d.RequiredTags=list(d.RequiredTags,x=>string(x,'RequiredTags'),'RequiredTags');return d;}
export const statIncrementId=data=>data.StatName??data.Id;
