import {shape} from '../machines/schema-helpers.mjs';
import {geometry} from '../buildings/schema-helpers.mjs';
import {nullableList} from '../wild-trees/schema-utils.mjs';
import {normalizeWorldMapTextureData} from './world-map-texture-data.mjs';
import {normalizeWorldMapTooltipData} from './world-map-tooltip-data.mjs';
import {normalizeWorldMapAreaPositionData} from './world-map-area-position-data.mjs';
export function normalizeWorldMapAreaData(input={},options={}){const d=shape(input,{Id:null,Condition:null,PixelArea:{x:0,y:0,width:0,height:0},ScrollText:null,Textures:[],Tooltips:[],WorldPositions:[],CustomFields:null},{Id:'string',Condition:'string',ScrollText:'string',CustomFields:'map'},options);d.PixelArea=geometry(d.PixelArea,'Rectangle','PixelArea');d.Textures=nullableList(d.Textures,v=>normalizeWorldMapTextureData(v),'Textures');d.Tooltips=nullableList(d.Tooltips,v=>normalizeWorldMapTooltipData(v),'Tooltips');d.WorldPositions=nullableList(d.WorldPositions,v=>normalizeWorldMapAreaPositionData(v),'WorldPositions');return d;}
