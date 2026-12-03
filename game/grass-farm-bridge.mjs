import {storageChestPoints} from './storage-chest-geometry.mjs';
import {worldSignPoints} from './world-sign-geometry.mjs';
import {grassScytheTool} from './weapon-data-host.mjs';
import {giantCropOccupiedPlots} from './giant-crop-host.mjs';
/** Same-farm-snapshot bridge: actual grass, animals, paid supplies and built silos. */
import {weatherForDay} from './weather.mjs';
import {createGrassLedger,validateGrassLedger,applyGrassHostCommand,grassOccupiedPlots} from './grass-host.mjs';
import {tileFromId} from './farm-grid.mjs';
import {checkTreePlacement} from './tree-planting.mjs';
import {fruitTreeOccupiedPlots} from './fruit-tree-host.mjs';
import {fenceOccupiedPlots} from './fence-host.mjs';
import {resourceClumpOccupiedPlots} from './resource-clump-host.mjs';
import {gardenOccupiedPlots,gardenReservedPlots} from './garden-rules.mjs';
import {cottageLayoutFromBuilding} from './cottage-building-transition.mjs';
export const GRASS_SHOP=Object.freeze({grassStarter:5,blueGrassStarter:12,scythe:15});
export const SILO_CAPACITY=20;
const record=x=>x!==null&&typeof x==='object'&&!Array.isArray(x),integer=n=>Number.isSafeInteger(n)&&n>=0;
function fail(code,message){const e=new Error(message);e.code=code;throw e;}
export function createGrassFarm(calendar){return {ledger:createGrassLedger(calendar),supplies:{grassStarter:0,blueGrassStarter:0},scythe:false,animalPositions:{}};}
export function validateGrassFarm(g,animalCare){if(!record(g)||Object.keys(g).sort().join(',')!=='animalPositions,ledger,scythe,supplies'||typeof g.scythe!=='boolean'||!record(g.supplies)||Object.keys(g.supplies).sort().join(',')!=='blueGrassStarter,grassStarter'||!Object.values(g.supplies).every(integer)||!record(g.animalPositions))fail('INVALID_GRASS_FARM','草场库存格式异常。');validateGrassLedger(g.ledger);for(const [id,p]of Object.entries(g.animalPositions))if(!animalCare.state.animals[id]||!record(p)||Object.keys(p).sort().join(',')!=='x,y'||![p.x,p.y].every(Number.isFinite)||!tileFromId(`tile-${Math.floor(p.x/48)}-${Math.floor(p.y/48)}`))fail('INVALID_ANIMAL_POSITION','放牧位置异常。');return g;}
export function reconcileGrassSilos(grass,buildings){const silos=buildings.objects.filter(o=>o.kind==='silo'),old=new Map(grass.ledger.silos.map(s=>[s.id,s]));for(const s of old.values())if(s.hay>0&&!silos.some(o=>o.id===s.id))fail('SILO_MISSING','储草设施缺失，已保留草料，请恢复原建筑。');grass.ledger.silos=silos.map(o=>({id:o.id,locationId:'Farm',hasBuildings:true,capacity:SILO_CAPACITY,hay:old.get(o.id)?.hay??0}));}
export function grassMapContext(state,buildings,roadTiles){const ids=new Set([...(state.soil?.tiles??[]),...(state.soil?.legacyPlots??[]),...Object.keys(state.plots)]),occupiedPlots=[...ids].map(id=>{const m=/^field-([1-9]|1[0-2])$/.exec(id);if(!m)return tileFromId(id);const n=Number(m[1])-1;return{id,x:410+n%4*64,y:720+Math.floor(n/4)*58};}).filter(Boolean).concat(giantCropOccupiedPlots(state.giantCrops),fruitTreeOccupiedPlots(buildings.fruitTrees),fenceOccupiedPlots(buildings.fences),resourceClumpOccupiedPlots(buildings.resourceClumps),gardenOccupiedPlots(buildings.garden),gardenReservedPlots(),storageChestPoints(state.storageChests),worldSignPoints(state.worldSigns));return {buildings,occupiedPlots,roadTiles,cottageLayout:cottageLayoutFromBuilding(buildings)};}
export function applyGrassFarmCommand(state,command,{buildings,roadTiles,playerPosition,animalPositions={},actors=[],supportsFarmAnimalLifecycle=false,supportsAnimalHarvestTools=false,supportsAnimalBreeding=false}={}){
 state.grass??=createGrassFarm(state.calendar);const g=state.grass;validateGrassFarm(g,state.animalCare);reconcileGrassSilos(g,buildings);
 if(command.type==='buy'){
  if(Object.keys(command).sort().join(',')!=='item,type'||!Object.hasOwn(GRASS_SHOP,command.item))fail('INVALID_COMMAND','草场购买参数无效。');const cost=GRASS_SHOP[command.item];if(state.coins<cost)fail('INSUFFICIENT_COINS',`需要 ${cost} 经营币，请先出售农场收获。`);if(command.item==='scythe'){if(g.scythe)fail('ALREADY_OWNED','已经持有镰刀。');g.scythe=true;}else{if(g.supplies[command.item]===Number.MAX_SAFE_INTEGER)fail('INVENTORY_LIMIT','草种库存已满。');g.supplies[command.item]++;}state.coins-=cost;return;
 }
 const keys=({plant:['type','tileId','grassType'],cut:['type','id'],graze:['type','id','animalId'],withdrawHay:['type','siloId','count'],day:['type']})[command.type];if(!keys||Object.keys(command).sort().join(',')!==keys.sort().join(','))fail('INVALID_COMMAND','草场操作参数无效。');
 const map=grassMapContext(state,buildings,roadTiles),inventory={...state.animalCare.inventory,...g.supplies};
 if(command.type==='plant'){const p=tileFromId(command.tileId);if(!p||!Array.isArray(actors)||actors.length!==3||actors.some(a=>![a.x,a.y,a.radius].every(Number.isFinite)))fail('INVALID_ACTORS','请确认人物和宠物位置。');if(actors.some(a=>Math.abs(a.x-p.x)<24+a.radius&&Math.abs(a.y-p.y)<24+a.radius))fail('ACTOR_OCCUPIED','请让人物或宠物离开种草位置。');}
 if(command.type==='cut'&&!g.scythe)fail('SCYTHE_REQUIRED','先在草场用品中购入镰刀。');
 if(command.type==='withdrawHay'){const object=buildings.objects.find(o=>o.id===command.siloId&&o.kind==='silo'),p=object&&tileFromId(object.tileId);if(!p||!playerPosition||Math.hypot(playerPosition.x-p.x,playerPosition.y-p.y)>=100)fail('TOO_FAR','先走近储草仓。');}
 const canSpreadTo=tile=>{const id=`tile-${tile.x}-${tile.y}`;return checkTreePlacement(id,{...map,trees:buildings.trees??[],objects:buildings.objects,occupiedPlots:map.occupiedPlots.concat(grassOccupiedPlots(g.ledger),storageChestPoints(state.storageChests),worldSignPoints(state.worldSigns)),originalTrees:buildings.originalTrees,removedOriginalTiles:buildings.removedOriginalTiles}).ok;};
 let result;try{result=applyGrassHostCommand(g.ledger,state.animalCare,command,{calendar:state.calendar,inventory,playerPosition,...map,animalPositions,canSpreadTo,supportsFarmAnimalLifecycle,supportsAnimalHarvestTools,supportsAnimalBreeding,tool:grassScytheTool(g.scythe),isRaining:weatherForDay(state.calendar)==='rain'});}catch(e){const messages={GRASS_OCCUPIED:'这里已有道路、农田或其他物品。',INSUFFICIENT_GRASS_STARTER:'草种不足，请先购买草种。',GRASS_NOT_FOUND:'这簇草已经消耗。',ANIMAL_NOT_ON_GRASS:'动物还没有走到草地。',GRASS_ADVANCE_ONE_DAY:'草场日期需要逐日更新。',INSUFFICIENT_SILO_HAY:'仓里没有足够的干草。'};if(messages[e.code])e.message=messages[e.code];throw e;}
 g.ledger=result.grassLedger;for(const id of Object.keys(g.supplies))g.supplies[id]=result.inventory[id]??0;const returnedAnimals=result.animalCare??state.animalCare;state.animalCare={state:returnedAnimals.state,inventory:Object.fromEntries(Object.entries(result.inventory).filter(([id])=>['hay','egg','milk','wool'].includes(id)))};
 if(command.type==='graze'){const p=animalPositions[command.animalId];g.animalPositions[command.animalId]={x:p.x,y:p.y};}
 validateGrassFarm(g,state.animalCare);
}
