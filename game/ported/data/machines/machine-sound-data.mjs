import {shape} from './schema-helpers.mjs';
export function normalizeMachineSoundData(v={}){return shape(v,{Id:null,Delay:0},{Id:'string',Delay:'int'});}
