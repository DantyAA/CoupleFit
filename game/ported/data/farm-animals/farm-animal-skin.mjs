import {object,string,number} from './schema-utils.mjs';
export function normalizeFarmAnimalSkin(input={}){const d=object(input,{Id:null,Weight:1,Texture:null,HarvestedTexture:null,BabyTexture:null});for(const k of ['Id','Texture','HarvestedTexture','BabyTexture'])string(d[k],k);number(d.Weight,'Weight');return d;}
