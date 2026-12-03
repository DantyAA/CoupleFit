import {storageChestObstacles} from './storage-chest-geometry.mjs';
import {worldSignObstacles} from './world-sign-geometry.mjs';
/** Thin 48px live-farm → 64px source-tool coordinate bridge.
 * Callbacks must read the same fresh snapshots used by the farm CAS. */
import {FARM_CELL,tileAt,tileFromId} from './farm-grid.mjs';
import {canTill} from './farm-geometry.mjs';
import {cottageLayoutFromBuilding} from './cottage-building-transition.mjs';
import {furnitureObstacles} from './furniture-collision.mjs';
import {treeObstacles} from './tree-planting.mjs';
import {gardenOccupiedPlots,gardenReservedPlots} from './garden-rules.mjs';
import {fenceReservedRects,fenceOccupiedPlots} from './fence-host.mjs';
import {resourceClumpObstacles,initializeResourceClumpLedger,DEFAULT_RESOURCE_CLUMP_SEEDS} from './resource-clump-host.mjs';
import {fruitTreeObstacles,fruitTreeOccupiedPlots} from './fruit-tree-host.mjs';
import {giantCropObstacles,giantCropOccupiedPlots} from './giant-crop-host.mjs';
import {grassOccupiedPlots} from './grass-host.mjs';
const need=(o,k)=>{if(typeof o[k]!=='function')throw new TypeError('SOIL_WORLD_ADAPTER_REQUIRED:'+k);return o[k];};
export function sourceSoilTileForPoint(point){if(!point||![point.x,point.y].every(Number.isFinite))throw new TypeError('INVALID_SOIL_WORLD_POINT');return{x:Math.floor(point.x/FARM_CELL),y:Math.floor(point.y/FARM_CELL)};}
export const sourceSoilWorldPoint=tile=>({x:(tile.x+.5)*FARM_CELL,y:(tile.y+.5)*FARM_CELL});
export function sourceSoilFacing(actor,target){const dx=target.x-actor.x,dy=target.y-actor.y;return Math.abs(dx)>Math.abs(dy)?dx>=0?1:3:dy>=0?2:0;}
export function createSourceSoilWorldAdapter({anchorPlot=null,legacyPlots=[],activeLegacyIds=[],...adapters}={}){
 for(const key of ['canTillPlot','terrainAtPlot','objectAtPlot','canRefillPoint'])need(adapters,key);
 const active=new Set(activeLegacyIds),legacy=legacyPlots.filter(p=>active.has(p.id)),anchorTile=anchorPlot?sourceSoilTileForPoint(anchorPlot):null;
 const point=t=>sourceSoilWorldPoint(t);
 const plotAt=t=>{if(![t.x,t.y].every(Number.isSafeInteger))return null;const p=point(t),grid=tileAt(p.x,p.y);if(!grid)return null;if(anchorPlot&&anchorTile.x===t.x&&anchorTile.y===t.y)return anchorPlot;const candidates=legacy.filter(q=>sourceSoilTileForPoint(q).x===t.x&&sourceSoilTileForPoint(q).y===t.y).sort((a,b)=>Math.hypot(a.x-p.x,a.y-p.y)-Math.hypot(b.x-p.x,b.y-p.y));return candidates[0]??grid;};
 const world={plotAt,canTill:t=>{const p=plotAt(t);return !!p&&adapters.canTillPlot(p)===true;},terrainAt:t=>{const p=plotAt(t);return p?adapters.terrainAtPlot(p):null;},objectAt:t=>{const p=plotAt(t);return p?adapters.objectAtPlot(p):null;},canRefill:t=>adapters.canRefillPoint(point(t))===true};
 if(adapters.performTerrainToolAction)world.performTerrainToolAction=(...args)=>adapters.performTerrainToolAction(...args);if(adapters.performObjectToolAction)world.performObjectToolAction=(...args)=>adapters.performObjectToolAction(...args);if(adapters.performLocationToolAction)world.performLocationToolAction=(tool,t)=>adapters.performLocationToolAction(tool,point(t));if(adapters.checkBuriedItem)world.checkBuriedItem=(t,opts)=>adapters.checkBuriedItem(plotAt(t),opts);return world;
}

