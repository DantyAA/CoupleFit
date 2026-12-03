import {shape} from '../machines/schema-helpers.mjs';
import {geometry} from '../buildings/schema-helpers.mjs';
export function normalizeWorldMapTextureData(input={},options={}){const d=shape(input,{Id:null,Condition:null,Texture:null,SourceRect:{x:0,y:0,width:0,height:0},MapPixelArea:{x:0,y:0,width:0,height:0}},{Id:'string',Condition:'string',Texture:'string'},options);d.SourceRect=geometry(d.SourceRect,'Rectangle','SourceRect');d.MapPixelArea=geometry(d.MapPixelArea,'Rectangle','MapPixelArea');return d;}
