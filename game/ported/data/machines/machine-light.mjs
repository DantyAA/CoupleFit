import {shape} from './schema-helpers.mjs';
export function normalizeMachineLight(v={}){return shape(v,{Radius:1,Color:null},{Radius:'float',Color:'string'});}
