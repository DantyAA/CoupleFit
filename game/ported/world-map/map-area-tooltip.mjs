/** MapAreaTooltip.cs cached display value; conditions and text parsing belong to MapArea. */
import {normalizeWorldMapAreaData,normalizeWorldMapTooltipData} from '../data/world-maps/index.mjs';
import {nullableString} from '../data/wild-trees/schema-utils.mjs';
import {isEmptyWorldMapRectangle} from './map-area-texture.mjs';
export function createMapAreaTooltip(mapArea,data,text){if(!mapArea?.data)throw new TypeError('MAP_TOOLTIP_PARENT_AREA_REQUIRED');nullableString(text,'Text');const normalized=normalizeWorldMapTooltipData(data),areaId=mapArea.id??mapArea.data.Id??null;return{areaId,regionId:mapArea.regionId??mapArea.region?.id??null,areaData:normalizeWorldMapAreaData(mapArea.data),data:normalized,text,namespacedId:(areaId??'')+'/'+(normalized.Id??''),cachedPixelArea:null};}
export function getMapAreaTooltipPixelArea(state){const next=structuredClone(state);if(next.cachedPixelArea===null){let area=next.data.PixelArea;if(isEmptyWorldMapRectangle(area))area=next.areaData.PixelArea;next.cachedPixelArea={x:area.x*4|0,y:area.y*4|0,width:area.width*4|0,height:area.height*4|0};}return{state:next,value:{...next.cachedPixelArea}};}
