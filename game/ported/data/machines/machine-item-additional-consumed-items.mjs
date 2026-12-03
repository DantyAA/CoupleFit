import {shape} from './schema-helpers.mjs';
export function normalizeMachineItemAdditionalConsumedItems(v={}){return shape(v,{ItemId:null,RequiredCount:1,InvalidCountMessage:null},{ItemId:'string',RequiredCount:'int',InvalidCountMessage:'string'});}
