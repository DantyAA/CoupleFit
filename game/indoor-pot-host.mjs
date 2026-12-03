/** Interior-planter bridge; no storage. Save returned ledger AND inventory in
 * the same building/farm authority transaction. A planter must already exist. */
import {createIndoorPotBushAdapters,TEA_SAPLING_ITEM} from './bush-host.mjs';
import {validateBush} from './ported/terrain/bush.mjs';
import {createIndoorPot,validateIndoorPot,applyIndoorPotCommand,IndoorPotError} from './ported/objects/indoor-pot.mjs';
import {currentCropData,currentCropSeasonBonus} from './ported/farming/current-crop-adapter.mjs';
import {cropHarvestQuantity} from './ported/farming/crop-harvest.mjs';
import {validateInteriorLayout} from './interior-layout.mjs';
import {CROPS} from './overworld-systems.mjs';
import {totalDays,dateFromTotalDays} from './ported/world-date.mjs';
const record=x=>x!==null&&typeof x==='object'&&!Array.isArray(x),integer=x=>Number.isSafeInteger(x)&&x>=0,clone=x=>JSON.parse(JSON.stringify(x)),validId=x=>typeof x==='string'&&x.length>0&&x.length<=120&&!['__proto__','constructor','prototype'].includes(x);
const fail=(code,message)=>{throw new IndoorPotError(code,message);};
export const INDOOR_POT_SEED_CATALOG=Object.freeze(Object.fromEntries(Object.entries(CROPS).map(([cropId,crop])=>[crop.seed,Object.freeze({cropId,itemId:crop.seed,qualifiedItemId:`(O)${crop.seed}`,category:-74,typeObject:true})])));
function data(seed){const spec=INDOOR_POT_SEED_CATALOG[seed];return spec?currentCropData(spec.cropId):null;}
export function createIndoorPotLedger({homeId,calendar}){if(!validId(homeId))fail('INVALID_HOME','住宅标识无效。');return{schemaVersion:1,homeId,revision:0,lastDay:totalDays(calendar),pots:{}};}
export function validateIndoorPotLedger(l){
 if(!record(l)||Object.keys(l).sort().join(',')!=='homeId,lastDay,pots,revision,schemaVersion'||l.schemaVersion!==1||!validId(l.homeId)||!integer(l.revision)||!integer(l.lastDay)||!record(l.pots)||Object.keys(l.pots).length>256)fail('INVALID_POT_LEDGER','室内种植存档无效。');
 for(const [id,pot]of Object.entries(l.pots)){if(!validId(id)||pot.id!==id||pot.location.id!==l.homeId||pot.location.isOutdoors)fail('INVALID_POT_REFERENCE','室内花盆引用无效。');validateIndoorPot(pot,{getCropData:data});if(pot.bush){validateBush(pot.bush);if(pot.bush.size!==3)fail('INVALID_POT_BUSH','室内花盆只能种茶灌木。');}}return l;
}
/** Used BEFORE furniture reclamation: the room must not delete or mint a pot's
 * crop, fertilizer, bush or pending output. Moving instead rebinds its tile. */
export function occupiedIndoorPotFurnitureIds(l){if(l==null)return[];validateIndoorPotLedger(l);return Object.values(l.pots).filter(p=>p.soil?.crop||p.bush||p.heldObject||p.soil&&p.soil.fertilizerId!==null&&p.soil.fertilizerId!=='0').map(p=>p.id);}
export function indoorPotHostContext(inventory,{calendar,rng,adapters={}}={}){
 return {getCropData:data,resolveSeedId:itemId=>itemId,calendar,raining:false,rng,conditions:{},canAddProducts:products=>products.every(p=>p.quality===0&&integer(inventory[p.itemId]??0)&&(inventory[p.itemId]??0)<=Number.MAX_SAFE_INTEGER-p.quantity),
  adapters:{...createIndoorPotBushAdapters(),...adapters,harvestCrop:(crop,cropData)=>{const id=INDOOR_POT_SEED_CATALOG[crop.seedId]?.cropId;if(!id)fail('UNKNOWN_CROP','未知花盆作物。');return{itemId:cropData.HarvestItemId,quantity:cropHarvestQuantity(cropData,{rng})+currentCropSeasonBonus(id,calendar.season),quality:0};}}};
}
/** Commands: register {furnitureId}; plant {furnitureId,seedItemId}; water,
 * harvest, inspect {furnitureId}; tool {furnitureId,tool}; advanceDay.
 * Room ownership and caller authorization remain the authoritative host's job.
 */
