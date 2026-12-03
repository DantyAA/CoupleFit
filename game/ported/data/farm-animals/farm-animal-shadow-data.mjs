import {object,boolean,number,vector} from './schema-utils.mjs';
export function normalizeFarmAnimalShadowData(input={}){const d=object(input,{Visible:true,Offset:null,Scale:null});boolean(d.Visible,'Visible');if(d.Offset!==null)d.Offset=vector(d.Offset,'Offset',{integral:true});if(d.Scale!==null)number(d.Scale,'Scale');return d;}
