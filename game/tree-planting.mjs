/** Local farm tree rules. Rendering and the reverse checks in the farm and road
 * editors must be connected before exposing planting to players. */
import {canTill, tileFromId, FARM_CELL} from './farm-geometry.mjs';
import {readOriginalTreeState} from './fixed-tree-layout.mjs';
import {furnitureObstacles} from './furniture-collision.mjs';
import {validateOriginalPathRemovals} from './original-paths.mjs';

export const TREE_TYPES = Object.freeze({
  shade: Object.freeze({name:'四季庭院树', woodCost:2, growDays:7}),
  blossom: Object.freeze({name:'常开樱花树', woodCost:3, growDays:7})
});
const validTree = tree => tree && typeof tree.id === 'string' && typeof tree.tileId === 'string' && tileFromId(tree.tileId);
// Edge contact alone does not occupy the neighbouring cell; allow players to
// plant adjacent tiles while still rejecting positive-area intersections.
const overlaps = (a,b) => a.x < b.x+b.width && a.x+a.width > b.x && a.y < b.y+b.height && a.y+a.height > b.y;
/** Reserve the mature trunk footprint from planting day, so it never grows into
 * a previously placed object. Canopies may overlap; the trunk blocks movement. */
export function treeObstacles(trees) {
  if (!Array.isArray(trees) || trees.some(t => !validTree(t))) throw new TypeError('Invalid trees');
  return trees.map(t => {const tile=tileFromId(t.tileId);return {id:t.id,x:tile.x-24,y:tile.y-24,width:48,height:48};});
}
export function treeGrowthStage(tree, day) {
  if (!tree || !Object.hasOwn(TREE_TYPES,tree.kind) || !Number.isSafeInteger(tree.plantedDay) || tree.plantedDay<0 || !Number.isSafeInteger(day) || day<0) throw new TypeError('Invalid tree or day');
  const age=Math.max(0,day-tree.plantedDay), growDays=TREE_TYPES[tree.kind].growDays;
  return age>=growDays?'mature':age>=Math.ceil(growDays/2)?'young':'sapling';
}
/** Require complete snapshots: absent road or farm state must fail closed. */
export function checkTreePlacement(tileId,{trees,objects,occupiedPlots,roadTiles,originalTrees,removedOriginalTiles,cottageLayout}={}) {
  const tile=typeof tileId==='string'?tileFromId(tileId):null;
  try {readOriginalTreeState(originalTrees);} catch {return {ok:false,code:'INVALID_OCCUPANCY',message:'无法确认原有树木状态。'};}
  try {if (removedOriginalTiles !== undefined) validateOriginalPathRemovals(removedOriginalTiles);}
  catch {return {ok:false,code:'INVALID_OCCUPANCY',message:'无法确认原有道路状态。'};}
  if (!tile || !canTill(tile,originalTrees,removedOriginalTiles,cottageLayout)) return {ok:false,code:'INVALID_GROUND',message:'请选择远离道路、水面和建筑的草地。'};
  if (!Array.isArray(trees)||!Array.isArray(objects)||!Array.isArray(occupiedPlots)||!Array.isArray(roadTiles)||occupiedPlots.some(p=>!p||!Number.isFinite(p.x)||!Number.isFinite(p.y))||roadTiles.some(id=>typeof id!=='string'||!tileFromId(id))) return {ok:false,code:'INVALID_OCCUPANCY',message:'无法确认土地是否空闲。'};
  try {
    const candidate={x:tile.x-FARM_CELL/2,y:tile.y-FARM_CELL/2,width:FARM_CELL,height:FARM_CELL};
    const plots=occupiedPlots.map(p=>({x:p.x-FARM_CELL/2,y:p.y-FARM_CELL/2,width:FARM_CELL,height:FARM_CELL}));
    const roads=roadTiles.map(id=>{const p=tileFromId(id);return {x:p.x-FARM_CELL/2,y:p.y-FARM_CELL/2,width:FARM_CELL,height:FARM_CELL};});
    if ([...treeObstacles(trees),...furnitureObstacles(objects),...plots,...roads].some(r=>overlaps(candidate,r))) return {ok:false,code:'OCCUPIED',message:'这里已有农田、道路或其他物品。'};
    return {ok:true,tile};
  } catch {return {ok:false,code:'INVALID_OCCUPANCY',message:'无法确认土地是否空闲。'};}
}
