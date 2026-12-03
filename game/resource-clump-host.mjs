/** Single-snapshot bridge from ResourceClump mechanics to construction ledger.
 * All values here are game state. No health records, storage or network I/O. */
import {createResourceClump,validateResourceClump,resourceClumpBoundingBox,performResourceClumpToolAction} from './ported/terrain/resource-clump.mjs';
import {FARM_CELL,tileFromId} from './farm-grid.mjs';
import {PLANNED_FARM_BOUNDS} from './world-expansion.mjs';
import {validateFences} from './ported/terrain/fence.mjs';
import {canTill} from './farm-geometry.mjs';
import {furnitureObstacles} from './furniture-collision.mjs';
import {treeObstacles} from './tree-planting.mjs';
import {gardenOccupiedPlots} from './garden-rules.mjs';
export const RESOURCE_CLUMP_ITEM_CATALOG=Object.freeze({
 '(O)390':Object.freeze({key:'stone',name:'石材',destination:'materials'}),
 '(O)709':Object.freeze({key:'hardwood',name:'硬木',destination:'inventory'}),
 '(O)292':Object.freeze({key:'mahoganySeed',name:'硬木树种',destination:'inventory'}),
 '(O)890':Object.freeze({key:'challengeBean',name:'特殊委托豆种',destination:'inventory'}),
 '(O)386':Object.freeze({key:'iridiumOre',name:'稀有矿石',destination:'inventory'}),
 '(O)749':Object.freeze({key:'omniGeode',name:'复合晶球',destination:'inventory'}),
 '(O)74':Object.freeze({key:'prismaticShard',name:'虹彩晶片',destination:'inventory'}),
 '(O)Moss':Object.freeze({key:'moss',name:'苔藓',destination:'inventory'}),
 '(O)771':Object.freeze({key:'fiber',name:'纤维',destination:'inventory'}),
 '(O)MossySeed':Object.freeze({key:'mossySeed',name:'苔藓树种',destination:'inventory'}),
});
// New natural obstacle, distinct from both old timed stone pickup nodes.
export const DEFAULT_RESOURCE_CLUMP_SEEDS=Object.freeze([
 Object.freeze({id:'natural-mine-rock-1',parentSheetIndex:752,width:2,height:2,tile:Object.freeze({x:23,y:24})}),
]);
const inventoryKeys=Object.values(RESOURCE_CLUMP_ITEM_CATALOG).filter(x=>x.destination==='inventory').map(x=>x.key);
const integer=n=>Number.isSafeInteger(n)&&n>=0;
const record=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const exact=(o,k)=>record(o)&&Object.keys(o).sort().join(',')===[...k].sort().join(',');
const copy=x=>JSON.parse(JSON.stringify(x));
export class ResourceClumpHostError extends Error{constructor(code,message){super(message);this.name='ResourceClumpHostError';this.code=code;}}
const fail=(c,m)=>{throw new ResourceClumpHostError(c,m);};
const intersects=(a,b)=>a.x<b.x+b.width&&a.x+a.width>b.x&&a.y<b.y+b.height&&a.y+a.height>b.y;
const entityKeys=['id','parentSheetIndex','width','height','tile','textureName','health','lastToolHitTicker','shakeTimer','needsUpdate','destroyed'];
export function validateResourceClumpLedger(ledger){
 if(!exact(ledger,['schemaVersion','entities','inventory','toolLevels','lastSwingTicker','experience','statistics','lastOutcome'])||ledger.schemaVersion!==1||!Array.isArray(ledger.entities)||ledger.entities.length>1000||!exact(ledger.inventory,inventoryKeys)||!Object.values(ledger.inventory).every(integer)||!exact(ledger.toolLevels,['axe','pickaxe'])||!Object.values(ledger.toolLevels).every(n=>integer(n)&&n<=4)||!integer(ledger.lastSwingTicker)||!exact(ledger.experience,['foraging'])||!integer(ledger.experience.foraging)||!exact(ledger.statistics,['StumpsChopped'])||!integer(ledger.statistics.StumpsChopped))fail('CORRUPT_CLUMPS','资源块存档异常。');
 const ids=new Set();
 for(const e of ledger.entities){
  if(!exact(e,entityKeys)||typeof e.id!=='string'||!/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}$/.test(e.id)||ids.has(e.id)||!exact(e.tile,['x','y']))fail('CORRUPT_CLUMPS','资源块实体异常。');
  try{validateResourceClump(e);}catch{fail('CORRUPT_CLUMPS','资源块状态异常。');}
  if(e.tile.x<0||e.tile.y<0||e.width>PLANNED_FARM_BOUNDS.width/FARM_CELL-e.tile.x||e.height>PLANNED_FARM_BOUNDS.height/FARM_CELL-e.tile.y)fail('CORRUPT_CLUMPS','资源块超出地图范围。');
  if(e.lastToolHitTicker>ledger.lastSwingTicker||e.destroyed&&e.health>0)fail('CORRUPT_CLUMPS','资源块命中状态异常。');ids.add(e.id);
 }
 const o=ledger.lastOutcome;
 if(o!==null&&(!exact(o,['id','swingTicker','reason','removed','items','effects'])||!ids.has(o.id)||o.swingTicker!==ledger.lastSwingTicker||typeof o.reason!=='string'||typeof o.removed!=='boolean'||!Array.isArray(o.items)||o.items.some(d=>!exact(d,['key','count','destination'])||!integer(d.count)||d.count<1||!Object.values(RESOURCE_CLUMP_ITEM_CATALOG).some(v=>v.key===d.key&&v.destination===d.destination))||!Array.isArray(o.effects)||o.effects.some(e=>!record(e)||typeof e.type!=='string')))fail('CORRUPT_CLUMPS','资源块反馈状态异常。');
 return ledger;
}
export function resourceClumpObstacles(ledger){
 if(ledger==null)return [];
 validateResourceClumpLedger(ledger);
 return ledger.entities.filter(e=>!e.destroyed).map(e=>({id:e.id,...resourceClumpBoundingBox(e,{tileSize:FARM_CELL})}));
}
export function resourceClumpOccupiedPlots(ledger){
 if(ledger==null)return [];
 validateResourceClumpLedger(ledger);const result=[];
 for(const e of ledger.entities.filter(e=>!e.destroyed))for(let dx=0;dx<e.width;dx++)for(let dy=0;dy<e.height;dy++)result.push({id:`clump-${e.id}-${dx}-${dy}`,x:(e.tile.x+dx+.5)*FARM_CELL,y:(e.tile.y+dy+.5)*FARM_CELL});
 return result;
}
export function validateResourceClumpWorld(ledger,{buildings,cottageLayout}={}){
 validateResourceClumpLedger(ledger);const obstacles=resourceClumpObstacles(ledger);
 const fences=buildings.fences?.entities??[];try{validateFences(fences);}catch{fail('CLUMP_OCCUPIED','无法确认围栏占地。');}
 // An open gate is walkable but still occupies land; never use only its
 // physical obstacles when reserving a new resource or checking saved overlap.
 const occupied=[...fences.map(f=>({x:f.col*FARM_CELL,y:f.row*FARM_CELL,width:FARM_CELL,height:FARM_CELL})),...furnitureObstacles(buildings.objects),...treeObstacles(buildings.trees??[]),...gardenOccupiedPlots(buildings.garden).map(p=>({x:p.x-FARM_CELL/2,y:p.y-FARM_CELL/2,width:FARM_CELL,height:FARM_CELL}))];
 for(const p of resourceClumpOccupiedPlots(ledger))if(!canTill(p,buildings.originalTrees,buildings.removedOriginalTiles,cottageLayout))fail('CLUMP_GROUND','资源块与道路、水面、建筑或原有树木重叠。');
 for(let i=0;i<obstacles.length;i++)if(occupied.some(r=>intersects(obstacles[i],r))||obstacles.slice(i+1).some(r=>intersects(obstacles[i],r)))fail('CLUMP_OCCUPIED','资源块与其他物品重叠。');
 return ledger;
}
export function initializeResourceClumpLedger(seeds=DEFAULT_RESOURCE_CLUMP_SEEDS,{buildings,cottageLayout,occupiedPlots,roadTiles}={}){
 if(!Array.isArray(seeds)||seeds.length<1||seeds.length>1000||!Array.isArray(occupiedPlots)||occupiedPlots.some(p=>!record(p)||!Number.isFinite(p.x)||!Number.isFinite(p.y))||!Array.isArray(roadTiles)||roadTiles.some(id=>!tileFromId(id)))fail('INVALID_OCCUPANCY','请先确认资源块所在土地与道路。');
 const ledger={schemaVersion:1,entities:seeds.map(seed=>({id:seed.id,...createResourceClump(seed)})),inventory:Object.fromEntries(inventoryKeys.map(k=>[k,0])),toolLevels:{axe:0,pickaxe:0},lastSwingTicker:0,experience:{foraging:0},statistics:{StumpsChopped:0},lastOutcome:null};
 validateResourceClumpWorld(ledger,{buildings,cottageLayout});
 const other=[...occupiedPlots.map(p=>({x:p.x-24,y:p.y-24,width:48,height:48})),...roadTiles.map(id=>{const p=tileFromId(id);return{x:p.x-24,y:p.y-24,width:48,height:48};})];
 if(resourceClumpObstacles(ledger).some(r=>other.some(o=>intersects(r,o))))fail('CLUMP_OCCUPIED','资源块所在位置已有农田或玩家道路。');
 return ledger;
}
function stream(seed){let n=2166136261;for(const c of seed)n=Math.imul(n^c.charCodeAt(0),16777619)>>>0;return()=>{n=(n+0x6D2B79F5)>>>0;let t=Math.imul(n^(n>>>15),1|n);t^=t+Math.imul(t^(t>>>7),61|t);return((t^(t>>>14))>>>0)/4294967296;};}
/** All writes are returned, never performed. Game day controls seeded source
 * rules; this project's PRNG is explicit and is not claimed to be .NET Random. */
