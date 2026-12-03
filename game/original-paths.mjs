/** Original farm paths, expressed as capsules matching the existing render mask.
 * This module is deliberately independent of scene and persistence. An absent
 * removal list means the original paths remain exactly as they were.
 * Callers must serialize changes with farm, furniture and player-path writes.
 */
import {FARM_CELL, tileAt, tileFromId} from './farm-grid.mjs';

export const ORIGINAL_PATH_SEGMENTS = Object.freeze([
  Object.freeze({a:Object.freeze([100,590]), b:Object.freeze([900,590]), radius:72.5}),
  Object.freeze({a:Object.freeze([900,590]), b:Object.freeze([1420,820]), radius:72.5}),
  Object.freeze({a:Object.freeze([1420,820]), b:Object.freeze([2250,820]), radius:72.5}),
  Object.freeze({a:Object.freeze([640,100]), b:Object.freeze([640,1400]), radius:50})
]);

const rectFor = t => ({x:t.x-FARM_CELL/2,y:t.y-FARM_CELL/2,width:FARM_CELL,height:FARM_CELL});
const validRect = r => r && [r.x,r.y,r.width,r.height].every(Number.isFinite) && r.width > 0 && r.height > 0;
const overlaps = (a,b) => a.x < b.x+b.width && a.x+a.width > b.x && a.y < b.y+b.height && a.y+a.height > b.y;
const pointSegmentDistance = (x,y,[ax,ay],[bx,by]) => {
  const dx=bx-ax, dy=by-ay, length=dx*dx+dy*dy;
  const t=length ? Math.max(0,Math.min(1,((x-ax)*dx+(y-ay)*dy)/length)) : 0;
  return Math.hypot(x-ax-t*dx,y-ay-t*dy);
};
const pointRectDistance = ([x,y],r) => Math.hypot(Math.max(r.x-x,0,x-r.x-r.width),Math.max(r.y-y,0,y-r.y-r.height));
function segmentCrossesRect([ax,ay],[bx,by],r) {
  let lo=0,hi=1;
  for(const [start,delta,min,max] of [[ax,bx-ax,r.x,r.x+r.width],[ay,by-ay,r.y,r.y+r.height]]) {
    if(delta===0) { if(start<min || start>max)return false; continue; }
    let a=(min-start)/delta,b=(max-start)/delta;
    if(a>b)[a,b]=[b,a];
    lo=Math.max(lo,a);hi=Math.min(hi,b);
    if(lo>hi)return false;
  }
  return true;
}
function capsuleIntersectsRect({a,b,radius},r) {
  if(segmentCrossesRect(a,b,r))return true;
  let distance=Math.min(pointRectDistance(a,r),pointRectDistance(b,r));
  for(const [x,y] of [[r.x,r.y],[r.x+r.width,r.y],[r.x,r.y+r.height],[r.x+r.width,r.y+r.height]])
    distance=Math.min(distance,pointSegmentDistance(x,y,a,b));
  return distance < radius;
}
export function originalPathIntersectsRect(rect) {
  if(!validRect(rect))throw new TypeError('Invalid footprint');
  return ORIGINAL_PATH_SEGMENTS.some(segment=>capsuleIntersectsRect(segment,rect));
}
export function originalPathTileRect(tileId) {
  const tile=typeof tileId==='string' && tileFromId(tileId);
  if(!tile || tile.id!==tileId)throw new TypeError('Invalid tile');
  return rectFor(tile);
}
/** Whether any original path remains in a rectangle after removed cells are
 * clipped. A caller must separately check all non-road terrain restrictions. */
export function originalPathOccupiesRect(rect, removedIds=[]) {
  if(!validRect(rect) || !Array.isArray(removedIds))throw new TypeError('Invalid path query');
  const removed=new Set(removedIds);
  // Limit iteration to the original path's bounding box, even for large queries.
  const left=Math.max(0,Math.floor(rect.x/FARM_CELL)), right=Math.min(49,Math.ceil((rect.x+rect.width)/FARM_CELL)-1);
  const top=Math.max(0,Math.floor(rect.y/FARM_CELL)), bottom=Math.min(36,Math.ceil((rect.y+rect.height)/FARM_CELL)-1);
  for(let row=top;row<=bottom;row++) for(let col=left;col<=right;col++) {
    const tile=tileAt((col+.5)*FARM_CELL,(row+.5)*FARM_CELL);
    if(!tile || removed.has(tile.id))continue;
    const cell=rectFor(tile),x=Math.max(rect.x,cell.x),y=Math.max(rect.y,cell.y);
    const intersection={x,y,width:Math.min(rect.x+rect.width,cell.x+cell.width)-x,height:Math.min(rect.y+rect.height,cell.y+cell.height)-y};
    if(validRect(intersection) && originalPathIntersectsRect(intersection))return true;
  }
  return false;
}
/** Pure transition; the caller persists the returned list only after acquiring
 * the same write lock and fresh snapshots used by farm and furniture edits.
 * Restoration requires complete world-space footprints for all user objects,
 * plots, player paths, trees, structures and actors. */
export function validateOriginalPathRemovals(removedIds) {
  if(!Array.isArray(removedIds) || new Set(removedIds).size!==removedIds.length ||
     removedIds.some(id=>{try{return !originalPathIntersectsRect(originalPathTileRect(id));}catch{return true;}}))
    throw new TypeError('Invalid removed path state');
  return removedIds;
}
export function editOriginalPath(removedIds, {type,tileId}, {occupied}={}) {
  validateOriginalPathRemovals(removedIds);
  const rect=originalPathTileRect(tileId);
  if(!originalPathIntersectsRect(rect))throw new Error('这里没有初始道路。');
  const removed=new Set(removedIds);
  if(type==='remove') {
    if(removed.has(tileId))throw new Error('这里的道路已移除。');
    removed.add(tileId);
  } else if(type==='restore') {
    if(!removed.has(tileId))throw new Error('这里的初始道路未移除。');
    if(!Array.isArray(occupied) || occupied.some(r=>!validRect(r)))throw new Error('无法确认土地是否空闲。');
    if(occupied.some(r=>overlaps(rect,r)))throw new Error('这里已有农田或物品，请先移开。');
    removed.delete(tileId);
  } else throw new TypeError('Invalid path operation');
  return [...removed].sort();
}
