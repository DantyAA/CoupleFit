/** MapRegion.cs pure cache snapshots; no original locations or map assets included. */
import {normalizeWorldMapRegionData} from '../data/world-maps/index.mjs';
import {createMapAreaTexture,isEmptyWorldMapRectangle} from './map-area-texture.mjs';
import {createMapArea,getMapAreaTextures,getMapAreaWorldPosition,checkWorldMapCondition,loadWorldMapSeasonTexture,worldMapTextureBounds,scaleWorldMapRectangle,requireWorldMapProvider} from './map-area.mjs';
const copy=v=>structuredClone(v),empty=()=>({x:0,y:0,width:0,height:0});
function fail(code){const e=new Error(code);e.code=code;throw e;}
export function createMapRegion(id,data,options={}){if(typeof id!=='string')fail('WORLD_MAP_REGION_ID_REQUIRED');return{id,data:normalizeWorldMapRegionData(data,options),cachedPixelBounds:null,cachedMapAreas:null,cachedBaseTexture:null};}
export function getMapRegionBaseTexture(state,p={}){
  const s=copy(state);
  if(s.cachedBaseTexture===null){
    if(!Array.isArray(s.data.BaseTexture))fail('WORLD_MAP_BASE_TEXTURE_LIST_REQUIRED');
    for(const entry of s.data.BaseTexture){
      if(!checkWorldMapCondition(entry.Condition,p))continue;
      const texture=loadWorldMapSeasonTexture(entry.Texture,p);
      const source=isEmptyWorldMapRectangle(entry.SourceRect)?worldMapTextureBounds(texture):entry.SourceRect;
      const area=isEmptyWorldMapRectangle(entry.MapPixelArea)?source:entry.MapPixelArea;
      s.cachedBaseTexture=createMapAreaTexture(texture,source,scaleWorldMapRectangle(area));break;
    }
    s.cachedBaseTexture??=createMapAreaTexture(null,empty(),empty());
  }
  return{state:s,value:s.cachedBaseTexture.texture===null?null:copy(s.cachedBaseTexture)};
}
export function getMapRegionAreas(state,p={}){const s=copy(state);if(s.cachedMapAreas===null){if(!Array.isArray(s.data.MapAreas))fail('WORLD_MAP_AREA_LIST_REQUIRED');s.cachedMapAreas=[];for(let index=0;index<s.data.MapAreas.length;index++){const area=s.data.MapAreas[index];if(checkWorldMapCondition(area.Condition,p))s.cachedMapAreas.push({...createMapArea(s,area),regionDataIndex:index});}}return{state:s,value:copy(s.cachedMapAreas)};}
export function getMapRegionPixelBounds(state,p={}){
  let s=copy(state);
  if(s.cachedPixelBounds===null){
    const base=getMapRegionBaseTexture(s,p);s=base.state;
    let width=base.value?.mapPixelArea.width??0,height=base.value?.mapPixelArea.height??0;
    s=getMapRegionAreas(s,p).state;
    for(let i=0;i<s.cachedMapAreas.length;i++){
      const overlay=getMapAreaTextures(s.cachedMapAreas[i],p);s.cachedMapAreas[i]=overlay.state;
      // Preserve the source shared Data mutation for custom farms in both projections.
      s.data.MapAreas[overlay.state.regionDataIndex]=copy(overlay.state.data);
      // Source takes size maxima only, not x+width/y+height union.
      for(const texture of overlay.value){width=Math.max(width,texture.mapPixelArea.width);height=Math.max(height,texture.mapPixelArea.height);}
    }
    const point=requireWorldMapProvider(p,'centerOnScreen')(width,height);
    if(!Number.isFinite(point?.x)||!Number.isFinite(point?.y))fail('WORLD_MAP_CENTER_POINT_REQUIRED');
    s.cachedPixelBounds={x:Math.trunc(point.x),y:Math.trunc(point.y),width:Math.trunc(width/4),height:Math.trunc(height/4)};
  }
  return{state:s,value:copy(s.cachedPixelBounds)};
}
export function getMapRegionLocationName(location,p={}){
  if(!location||typeof location.name!=='string')fail('WORLD_MAP_LOCATION_REQUIRED');
  const name=location.isTemporary&&location.map?.id!==null&&location.map?.id!==undefined&&location.map.id!==''?location.map.id:location.name;
  if(name==='Mine')return'Mines';
  const shaft=requireWorldMapProvider(p,'isMineShaft')(location);
  if(typeof shaft!=='boolean')fail('WORLD_MAP_LOCATION_TYPE_BOOLEAN_REQUIRED');
  if(shaft){if(!Number.isInteger(location.mineLevel))fail('WORLD_MAP_MINE_LEVEL_REQUIRED');return location.mineLevel<=120||location.mineLevel===77377?'Mines':'SkullCave';}
  const volcano=requireWorldMapProvider(p,'isGeneratedVolcanoLevel')(location.name);
  if(typeof volcano!=='boolean')fail('WORLD_MAP_LOCATION_TYPE_BOOLEAN_REQUIRED');
  return volcano?'VolcanoDungeon':name;
}
export function getMapRegionPositionData(state,location,tile,p={}){
  if(location===null||location===undefined)return{state:copy(state),value:null};
  const name=getMapRegionLocationName(location,p),context=requireWorldMapProvider(p,'getLocationContextId')(location);
  let s=getMapRegionAreas(state,p).state;
  for(let i=0;i<s.cachedMapAreas.length;i++){
    const found=getMapAreaWorldPosition(s.cachedMapAreas[i],name,context,tile,p);s.cachedMapAreas[i]=found.state;
    if(found.value!==null)return{state:s,value:found.value};
  }
  return{state:s,value:null};
}
