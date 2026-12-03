import {shape} from '../machines/schema-helpers.mjs';
import {geometry} from '../buildings/schema-helpers.mjs';
import {nullableList} from '../wild-trees/schema-utils.mjs';
import {normalizeWorldMapAreaPositionScrollTextZoneData} from './world-map-area-position-scroll-text-zone-data.mjs';
/** Id stores source backing IdImpl; use worldMapPositionId for the source computed getter. */
export function normalizeWorldMapAreaPositionData(input={},options={}){const d=shape(input,{ScrollTextZones:[],Id:null,Condition:null,LocationContext:null,LocationName:null,LocationNames:[],TileArea:{x:0,y:0,width:0,height:0},ExtendedTileArea:null,MapPixelArea:{x:0,y:0,width:0,height:0},ScrollText:null},{Id:'string',Condition:'string',LocationContext:'string',LocationName:'string',LocationNames:'strings',ScrollText:'string'},options);d.ScrollTextZones=nullableList(d.ScrollTextZones,v=>normalizeWorldMapAreaPositionScrollTextZoneData(v),'ScrollTextZones');d.TileArea=geometry(d.TileArea,'Rectangle','TileArea');d.MapPixelArea=geometry(d.MapPixelArea,'Rectangle','MapPixelArea');if(d.ExtendedTileArea!==null)d.ExtendedTileArea=geometry(d.ExtendedTileArea,'Rectangle','ExtendedTileArea');return d;}
export const worldMapPositionId=data=>data.Id??data.LocationName??data.LocationNames?.[0]??data.LocationContext;
export function setWorldMapPositionId(data,value){return normalizeWorldMapAreaPositionData({...data,Id:value});}
