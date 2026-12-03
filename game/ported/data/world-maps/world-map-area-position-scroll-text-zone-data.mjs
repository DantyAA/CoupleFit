import {shape} from '../machines/schema-helpers.mjs';
import {geometry} from '../buildings/schema-helpers.mjs';
export function normalizeWorldMapAreaPositionScrollTextZoneData(input={},options={}){const d=shape(input,{Id:null,TileArea:{x:0,y:0,width:0,height:0},ScrollText:null},{Id:'string',ScrollText:'string'},options);d.TileArea=geometry(d.TileArea,'Rectangle','TileArea');return d;}
