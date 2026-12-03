import {object,string,list} from './schema-utils.mjs';
export function normalizeAlternatePurchaseAnimals(input={}){const d=object(input,{Id:null,Condition:null,AnimalIds:null});string(d.Id,'Id');string(d.Condition,'Condition');d.AnimalIds=list(d.AnimalIds,x=>string(x,'AnimalIds'),'AnimalIds');return d;}
