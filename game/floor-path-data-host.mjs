/** Metadata adapter for the existing paths, not a new path/item inventory.
 * cobble is the already loaded CoupleFit continuous texture, not the source atlas.
 */
import {PLAYER_PATH_STYLES} from './player-paths.mjs';
import {normalizeFloorPathData,floorPathPresentation} from './ported/data/floors-and-paths/floor-path-data.mjs';
import {FloorPathConnectType} from './ported/data/floors-and-paths/floor-path-connect-type.mjs';
export function floorPathDataForStyle(style){
 if(!PLAYER_PATH_STYLES.includes(style))throw new TypeError('Unknown existing path style');
 return normalizeFloorPathData({Id:`couplefit.${style}`,Texture:style==='stone'?'cobble':null,ConnectType:FloorPathConnectType.Default});
}
export function floorPathViewForStyle(style,context={}){
 const data=floorPathDataForStyle(style),presentation=floorPathPresentation(data,context);
 return {style,data,...presentation,renderable:presentation.texture!==null&&presentation.connectType===FloorPathConnectType.Default,textureLayout:'world-aligned-continuous',atlasApplied:false,speedApplied:false};
}
/** Existing renderer supports continuous Default geometry only. No false wood/atlas fallback. */
export function renderedPathTileIds(snapshot,style='stone'){
 if(!snapshot||!Array.isArray(snapshot.tiles))throw new TypeError('Invalid path snapshot');
 if(!floorPathViewForStyle(style).renderable)return[];
 return [...new Set(snapshot.tiles.filter(entry=>entry?.style===style).map(entry=>entry.tileId))];
}