const rect=p=>({x:p.x-24,y:p.y-24,width:48,height:48});
const overlaps=(a,b)=>a.x<b.x+b.width&&a.x+a.width>b.x&&a.y<b.y+b.height&&a.y+a.height>b.y;
export const SOURCE_SOIL_LEGACY_PLOTS=Object.freeze(Array.from({length:12},(_,i)=>Object.freeze({id:'field-'+(i+1),x:410+i%4*64,y:720+Math.floor(i/4)*58})));
/** Formal store adapter: occupancy derives solely from validated saved snapshots. */
export function createSourceSoilWorld(farm,{buildings,roadTiles,playerPosition}={}){
 if(!farm||!buildings||!Array.isArray(roadTiles)||roadTiles.some(id=>!tileFromId(id))||!playerPosition||![playerPosition.x,playerPosition.y].every(Number.isFinite))throw new TypeError('SOIL_WORLD_SNAPSHOTS_REQUIRED');
 const layout=cottageLayoutFromBuilding(buildings),soilIds=new Set([...(farm.soil?.tiles??[]),...(farm.soil?.legacyPlots??[]),...Object.keys(farm.plots??{})]),legacy=SOURCE_SOIL_LEGACY_PLOTS.filter(p=>soilIds.has(p.id));
 const grass=grassOccupiedPlots(farm.grass?.ledger),fruits=fruitTreeOccupiedPlots(buildings.fruitTrees),giants=giantCropOccupiedPlots(farm.giantCrops),fences=fenceOccupiedPlots(buildings.fences),gardens=[...gardenOccupiedPlots(buildings.garden),...gardenReservedPlots()],soils=[...soilIds].map(id=>SOURCE_SOIL_LEGACY_PLOTS.find(p=>p.id===id)||tileFromId(id)).filter(Boolean);
 const block=[...furnitureObstacles(buildings.objects),...treeObstacles(buildings.trees??[]),...fruitTreeObstacles(buildings.fruitTrees),...giantCropObstacles(farm.giantCrops),...fenceReservedRects(buildings.fences),...gardens.map(rect),...grass.map(rect),...roadTiles.map(id=>rect(tileFromId(id)))];
 let clumps=buildings.resourceClumps;
 if(clumps==null){const candidates=[];let previewBase=null;for(const seed of DEFAULT_RESOURCE_CLUMP_SEEDS){try{const preview=initializeResourceClumpLedger([seed],{buildings,cottageLayout:layout,occupiedPlots:[...soils,...grass,...fruits,...giants,...fences],roadTiles});previewBase=preview;candidates.push(...preview.entities);}catch(error){if(!['CLUMP_OCCUPIED','CLUMP_GROUND'].includes(error.code))throw error;}}if(candidates.length)clumps={...previewBase,entities:candidates};}
 block.push(...storageChestObstacles(farm.storageChests),...worldSignObstacles(farm.worldSigns));
 if(clumps)block.push(...resourceClumpObstacles(clumps));
 // Same authoritative open-water patch used by the existing public-pond cast
 // adapter (768x427 art displayed 510x340 at 1480,475). No invented spring.
 const water={x:1480-255+252*510/768,y:475-170+174*340/427,width:193*510/768,height:94*340/427};
 const world=createSourceSoilWorldAdapter({legacyPlots:SOURCE_SOIL_LEGACY_PLOTS,activeLegacyIds:legacy.map(p=>p.id),canTillPlot:p=>canTill(p,buildings.originalTrees,buildings.removedOriginalTiles,layout)&&!block.some(r=>overlaps(rect(p),r))&&!legacy.some(q=>q.id!==p.id&&overlaps(rect(p),rect(q))),terrainAtPlot:p=>block.some(r=>overlaps(rect(p),r))?{kind:'blocked',plot:p}:null,objectAtPlot:()=>null,performTerrainToolAction:()=>false,canRefillPoint:p=>p.x>=water.x&&p.x<water.x+water.width&&p.y>=water.y&&p.y<water.y+water.height});
 world.assertTarget=tile=>{if(!tile||![tile.x,tile.y].every(Number.isSafeInteger))throw Object.assign(new Error('目标土地无效。'),{code:'INVALID_SOIL_TOOL_TILE'});const p=world.plotAt(tile);if(!p||!tileAt(playerPosition.x,playerPosition.y)||Math.hypot(p.x-playerPosition.x,p.y-playerPosition.y)>(world.canRefill(tile)?160:FARM_CELL*2))throw Object.assign(new Error('请先走近目标，再使用工具。'),{code:'SOIL_TOOL_TOO_FAR'});return p;};return world;
}
