/** Candidate validation for a future movable cottage. This module has no write
 * capability. Callers must reload every snapshot under the farm lock and must
 * still verify ownership and authoritative multiplayer state. Access checks
 * cover both human actors (player, partner), followed by the cat in actors. */
import {cottageLayoutAt,checkCottagePlacement} from './cottage-layout.mjs';
import {PLANNED_FARM_BOUNDS} from './world-expansion.mjs';
import {FARM_CELL,tileFromId} from './farm-grid.mjs';
import {fruitTreeObstacles} from './fruit-tree-host.mjs';
import {treeObstacles} from './tree-planting.mjs';
import {furnitureObstacles} from './furniture-collision.mjs';
import {visibleOriginalTrees} from './fixed-tree-layout.mjs';
import {originalPathOccupiesRect,validateOriginalPathRemovals} from './original-paths.mjs';
import {createNavigator} from './pathfinding.mjs';
import {resourceClumpObstacles} from './resource-clump-host.mjs';
import {fenceReservedRects,fenceObstacles as fencePhysicalObstacles} from './fence-host.mjs';

const invalid=()=>({ok:false,code:'INVALID_OCCUPANCY',message:'无法确认农场物品、道路或角色的位置。'});
const square=(x,y,r)=>({x:x-r,y:y-r,width:r*2,height:r*2});
const point=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y);

export function previewCottagePlacement(anchor,{plots,buildings,paths,actors,resources,design=buildings?.houseDesign}={}) {
  if(!point(anchor)||!Number.isSafeInteger(anchor.x)||!Number.isSafeInteger(anchor.y)||
     !Array.isArray(plots)||plots.some(p=>!point(p))||!buildings||!Array.isArray(buildings.objects)||
     !Array.isArray(buildings.trees)||!Object.hasOwn(buildings,'originalTrees')||!Array.isArray(buildings.removedOriginalTiles)||
     !paths||!Array.isArray(paths.tiles)||!Array.isArray(paths.removedOriginalTiles)||paths.removedOriginalTiles.length!==0||!Array.isArray(actors)||actors.length!==3||
     actors.some(a=>!point(a)||!Number.isFinite(a.radius)||a.radius<=0)||
     !Array.isArray(resources)||resources.some(r=>!point(r)||!Number.isFinite(r.radius)||r.radius<=0))return invalid();
  try {
    validateOriginalPathRemovals(buildings.removedOriginalTiles);
    const layout=cottageLayoutAt(anchor.x,anchor.y,design),r=layout.protectedArea;
    const pathRects=paths.tiles.map(entry=>{const tile=tileFromId(entry?.tileId);if(!tile)throw new TypeError('Invalid path');return square(tile.x,tile.y,FARM_CELL/2)});
    // Pond is conserved as an enclosing rectangle; this deliberately errs on
    // the side of leaving enough shore for the existing fishing interaction.
    const pond={x:1255,y:350,width:450,height:250};
    const obstacles=[...fenceReservedRects(buildings.fences),...resourceClumpObstacles(buildings.resourceClumps),...plots.map(p=>square(p.x,p.y,FARM_CELL/2)),...furnitureObstacles(buildings.objects),
      ...treeObstacles(buildings.trees),...fruitTreeObstacles(buildings.fruitTrees),...visibleOriginalTrees(buildings.originalTrees).map(t=>square(t.x,t.y,55)),
      ...pathRects,...actors.map(a=>square(a.x,a.y,a.radius)),...resources.map(a=>square(a.x,a.y,a.radius)),pond];
    const result=checkCottagePlacement(layout,{bounds:PLANNED_FARM_BOUNDS,obstacles});
    if(!result.ok)return result;
    if(originalPathOccupiesRect({x:r.left,y:r.top,width:r.right-r.left,height:r.bottom-r.top},buildings.removedOriginalTiles))
      return {ok:false,code:'ROAD_OCCUPIED',message:'房屋与原有道路重叠，请先调整道路。'};
    const entrance=square(layout.approach.x,layout.approach.y,20);
    if(entrance.x<PLANNED_FARM_BOUNDS.x||entrance.y<PLANNED_FARM_BOUNDS.y||entrance.x+entrance.width>PLANNED_FARM_BOUNDS.x+PLANNED_FARM_BOUNDS.width||entrance.y+entrance.height>PLANNED_FARM_BOUNDS.y+PLANNED_FARM_BOUNDS.height||
       obstacles.filter(o=>!pathRects.includes(o)).some(o=>entrance.x<o.x+o.width&&entrance.x+entrance.width>o.x&&entrance.y<o.y+o.height&&entrance.y+entrance.height>o.y))
      return {ok:false,code:'ENTRANCE_OCCUPIED',message:'房屋入口附近有障碍，请留出空间。'};
    const b=layout.blocker,navigationObstacles=[...fencePhysicalObstacles(buildings.fences),...resourceClumpObstacles(buildings.resourceClumps),...furnitureObstacles(buildings.objects),...treeObstacles(buildings.trees),...fruitTreeObstacles(buildings.fruitTrees),
      ...visibleOriginalTrees(buildings.originalTrees).map(t=>({x:t.x-14,y:t.y-11,width:28,height:22})),
      {x:1480-190,y:475-82.5,width:380,height:165},
      {x:b.x-b.width/2,y:b.y-b.height/2,width:b.width,height:b.height}];
    // Each character may have a different collision radius. Checking only the
    // first actor allows a placement that strands their partner or leaves the
    // kitchen interaction point obstructed despite a clear approach marker.
    const navigators=new Map();
    for(const actor of actors.slice(0,2)){
      if(!navigators.has(actor.radius))navigators.set(actor.radius,createNavigator({width:PLANNED_FARM_BOUNDS.width,height:PLANNED_FARM_BOUNDS.height,cellSize:24,radius:actor.radius,obstacles:navigationObstacles}));
      const nav=navigators.get(actor.radius);
      if(!nav.findPath(actor,layout.approach))return {ok:false,code:'ENTRANCE_UNREACHABLE',message:'请为两位人物都留出能走到门前的通路。'};
      if(!nav.findPath(layout.approach,layout.kitchen))return {ok:false,code:'KITCHEN_UNREACHABLE',message:'门前到厨房的通路被挡住，请调整周边物品。'};
    }
    return {...result,layout};
  } catch {return invalid()}
}
