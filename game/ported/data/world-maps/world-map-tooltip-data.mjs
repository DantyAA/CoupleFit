import {shape} from '../machines/schema-helpers.mjs';
import {geometry} from '../buildings/schema-helpers.mjs';
export function normalizeWorldMapTooltipData(input={},options={}){const d=shape(input,{Id:null,Condition:null,KnownCondition:null,PixelArea:{x:0,y:0,width:0,height:0},Text:null,LeftNeighbor:null,RightNeighbor:null,UpNeighbor:null,DownNeighbor:null},{Id:'string',Condition:'string',KnownCondition:'string',Text:'string',LeftNeighbor:'string',RightNeighbor:'string',UpNeighbor:'string',DownNeighbor:'string'},options);d.PixelArea=geometry(d.PixelArea,'Rectangle','PixelArea');return d;}
