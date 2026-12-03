import {shape} from '../machines/schema-helpers.mjs';
export function normalizeRenovationValue(input={}){return shape(input,{Type:null,Key:null,Value:null},{Type:'string',Key:'string',Value:'string'});}
