/** Fence transaction host. Rules are imported, not rewritten; no storage or
 * health access. Recipe costs are provisional CoupleFit values, not source data. */
import {createFence,validateFences,applyFenceCommand,fenceObstacles as coreObstacles} from './ported/terrain/fence.mjs';
import {FARM_CELL,tileFromId} from './farm-grid.mjs';
import {PLANNED_FARM_BOUNDS} from './world-expansion.mjs';
import {canTill} from './farm-geometry.mjs';
import {furnitureObstacles} from './furniture-collision.mjs';
import {treeObstacles} from './tree-planting.mjs';
import {gardenOccupiedPlots,gardenReservedPlots} from './garden-rules.mjs';
import {resourceClumpObstacles} from './resource-clump-host.mjs';
export const FENCE_WOOD_ITEM_ID='322';
export const FENCE_GATE_ITEM_ID='325';
export const FENCE_CATALOG=Object.freeze({
 '322':Object.freeze({Health:100,Texture:'couplefit-wood-fence',PlacementSound:'axe',RemovalSound:'axchop',RemovalToolTypes:Object.freeze(['Axe','Pickaxe']),RemovalDebrisType:12}),
 '325':Object.freeze({Health:100,Texture:'couplefit-wood-gate',PlacementSound:'axe',RemovalSound:'axchop',RemovalToolTypes:Object.freeze(['Axe','Pickaxe']),RemovalDebrisType:12}),
});
export const FENCE_RECIPES=Object.freeze({woodFence:Object.freeze({wood:2,stone:0}),gateKit:Object.freeze({wood:4,stone:0})});
const integer=n=>Number.isSafeInteger(n)&&n>=0,record=x=>x!==null&&typeof x==='object'&&!Array.isArray(x),exact=(x,k)=>record(x)&&Object.keys(x).sort().join(',')===[...k].sort().join(','),copy=x=>JSON.parse(JSON.stringify(x));
export class FenceHostError extends Error{constructor(code,message){super(message);this.name='FenceHostError';this.code=code;}}
const fail=(code,message)=>{throw new FenceHostError(code,message);};
const fenceMessages=Object.freeze({GATE_OCCUPIED:'门口有人或宠物，请先让开',INVALID_GATE_CONNECTION:'门需要连接相邻的围栏，请先补齐围栏。',INVALID_GATE_PAIR:'两扇门的连接方向不匹配，请调整围栏。',ADJACENT_GATE:'这里太靠近其他门，请调整位置。',ALREADY_A_GATE:'这里已经安装了门。',NOT_A_GATE:'这段围栏还不是门。',CANNOT_REPAIR:'围栏尚不需要维修，或维修材料不匹配。',FENCE_NOT_FOUND:'围栏已经被移除。',UNKNOWN_FENCE_ITEM:'围栏物品尚未接入目录。',INVALID_FENCE_COMMAND:'围栏操作参数无效。',INVALID_TOOL:'当前工具无法操作围栏。',INVALID_FENCES:'围栏状态异常，请重新读取。',INVALID_FENCE_DATA:'围栏目录配置异常。',HELD_SLOT_UNAVAILABLE:'围栏上无法再放置物品。',NOT_MASTER:'当前客户端没有修改此围栏的权限。'});
const overlaps=(a,b)=>a.x<b.x+b.width&&a.x+a.width>b.x&&a.y<b.y+b.height&&a.y+a.height>b.y;
const rect=f=>({id:f.id,x:f.col*FARM_CELL,y:f.row*FARM_CELL,width:FARM_CELL,height:FARM_CELL});
const square=p=>({x:p.x-24,y:p.y-24,width:48,height:48});
export function createFenceLedger(){return{schemaVersion:1,nextId:1,entities:[],inventory:{woodFence:0,gateKit:0},lastOutcome:null};}
export function validateFenceLedger(l){
 if(!exact(l,['schemaVersion','nextId','entities','inventory','lastOutcome'])||l.schemaVersion!==1||!integer(l.nextId)||l.nextId<1||!exact(l.inventory,['woodFence','gateKit'])||!Object.values(l.inventory).every(integer))fail('CORRUPT_FENCES','围栏存档格式异常。');
 try{validateFences(l.entities);}catch{fail('CORRUPT_FENCES','围栏实体格式异常。');}
 for(const f of l.entities)if(!/^fence-[1-9]\d{0,14}$/.test(f.id)||Number(f.id.slice(6))>=l.nextId||f.itemId!==FENCE_WOOD_ITEM_ID||f.heldItemId!==null||f.col>=PLANNED_FARM_BOUNDS.width/FARM_CELL||f.row>=PLANNED_FARM_BOUNDS.height/FARM_CELL)fail('CORRUPT_FENCES','围栏实体类型或位置异常。');
 const o=l.lastOutcome;if(o!==null&&(!exact(o,['type','id','consumed','drops','effects'])||typeof o.type!=='string'||typeof o.id!=='string'||!Array.isArray(o.consumed)||!Array.isArray(o.drops)||[...o.consumed,...o.drops].some(d=>!exact(d,['key','quantity'])||!['woodFence','gateKit','wood'].includes(d.key)||!integer(d.quantity)||d.quantity<1)||!Array.isArray(o.effects)||o.effects.some(e=>!record(e)||typeof e.type!=='string')))fail('CORRUPT_FENCES','围栏反馈格式异常。');return l;
}
/** Reservation includes open gates. Only physical obstacles remove open gates. */
export function fenceOccupiedPlots(l){if(l==null)return[];validateFenceLedger(l);return l.entities.map(f=>({id:f.id,x:(f.col+.5)*FARM_CELL,y:(f.row+.5)*FARM_CELL}));}
export function fenceObstacles(l){if(l==null)return[];validateFenceLedger(l);return coreObstacles(l.entities,{cellSize:FARM_CELL});}
export function fenceReservedRects(l){if(l==null)return[];validateFenceLedger(l);return l.entities.map(rect);}
export function validateFenceWorld(l,{buildings,cottageLayout}={}){
 validateFenceLedger(l);
 const other=[...furnitureObstacles(buildings.objects),...treeObstacles(buildings.trees??[]),...gardenOccupiedPlots(buildings.garden).map(square),...gardenReservedPlots().map(square),...resourceClumpObstacles(buildings.resourceClumps)];
 for(const f of l.entities){const tile={x:(f.col+.5)*48,y:(f.row+.5)*48};if(!canTill(tile,buildings.originalTrees,buildings.removedOriginalTiles,cottageLayout))fail('FENCE_GROUND','请选择远离道路、水面、房屋和原树的草地。');if(other.some(r=>overlaps(rect(f),r)))fail('FENCE_OCCUPIED','围栏位置已有花株、树木、家具或矿石。');}
 return l;
}
function actors(input){
 if(!Array.isArray(input)||input.length!==3||new Set(input.map(a=>a?.id)).size!==3||!['self','partner','cat'].every(id=>input.some(a=>a?.id===id))||input.some(a=>!record(a)||![a.x,a.y,a.radius].every(Number.isFinite)||a.radius<=0||a.radius>100))fail('INVALID_ACTORS','请确认双方人物与宠物的位置。');return input;
}
function actorOccupies(box,all){return all.some(a=>overlaps(box,{x:a.x-a.radius,y:a.y-a.radius,width:2*a.radius,height:2*a.radius}));}
function near(box,p){if(!p||![p.x,p.y].every(Number.isFinite)||Math.hypot(Math.max(box.x-p.x,0,p.x-box.x-box.width),Math.max(box.y-p.y,0,p.y-box.y-box.height))>=100)fail('TOO_FAR','请先走近围栏位置。');}
function rngFor(id){let v=0;for(const c of String(id))v=(Math.imul(v,31)+c.charCodeAt(0))>>>0;return()=>{v=(Math.imul(v,1664525)+1013904223)>>>0;return v/4294967296;};}
function itemKey(id){if(id===FENCE_WOOD_ITEM_ID)return'woodFence';if(id===FENCE_GATE_ITEM_ID)return'gateKit';fail('UNKNOWN_FENCE_ITEM','围栏物品尚未接入目录。');}
export function applyFenceHostCommand(input,materials,command,{buildings,cottageLayout,occupiedPlots,roadTiles,playerPosition,fenceActors}={}){
 const l=copy(input??createFenceLedger());validateFenceLedger(l);
 if(!exact(materials,['wood','stone'])||!Object.values(materials).every(integer)||!record(command))fail('INVALID_FENCE_COMMAND','围栏参数或材料无效。');
 const nextMaterials={...materials},allActors=actors(fenceActors),consumed=[],drops=[];
 const spend=key=>{if(l.inventory[key]>0){l.inventory[key]--;consumed.push({key,quantity:1});}else{const cost=FENCE_RECIPES[key].wood;if(nextMaterials.wood<cost)fail('INSUFFICIENT_MATERIALS','木材不足。');nextMaterials.wood-=cost;consumed.push({key:'wood',quantity:cost});}};
 let effects=[],target,sourceResult;
 if(command.type==='place'){
  if(!exact(command,['type','tileId'])||!Array.isArray(occupiedPlots)||occupiedPlots.some(p=>!record(p)||![p.x,p.y].every(Number.isFinite))||!Array.isArray(roadTiles)||roadTiles.some(id=>!tileFromId(id)))fail('INVALID_OCCUPANCY','请确认当前农田和道路。');
  const tile=tileFromId(command.tileId);if(!tile)fail('INVALID_TILE','围栏位置无效。');const col=Math.floor(tile.x/48),row=Math.floor(tile.y/48),box={x:col*48,y:row*48,width:48,height:48};near(box,playerPosition);
  if(actorOccupies(box,allActors))fail('ACTOR_OCCUPIED','请先让人物和宠物离开放置位置。');
  if([...occupiedPlots.map(square),...roadTiles.map(id=>square(tileFromId(id))),...fenceReservedRects(l)].some(r=>overlaps(box,r)))fail('FENCE_OCCUPIED','这里已有农田、道路或围栏。');
  if(l.entities.length>=4000||l.nextId>=999999999999999)fail('FENCE_LIMIT','围栏数量已达上限。');
  target=createFence({id:`fence-${l.nextId++}`,itemId:FENCE_WOOD_ITEM_ID,col,row},{catalog:FENCE_CATALOG,rng:rngFor(`build:${col}:${row}:${l.nextId}`)});l.entities.push(target);validateFenceWorld(l,{buildings,cottageLayout});spend('woodFence');effects.push({type:'place',id:target.id});
 }else{
  if(!exact(command,command.type==='toggleGate'?['type','id','open']:['type','id'])||!['installGate','toggleGate','remove','repair'].includes(command.type))fail('INVALID_FENCE_COMMAND','未知围栏操作。');
  target=l.entities.find(f=>f.id===command.id);if(!target)fail('FENCE_NOT_FOUND','围栏已被移除。');near(rect(target),playerPosition);
  let sourceCommand;
  if(command.type==='installGate'){
   if(actorOccupies(rect(target),allActors))fail('GATE_OCCUPIED','人物或宠物正在门的位置。');
   sourceCommand={type:'installGate',id:target.id};
  }else if(command.type==='toggleGate')sourceCommand={type:'toggleGate',id:target.id,open:command.open};
  else if(command.type==='remove')sourceCommand={type:'tool',id:target.id,tool:{id:'basic-axe',type:'Axe',kind:'axe',heavyHitter:true}};
  else sourceCommand={type:'queueRepair',id:target.id,itemId:FENCE_WOOD_ITEM_ID};
  try{sourceResult=applyFenceCommand(l.entities,sourceCommand,{catalog:FENCE_CATALOG,gateItemId:FENCE_GATE_ITEM_ID,rng:rngFor(`action:${target.id}:${command.type}`),canCloseGate:(_gate,box)=>!actorOccupies(box,allActors)});}catch(cause){fail(cause.code??'FENCE_ACTION_FAILED',fenceMessages[cause.code]??'围栏操作失败，请重新选择后重试。');}
  for(const used of sourceResult.consumed)for(let i=0;i<used.quantity;i++)spend(itemKey(used.itemId));
  l.entities=sourceResult.fences;effects.push(...sourceResult.effects);
  if(command.type==='repair'){
   const repair=applyFenceCommand(l.entities,{type:'tick',id:target.id},{catalog:FENCE_CATALOG,gateItemId:FENCE_GATE_ITEM_ID,rng:rngFor(`repair:${target.id}`),canCloseGate:(_gate,box)=>!actorOccupies(box,allActors)});l.entities=repair.fences;effects.push(...repair.effects);
  }
  for(const dropped of sourceResult.drops){const key=itemKey(dropped.itemId);if(l.inventory[key]>Number.MAX_SAFE_INTEGER-dropped.quantity)fail('INVENTORY_LIMIT','围栏背包已满。');l.inventory[key]+=dropped.quantity;drops.push({key,quantity:dropped.quantity});}
 }
 l.lastOutcome={type:command.type,id:target.id,consumed,drops,effects:copy(effects)};validateFenceLedger(l);validateFenceWorld(l,{buildings,cottageLayout});return{ledger:l,materials:nextMaterials,outcome:l.lastOutcome};
}