export function applyIndoorPotHostCommand(input,inventory,command,{room,expectedRevision,calendar,actorPosition,rng,adapters}={}){
 if(!validateInteriorLayout(room).ok||!record(command)||typeof command.type!=='string'||!record(inventory)||!Object.entries(inventory).every(([k,n])=>validId(k)&&integer(n)))fail('INVALID_POT_CONTEXT','无法确认住宅、花盆或背包。');
 const l=clone(input??createIndoorPotLedger({homeId:room.homeId,calendar})),nextInventory={...inventory};validateIndoorPotLedger(l);
 if(l.homeId!==room.homeId)fail('HOME_MISMATCH','花盆不属于当前住宅。');if(!integer(expectedRevision)||expectedRevision!==l.revision)fail('REVISION_CONFLICT','花盆状态已更新。');
 const day=totalDays(calendar);if(day<l.lastDay)fail('DAY_ROLLBACK','游戏日期早于花盆记录。');if(day-l.lastDay>4096)fail('DAY_CATCHUP_REQUIRED','花盆日期差过大，请分批同步游戏日。');
 const originalLedger=clone(l),result={ledger:l,inventory:nextInventory,consumed:[],produced:[],effects:[],handled:false,reason:null};
 // Sync existing pots to actual furniture. Reclaiming a loaded pot is rejected;
 // empty pots can follow the existing furniture inventory without duplicating it.
 for(const [id,pot]of Object.entries(l.pots)){
  const furniture=room.furniture.find(f=>f.id===id&&f.kind==='planter');
  if(!furniture){if(occupiedIndoorPotFurnitureIds(l).includes(id))fail('POT_OCCUPIED','请先处理花盆中的植物或产物，再收回家具。');delete l.pots[id];continue;}
  if(pot.tile.x!==furniture.x||pot.tile.y!==furniture.y)l.pots[id]=applyIndoorPotCommand(pot,{type:'relocate',tile:{x:furniture.x,y:furniture.y},location:{id:room.homeId,isOutdoors:false}},{getCropData:data}).state;
 }
 function apply(id,c,atCalendar=calendar){const p=l.pots[id];if(!p)fail('POT_NOT_REGISTERED','请先将已摆放的花盆登记为种植容器。');const out=applyIndoorPotCommand(p,c,indoorPotHostContext(nextInventory,{calendar:atCalendar,rng,adapters}));
  if(out.baseToolRequired)fail('BASE_OBJECT_TOOL_REQUIRED','这个工具的盆体处理尚未接入。');
  for(const item of out.consumed){if((nextInventory[item.itemId]??0)<item.quantity)fail('INSUFFICIENT_SEEDS','花盆种子不足。');nextInventory[item.itemId]-=item.quantity;result.consumed.push(item);}
  for(const item of out.produced){if(item.quality!==0)fail('QUALITY_INVENTORY_REQUIRED','此背包尚未接入带品质的花盆产物。');const old=nextInventory[item.itemId]??0;if(old>Number.MAX_SAFE_INTEGER-item.quantity)fail('INVENTORY_LIMIT','背包数量已达上限。');nextInventory[item.itemId]=old+item.quantity;result.produced.push(item);}
  l.pots[id]=out.state;result.effects.push(...out.effects.map(e=>({...e,potId:id})));result.handled=out.handled;result.reason=out.reason;return out;
 }
 // Explicit game-day catch-up; never uses wall time and never grows on read.
 for(let d=l.lastDay+1;d<=day;d++)for(const id of Object.keys(l.pots))apply(id,{type:'dayUpdate'},dateFromTotalDays(d));l.lastDay=day;
 if(command.type!=='advanceDay'){
  const furniture=room.furniture.find(f=>f.id===command.furnitureId&&f.kind==='planter');if(!furniture)fail('POT_FURNITURE_NOT_FOUND','请选择已摆放的室内花盆。');
  if(!actorPosition||![actorPosition.x,actorPosition.y].every(integer)||actorPosition.x>=room.width||actorPosition.y>=room.height||Math.abs(actorPosition.x-furniture.x)+Math.abs(actorPosition.y-furniture.y)>2)fail('TOO_FAR','请先走近花盆。');
  if(command.type==='register'){
   if(l.pots[furniture.id])fail('POT_ALREADY_REGISTERED','花盆已经可以种植。');l.pots[furniture.id]=createIndoorPot({id:furniture.id,location:{id:room.homeId,isOutdoors:false},tile:{x:furniture.x,y:furniture.y}});result.handled=true;
  }else if(command.type==='plant'){
   const seed=command.seedItemId==='teaSapling'?TEA_SAPLING_ITEM:INDOOR_POT_SEED_CATALOG[command.seedItemId];if(!seed)fail('UNKNOWN_SEED','这个种子尚未接入室内种植。');apply(furniture.id,{type:'dropIn',item:seed,actorId:'self',probe:false});
  }else if(command.type==='water')apply(furniture.id,{type:'water'});
  else if(command.type==='harvest'||command.type==='inspect'){const isTea=Boolean(l.pots[furniture.id]?.bush);const out=apply(furniture.id,{type:'checkForAction',actorId:'self',probe:command.type==='inspect'});if(isTea&&command.type==='harvest'&&out.produced.length)result.handled=true;}
  else if(command.type==='tool')apply(furniture.id,{type:'tool',tool:command.tool});
  else fail('INVALID_POT_COMMAND','未知花盆操作。');
 }
 if(command.type==='inspect')return{...result,ledger:originalLedger,inventory:{...inventory},consumed:[],produced:[],effects:[]};
 if(l.revision===Number.MAX_SAFE_INTEGER)fail('REVISION_LIMIT','花盆版本已达上限。');l.revision++;validateIndoorPotLedger(l);return result;
}
