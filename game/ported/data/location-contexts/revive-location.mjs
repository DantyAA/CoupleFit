import {shape} from '../machines/schema-helpers.mjs';
import {geometry} from '../buildings/schema-helpers.mjs';
export function normalizeReviveLocation(input={}){const d=shape(input,{Id:null,Condition:null,Location:null,Position:{x:0,y:0}},{Id:'string',Condition:'string',Location:'string'});d.Position=geometry(d.Position,'Point','Position');return d;}
