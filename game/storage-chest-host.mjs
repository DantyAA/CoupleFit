import {PLACEABLE_KIT_COSTS} from './placeable-kit-costs.mjs';
/** Ordinary local storage chests in the SAME farm authority as instance slots.
 * No plain-count inventory mirroring, network authority, or storage I/O here. */
import {createChest,getChestActualCapacity,addChestItem,isChestEmpty} from './ported/objects/chest.mjs';
import {organizeItemGrabItems,createItemGrabMenu,transferItemGrabSlots} from './ported/inventory/item-grab-menu.mjs';
import {createMenuWithInventory,menuWithInventoryLayout} from './ported/inventory/menu-with-inventory.mjs';
import * as itemRules from './ported/items/item.mjs';
import {validateItemInstance,validateItemInstanceBank,applyInstanceBankCommand} from './item-instance-bank.mjs';
import {tileFromId} from './farm-grid.mjs';
import {EXPLORATION_ITEMS} from './exploration-rules.mjs';
import {STORAGE_CHEST_KIT_ID} from './workbench-catalog.mjs';
export const STORAGE_CHEST_COST=PLACEABLE_KIT_COSTS.storage_chest_kit;
export const STORAGE_CHEST_CAPACITY=getChestActualCapacity(createChest());
const clone=v=>structuredClone(v),integer=v=>Number.isSafeInteger(v)&&v>=0;
const record=v=>v!==null&&typeof v==='object'&&!Array.isArray(v)&&(Object.getPrototypeOf(v)===Object.prototype||Object.getPrototypeOf(v)===null);
const exact=(v,keys)=>record(v)&&Object.keys(v).sort().join(',')===[...keys].sort().join(',');
export class StorageChestError extends Error{constructor(code){super(code);this.name='StorageChestError';this.code=code;}}
function fail(code){throw new StorageChestError(code);}
function tile(id){const result=tileFromId(id);if(!result||result.id!==id)fail('INVALID_CHEST_TILE');return result;}
function validateStack(item,context){validateItemInstance(item);const maximum=itemRules.maxItemStack(item,context);if(!Number.isSafeInteger(maximum)||maximum<1||item.count>maximum)fail('INVALID_CHEST_STACK_LIMIT');}
export function createStorageChestLedger(){return{schemaVersion:1,revision:0,nextId:1,chests:[]};}
export function validateStorageChestLedger(ledger,context={}){
 if(!exact(ledger,['schemaVersion','revision','nextId','chests'])||ledger.schemaVersion!==1||!integer(ledger.revision)||!integer(ledger.nextId)||ledger.nextId<1||!Array.isArray(ledger.chests)||ledger.chests.length>1000)fail('INVALID_CHEST_LEDGER');
 const ids=new Set(),tiles=new Set();
 for(const chest of ledger.chests){
  const match=typeof chest?.id==='string'&&/^chest-([1-9]\d*)$/.exec(chest.id);
  if(!exact(chest,['id','tileId','items'])||!match||!integer(Number(match[1]))||Number(match[1])>=ledger.nextId||ids.has(chest.id)||tiles.has(chest.tileId)||!Array.isArray(chest.items)||chest.items.length>STORAGE_CHEST_CAPACITY)fail('INVALID_STORAGE_CHEST');
  tile(chest.tileId);ids.add(chest.id);tiles.add(chest.tileId);
  for(const item of chest.items)if(item!==null)validateStack(item,context);
 }
 return ledger;
}
function validateMaterials(materials){if(!record(materials)||Object.entries(materials).some(([id,n])=>!Object.hasOwn(EXPLORATION_ITEMS,id)||!integer(n)))fail('INVALID_CHEST_MATERIALS');}
function chestState(chest){const s=createChest({instanceId:chest.id});s.items=clone(chest.items);return s;}
function authorizePlacement(type,tileId,chest,ledger,context){
 tile(tileId);
 if(typeof context.canPlace!=='function')fail('CHEST_PLACEMENT_AUTHORITY_REQUIRED');
 if(context.canPlace({type,tileId,chest:clone(chest),ledger:clone(ledger)})!==true)fail('CHEST_PLACEMENT_REJECTED');
 if(type!=='reclaim'&&ledger.chests.some(c=>c.id!==chest?.id&&c.tileId===tileId))fail('CHEST_TILE_OCCUPIED');
}
function commandShape(command,keys){if(!exact(command,[...keys,...(Object.hasOwn(command,'expectedRevision')?['expectedRevision']:[])]))fail('INVALID_CHEST_COMMAND');}
/** Throws on rejection. Caller must save all returned snapshots under one farm
 * lock/write and check farm revision; a successful return does not persist them. */
