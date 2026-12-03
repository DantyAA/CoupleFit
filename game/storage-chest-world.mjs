import {tileFromId} from './farm-geometry.mjs';
import {checkBuildingPlacement} from './building-store.mjs';
import {cottageLayoutFromBuilding} from './cottage-building-transition.mjs';
import {gardenOccupiedPlots,gardenReservedPlots} from './garden-rules.mjs';
import {fenceOccupiedPlots} from './fence-host.mjs';
import {fruitTreeOccupiedPlots} from './fruit-tree-host.mjs';
import {giantCropOccupiedPlots} from './giant-crop-host.mjs';
import {grassOccupiedPlots} from './grass-host.mjs';
import {resourceClumpOccupiedPlots,initializeResourceClumpLedger,DEFAULT_RESOURCE_CLUMP_SEEDS} from './resource-clump-host.mjs';
import {treeObstacles} from './tree-planting.mjs';
import {worldSignPoints} from './world-sign-geometry.mjs';
export {storageChestPoints,storageChestObstacles} from './storage-chest-geometry.mjs';
export function storageChestWorld(farm,{buildings,roadTiles,actors,player,soil}){
 if(!player||![player.x,player.y].every(Number.isFinite)||!Array.isArray(actors)||actors.length!==3||actors.some(a=>![a.x,a.y,a.radius].every(Number.isFinite)))throw Error('INVALID_CHEST_ACTORS');
 const layout=cottageLayoutFromBuilding(buildings),occupied=[...new Set([...(soil?.tiles??[]),...(soil?.legacyPlots??[]),...Object.keys(farm.plots)])].map(tileFromId).filter(Boolean).concat(gardenOccupiedPlots(buildings.garden),gardenReservedPlots(),fenceOccupiedPlots(buildings.fences),fruitTreeOccupiedPlots(buildings.fruitTrees),giantCropOccupiedPlots(farm.giantCrops),grassOccupiedPlots(farm.grass?.ledger),worldSignPoints(farm.worldSigns));
 let clumps=buildings.resourceClumps;if(clumps==null){const candidates=[];let base=null;for(const seed of DEFAULT_RESOURCE_CLUMP_SEEDS){try{const preview=initializeResourceClumpLedger([seed],{buildings,cottageLayout:layout,occupiedPlots:occupied,roadTiles});base=preview;candidates.push(...preview.entities);}catch(error){if(!['CLUMP_OCCUPIED','CLUMP_GROUND'].includes(error.code))throw error;}}if(base)clumps={...base,entities:candidates};}occupied.push(...resourceClumpOccupiedPlots(clumps));
 return {near(tileId){const tile=tileFromId(tileId);return !!tile&&Math.hypot(player.x-tile.x,player.y-tile.y)<=120;},canPlace({type,tileId,chest,ledger}){const tile=tileFromId(tileId);if(!tile||Math.hypot(player.x-tile.x,player.y-tile.y)>120)return false;if(type==='reclaim')return true;
  if(roadTiles.includes(tileId)||ledger.chests.some(c=>c.id!==chest?.id&&Math.abs(tileFromId(c.tileId).x-tile.x)<48&&Math.abs(tileFromId(c.tileId).y-tile.y)<48))return false;
  if(actors.some(a=>Math.abs(a.x-tile.x)<23+a.radius&&Math.abs(a.y-tile.y)<14+a.radius))return false;
  if(treeObstacles(buildings.trees??[]).some(r=>tile.x+24>r.x&&tile.x-24<r.x+r.width&&tile.y+24>r.y&&tile.y-24<r.y+r.height))return false;
  return checkBuildingPlacement(tileId,{kind:'planter',objects:buildings.objects,occupiedPlots:occupied,originalTrees:buildings.originalTrees,removedOriginalTiles:buildings.removedOriginalTiles,cottageLayout:layout}).ok;
 }};
}
