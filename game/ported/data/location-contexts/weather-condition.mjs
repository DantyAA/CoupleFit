import {shape} from '../machines/schema-helpers.mjs';
export function normalizeWeatherCondition(input={}){return shape(input,{Id:null,Condition:null,Weather:null},{Id:'string',Condition:'string',Weather:'string'});}