export function applyStorageChestAction({ledger,bank,materials},command,context={}){
 validateStorageChestLedger(ledger,context);validateItemInstanceBank(bank);validateMaterials(materials);
 for(const item of bank.slots)if(item!==null)validateStack(item,context);
 if(!record(command))fail('INVALID_CHEST_COMMAND');
 if(Object.hasOwn(command,'expectedRevision')&&(!integer(command.expectedRevision)||command.expectedRevision!==ledger.revision))fail('CHEST_REVISION_CONFLICT');
 if(ledger.revision===Number.MAX_SAFE_INTEGER)fail('CHEST_REVISION_LIMIT');
 const l=clone(ledger),m=clone(materials);let b=clone(bank),outcome;
 if(command.type==='create'){
  commandShape(command,['type','tileId']);
  if(l.chests.length>=1000||l.nextId===Number.MAX_SAFE_INTEGER)fail('CHEST_CAPACITY_LIMIT');
  authorizePlacement('create',command.tileId,null,l,context);
  const kitSlot=b.slots.findIndex(item=>item!==null&&itemRules.qualifiedItemId(item)===STORAGE_CHEST_KIT_ID);
  if(kitSlot<0&&(m.driftwood??0)<STORAGE_CHEST_COST.driftwood)fail('INSUFFICIENT_CHEST_MATERIALS');
  if(kitSlot>=0)b=applyInstanceBankCommand(b,{type:'take',slot:kitSlot,count:1},{...context,itemRules}).bank;else m.driftwood-=STORAGE_CHEST_COST.driftwood;
  const chest={id:'chest-'+l.nextId++,tileId:command.tileId,items:[]};l.chests.push(chest);outcome={type:'create',chestId:chest.id,tileId:chest.tileId,cost:kitSlot>=0?{storage_chest_kit:1}:clone(STORAGE_CHEST_COST)};
 }else{
  const index=l.chests.findIndex(chest=>chest.id===command.chestId);if(index<0)fail('CHEST_NOT_FOUND');const chest=l.chests[index];
  if(command.type==='depositMaterial'){
   commandShape(command,['type','chestId','itemId','count']);
   if(!Object.hasOwn(EXPLORATION_ITEMS,command.itemId)||!integer(command.count)||command.count<1||(m[command.itemId]??0)<command.count)fail('INVALID_CHEST_MATERIAL_TRANSFER');
   if(typeof context.createMaterialItem!=='function')fail('CHEST_MATERIAL_PROVIDER_REQUIRED');
   let pending=command.count;while(pending>0){const incoming=context.createMaterialItem(command.itemId,Math.min(pending,999));validateStack(incoming,context);if(itemRules.unqualifiedItemId(incoming)!==command.itemId||incoming.count!==Math.min(pending,999))fail('CHEST_MATERIAL_PROVIDER_MISMATCH');const added=addChestItem(chestState(chest),incoming,context),moved=incoming.count-(added.remainingItem?.count??0);chest.items=added.state.items;pending-=moved;if(moved===0)break;}
   const moved=command.count-pending;if(!moved)fail('CHEST_FULL');m[command.itemId]-=moved;outcome={type:'depositMaterial',chestId:chest.id,moved,remainder:pending};
  }else if(command.type==='withdrawMaterial'){
   commandShape(command,['type','chestId','slot','count']);
   if(!integer(command.slot)||!integer(command.count)||command.count<1||!chest.items[command.slot]||chest.items[command.slot].count<command.count)fail('INVALID_CHEST_MATERIAL_TRANSFER');
   const current=chest.items[command.slot],id=itemRules.unqualifiedItemId(current);
   if(!Object.hasOwn(EXPLORATION_ITEMS,id)||typeof context.createMaterialItem!=='function')fail('CHEST_MATERIAL_PROVIDER_REQUIRED');
   const canonical=context.createMaterialItem(id,1),stable=v=>v!==null&&typeof v==='object'?Array.isArray(v)?v.map(stable):Object.fromEntries(Object.keys(v).sort().map(k=>[k,stable(v[k])])):v;
   if(JSON.stringify(stable({...current,count:1}))!==JSON.stringify(stable(canonical)))fail('CHEST_VARIANT_REQUIRES_INSTANCE_BANK');
   if(!integer((m[id]??0)+command.count))fail('CHEST_MATERIAL_LIMIT');m[id]=(m[id]??0)+command.count;chest.items[command.slot]=itemRules.splitItemStack(current,command.count).remaining;outcome={type:'withdrawMaterial',chestId:chest.id,moved:command.count,remainder:0};
  }else if(command.type==='organize'){
   commandShape(command,['type','chestId']);chest.items=organizeItemGrabItems(chest.items,context);outcome={type:'organize',chestId:chest.id};
  }else if(command.type==='transferSlots'){
   commandShape(command,['type','chestId','fromSlot','toSlot','mode']);
   if(!integer(command.fromSlot)||!integer(command.toSlot)||command.fromSlot>=STORAGE_CHEST_CAPACITY||command.toSlot>=STORAGE_CHEST_CAPACITY||!['all','half','one'].includes(command.mode))fail('INVALID_CHEST_SLOT_TRANSFER');
   // Layout exists only to initialize the source session; no cursor state or
   // screen coordinates cross the farm transaction boundary.
   const viewport=context.viewport??{width:1280,height:720},rows=b.capacity%3===0?3:1;
   const base=createMenuWithInventory({viewport,playerItems:b.slots,capacity:b.capacity,maxItems:b.capacity,rows});
   const session=createItemGrabMenu({layout:menuWithInventoryLayout(base.state),containerItems:chest.items,playerItems:b.slots,containerCapacity:STORAGE_CHEST_CAPACITY,playerCapacity:b.capacity,playerRows:rows},{viewport}).state;
   const transfer=transferItemGrabSlots(session,{fromArea:'container',fromSlot:command.fromSlot,toArea:'container',toSlot:command.toSlot,mode:command.mode},context);
   if(transfer.heldItem!==null||transfer.state.heldItem!==null)fail('CHEST_CURSOR_NOT_SETTLED');
   if(JSON.stringify(transfer.state.player.actualInventory.slice(0,b.slots.length))!==JSON.stringify(b.slots)||transfer.state.player.actualInventory.slice(b.slots.length).some(Boolean))fail('CHEST_BANK_CHANGED');
   chest.items=transfer.state.container.actualInventory;
   outcome={type:'transferSlots',chestId:chest.id,fromSlot:command.fromSlot,toSlot:command.toSlot,mode:command.mode};
  }else if(command.type==='deposit'||command.type==='withdraw'){
   commandShape(command,['type','chestId','slot','count']);
   if(!integer(command.slot)||!integer(command.count)||command.count<1)fail('INVALID_CHEST_TRANSFER');
   if(typeof context.clockTicks!=='function')fail('CHEST_CLOCK_REQUIRED');
   const source=command.type==='deposit'?b.slots:chest.items;
   if(command.slot>=source.length||source[command.slot]===null||source[command.slot].count<command.count)fail('CHEST_TRANSFER_COUNT_REQUIRED');
   const split=itemRules.splitItemStack(source[command.slot],command.count);
   if(command.type==='deposit'){
    const added=addChestItem(chestState(chest),split.taken,context);
    const remainder=added.remainingItem?.count??0,moved=command.count-remainder;
    if(moved===0)fail('CHEST_FULL');
    // Re-take only the amount actually accepted, retaining every excess item.
    b=applyInstanceBankCommand(b,{type:'take',slot:command.slot,count:moved},{...context,itemRules}).bank;
    chest.items=added.state.items;outcome={type:'deposit',chestId:chest.id,moved,remainder};
   }else{
    // Bank add is atomic: if any remainder cannot fit, it throws and no result
    // is returned; the original chest, bank and materials remain untouched.
    b=applyInstanceBankCommand(b,{type:'add',item:split.taken},{...context,itemRules}).bank;
    chest.items[command.slot]=split.remaining;outcome={type:'withdraw',chestId:chest.id,moved:command.count,remainder:0};
   }
  }else if(command.type==='move'){
   commandShape(command,['type','chestId','tileId']);authorizePlacement('move',command.tileId,chest,l,context);chest.tileId=command.tileId;outcome={type:'move',chestId:chest.id,tileId:chest.tileId};
  }else if(command.type==='reclaim'){
   commandShape(command,['type','chestId']);
   if(!isChestEmpty(chestState(chest)).value)fail('CHEST_NOT_EMPTY');
   authorizePlacement('reclaim',chest.tileId,chest,l,context);
   if((m.driftwood??0)>Number.MAX_SAFE_INTEGER-STORAGE_CHEST_COST.driftwood)fail('CHEST_MATERIAL_LIMIT');
   m.driftwood=(m.driftwood??0)+STORAGE_CHEST_COST.driftwood;l.chests.splice(index,1);outcome={type:'reclaim',chestId:chest.id,refund:clone(STORAGE_CHEST_COST)};
  }else fail('INVALID_CHEST_COMMAND');
 }
 l.revision++;validateStorageChestLedger(l,context);validateItemInstanceBank(b);validateMaterials(m);return{ledger:l,bank:b,materials:m,outcome};
}
