// Ground classification is independent of rendering and save files. A tile is
// tillable only when its entire footprint stays clear of paths and landmarks.
import {EXISTING_FARM_BOUNDS,PLANNED_FARM_BOUNDS,containsWorldPoint} from './world-expansion.mjs';
import {visibleOriginalTrees} from './fixed-tree-layout.mjs';
import {originalPathOccupiesRect,validateOriginalPathRemovals} from './original-paths.mjs';
import {FARM_CELL} from './farm-grid.mjs';
import {COTTAGE_LAYOUT} from './cottage-layout.mjs';
export {FARM_CELL,tileAt,tileFromId} from './farm-grid.mjs';
const paths=[[[100,590],[900,590],72.5],[[900,590],[1420,820],72.5],[[1420,820],[2250,820],72.5],[[640,100],[640,1400],50]];
const margin=FARM_CELL*Math.SQRT2/2;
function distanceToSegment(x,y,a,b){const dx=b[0]-a[0],dy=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy)));return Math.hypot(x-(a[0]+t*dx),y-(a[1]+t*dy))}
// The missing snapshot deliberately means all original trees remain, matching
// pre-migration saves. Invalid snapshots throw instead of freeing occupied land.
// The scene and every placement/save validator must use the same snapshot.
export function originalTreeObstacles(originalTreeState){return visibleOriginalTrees(originalTreeState).map(({id,x,y})=>({id,x:x-14,y:y-11,width:28,height:22}))}
// Omitted road state retains the conservative pre-migration geometry. Once a
// validated removal snapshot is supplied, query the actual 48×48 soil
// footprint against the remaining original path instead of its bounding circle.
export function canTill(tile,originalTreeState,removedOriginalPathIds,cottageLayout=COTTAGE_LAYOUT,{allowCottageEntrance=false}={}){if(!tile||!Number.isFinite(tile.x)||!Number.isFinite(tile.y))return false;const home=cottageLayout?.protectedArea;if(!home||![home.left,home.right,home.top,home.bottom].every(Number.isFinite)||home.left>=home.right||home.top>=home.bottom)throw new TypeError('Invalid cottage layout');const {x,y}=tile;if(x<80+margin||x>PLANNED_FARM_BOUNDS.width-80-margin||y<80+margin||y>PLANNED_FARM_BOUNDS.height-80-margin)return false;
 // Preserve the original protected northern area without extending it east.
 if(containsWorldPoint(EXISTING_FARM_BOUNDS,x,y)&&y<680+margin)return false;
 if(removedOriginalPathIds===undefined){
  if(paths.some(([a,b,r])=>distanceToSegment(x,y,a,b)<=r+margin))return false;
 }else{
  validateOriginalPathRemovals(removedOriginalPathIds);
  if(originalPathOccupiesRect({x:x-FARM_CELL/2,y:y-FARM_CELL/2,width:FARM_CELL,height:FARM_CELL},removedOriginalPathIds))return false;
 }
 if(((x-1480)/(225+margin))**2+((y-475)/(125+margin))**2<=1)return false;
 if(x>=home.left-margin&&x<=home.right+margin&&y>=home.top-margin&&y<=home.bottom+margin)return false;
 // Reserve the walk from the approach marker to the kitchen after relocation.
 // Roads may cross this walkable corridor; crops, furniture and trees may not.
 if(!allowCottageEntrance){
  const k=cottageLayout.kitchen,a=cottageLayout.approach;
  if(!k||!a||![k.x,k.y,a.x,a.y].every(Number.isFinite))throw new TypeError('Invalid cottage entrance');
  const half=FARM_CELL/2;
  if(x+half>=Math.min(k.x,a.x)-32&&x-half<=Math.max(k.x,a.x)+32&&
     y+half>=Math.min(home.bottom,k.y)&&y-half<=Math.max(k.y,a.y)+24)return false;
 }
 if(visibleOriginalTrees(originalTreeState).some(tree=>Math.hypot(x-tree.x,y-tree.y)<=55+margin))return false;
 return true}
