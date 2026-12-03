/** MapAreaTexture.cs value snapshot; the caller supplies an owned texture handle. */
import {geometry} from '../data/buildings/schema-helpers.mjs';
import {sourceInteger} from '../data/wild-trees/schema-utils.mjs';
export const isEmptyWorldMapRectangle=rect=>rect.x===0&&rect.y===0&&rect.width===0&&rect.height===0;
export function createMapAreaTexture(texture,sourceRect,mapPixelArea){return{texture:structuredClone(texture),sourceRect:geometry(sourceRect,'Rectangle','SourceRect'),mapPixelArea:geometry(mapPixelArea,'Rectangle','MapPixelArea')};}
export function getOffsetMapPixelArea(state,x,y){sourceInteger(x,'x');sourceInteger(y,'y');const rect=geometry(state.mapPixelArea,'Rectangle','MapPixelArea');return{...rect,x:(rect.x+x)|0,y:(rect.y+y)|0};}
