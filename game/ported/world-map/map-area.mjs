/** MapArea.cs pure cache snapshots. Texture handles must be structured-cloneable. */
import {normalizeWorldMapAreaData} from '../data/world-maps/index.mjs';
import {createMapAreaTexture,isEmptyWorldMapRectangle} from './map-area-texture.mjs';
import {createMapAreaPosition,mapAreaPositionMatches} from './map-area-position.mjs';
import {createMapAreaTooltip} from './map-area-tooltip.mjs';
const copy=v=>structuredClone(v);
function fail(code){const e=new Error(code);e.code=code;throw e;}
export function requireWorldMapProvider(p,key){if(typeof p[key]!=='function')fail('WORLD_MAP_PROVIDER_REQUIRED:'+key);return p[key];}
export function checkWorldMapCondition(condition,p){const value=requireWorldMapProvider(p,'checkConditions')(condition);if(typeof value!=='boolean')fail('WORLD_MAP_CONDITION_BOOLEAN_REQUIRED');return value;}
export function worldMapTextureBounds(texture){if(!texture||!Number.isInteger(texture.width)||!Number.isInteger(texture.height)||texture.width<0||texture.height<0)fail('WORLD_MAP_TEXTURE_DIMENSIONS_REQUIRED');return{x:0,y:0,width:texture.width,height:texture.height};}
export const scaleWorldMapRectangle=rect=>Object.fromEntries(Object.entries(rect).map(([k,v])=>[k,(v*4)|0]));
/** Both source private GetTexture methods share this exact seasonal lookup. */
export function loadWorldMapSeasonTexture(assetName,p={}){
  if(typeof assetName!=='string')fail('WORLD_MAP_TEXTURE_NAME_REQUIRED');
  if(!Number.isInteger(p.season))fail('WORLD_MAP_SEASON_REQUIRED');
  let name=assetName;
  if(p.season!==0){
    if(typeof p.currentSeason!=='string')fail('WORLD_MAP_SEASON_NAME_REQUIRED');
    const seasonal=assetName+'_'+p.currentSeason.toLowerCase();
    const exists=requireWorldMapProvider(p,'assetExists')(seasonal);
    if(typeof exists!=='boolean')fail('WORLD_MAP_ASSET_EXISTS_BOOLEAN_REQUIRED');
    if(exists)name=seasonal;
  }
  const texture=requireWorldMapProvider(p,'loadTexture')(name);
  worldMapTextureBounds(texture);
  return texture;
}
export function createMapArea(region,data){if(typeof region?.id!=='string')fail('WORLD_MAP_REGION_ID_REQUIRED');const d=normalizeWorldMapAreaData(data);return{id:d.Id,regionId:region.id,data:d,cachedTextures:null,cachedTooltips:null,cachedWorldPositions:null,cachedScrollText:null};}
export function getMapAreaTextures(state,p={}){
  const s=copy(state);
  if(s.cachedTextures===null){
    if(!Array.isArray(s.data.Textures))fail('WORLD_MAP_TEXTURE_LIST_REQUIRED');
    s.cachedTextures=[];
    for(const entry of s.data.Textures){
      if(!checkWorldMapCondition(entry.Condition,p))continue;
      let texture;
      if(entry.Condition==='IS_CUSTOM_FARM_TYPE'){
        const name=requireWorldMapProvider(p,'getCustomFarmWorldMapTexture')();
        if(name===null)continue;
        texture=loadWorldMapSeasonTexture(name,p);
        if(texture.width<=200)entry.SourceRect=worldMapTextureBounds(texture);
      }else texture=loadWorldMapSeasonTexture(entry.Texture,p);
      const source=isEmptyWorldMapRectangle(entry.SourceRect)?worldMapTextureBounds(texture):entry.SourceRect;
      const area=isEmptyWorldMapRectangle(entry.MapPixelArea)?s.data.PixelArea:entry.MapPixelArea;
      s.cachedTextures.push(createMapAreaTexture(texture,source,scaleWorldMapRectangle(area)));
    }
  }
  return{state:s,value:copy(s.cachedTextures)};
}
export function getMapAreaTooltips(state,p={}){
  const s=copy(state);
  if(s.cachedTooltips===null){
    s.cachedTooltips=[];
    for(const entry of s.data.Tooltips??[]){
      if(!checkWorldMapCondition(entry.Condition,p))continue;
      const text=checkWorldMapCondition(entry.KnownCondition,p)?requireWorldMapProvider(p,'parseTokenText')(requireWorldMapProvider(p,'trimLines')(entry.Text)):'???';
      if(text===null||text===undefined||text.trim()==='')continue;
      const tooltip=(p.createTooltip??createMapAreaTooltip)(copy(s),copy(entry),text);
      if(tooltip===null||tooltip===undefined)fail('WORLD_MAP_TOOLTIP_REQUIRED');
      s.cachedTooltips.push(tooltip);
    }
  }
  return{state:s,value:copy(s.cachedTooltips)};
}
export function getMapAreaWorldPositions(state,p={}){
  const s=copy(state);
  if(s.cachedWorldPositions===null){
    if(!Array.isArray(s.data.WorldPositions))fail('WORLD_MAP_POSITION_LIST_REQUIRED');
    s.cachedWorldPositions=s.data.WorldPositions.filter(e=>checkWorldMapCondition(e.Condition,p)).map(e=>createMapAreaPosition(s,e));
  }
  return{state:s,value:copy(s.cachedWorldPositions)};
}
export function getMapAreaWorldPosition(state,locationName,contextName,tile,p={}){const r=getMapAreaWorldPositions(state,p);return{state:r.state,value:r.value.find(pos=>mapAreaPositionMatches(pos,locationName,contextName,tile))??null};}
export function getMapAreaScrollText(state,p={}){const s=copy(state);if(s.cachedScrollText===null)s.cachedScrollText=requireWorldMapProvider(p,'parseTokenText')(requireWorldMapProvider(p,'trimLines')(s.data.ScrollText));return{state:s,value:s.cachedScrollText};}