export function strikeResourceClump(ledger,materials,{id,tool,swingTicker},{playerPosition,actorId,day=0}={}){
 validateResourceClumpLedger(ledger);
 if(!exact(materials,['wood','stone'])||!Object.values(materials).every(integer))fail('INVALID_MATERIALS','材料账本无效。');
 if(typeof id!=='string'||!['axe','pickaxe'].includes(tool)||!integer(swingTicker)||swingTicker!==ledger.lastSwingTicker+1||!integer(day)||typeof actorId!=='string'||!actorId||actorId.length>80)fail('INVALID_CLUMP_COMMAND','资源块操作参数无效。');
 const target=ledger.entities.find(e=>e.id===id);if(!target||target.destroyed)fail('CLUMP_NOT_FOUND','资源块已经移除。');
 const box=resourceClumpBoundingBox(target,{tileSize:FARM_CELL});
 if(!playerPosition||![playerPosition.x,playerPosition.y].every(Number.isFinite)||Math.hypot(Math.max(box.x-playerPosition.x,0,playerPosition.x-box.x-box.width),Math.max(box.y-playerPosition.y,0,playerPosition.y-box.y-box.height))>100)fail('TOO_FAR','请先走近资源块。');
 const result=performResourceClumpToolAction(target,{type:tool,level:ledger.toolLevels[tool],swingTicker,ownerId:actorId,professions:[],shaving:false},{rng:stream(`rules:${id}:${day}:${swingTicker}`),seededRng:stream(`seeded:${id}:${day}`),meteoriteRng:stream(`meteorite:${id}`),resolveItem:(itemId,count)=>RESOURCE_CLUMP_ITEM_CATALOG[itemId]?{...RESOURCE_CLUMP_ITEM_CATALOG[itemId],count}:null});
 const next=copy(ledger),nextMaterials={...materials},items=[];
 next.entities[next.entities.findIndex(e=>e.id===id)]=result.state;next.lastSwingTicker=swingTicker;
 for(const d of result.drops){const spec=d.item,targetInventory=spec.destination==='materials'?nextMaterials:next.inventory;if(!Object.hasOwn(targetInventory,spec.key)||targetInventory[spec.key]>Number.MAX_SAFE_INTEGER-d.count)fail('MATERIAL_LIMIT','资源数量已达上限，操作未保存。');targetInventory[spec.key]+=d.count;items.push({key:spec.key,count:d.count,destination:spec.destination});}
 for(const e of result.experience){if(next.experience[e.skill]>Number.MAX_SAFE_INTEGER-e.amount)fail('EXPERIENCE_LIMIT','经验已达上限。');next.experience[e.skill]+=e.amount;}
 for(const stat of result.stats){if(next.statistics[stat.key]>Number.MAX_SAFE_INTEGER-stat.amount)fail('STATISTIC_LIMIT','统计已达上限。');next.statistics[stat.key]+=stat.amount;}
 next.lastOutcome={id,swingTicker,reason:result.reason,removed:result.removed,items,effects:copy(result.effects)};
 validateResourceClumpLedger(next);return{ledger:next,materials:nextMaterials,outcome:next.lastOutcome};
}
