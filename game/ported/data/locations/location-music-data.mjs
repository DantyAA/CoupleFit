import {shape} from '../machines/schema-helpers.mjs';
export function normalizeLocationMusicData(input={}){return shape(input,{Id:null,Track:null,Condition:null},{Id:'string',Track:'string',Condition:'string'});}
export const locationMusicId=d=>d.Id??d.Track;
