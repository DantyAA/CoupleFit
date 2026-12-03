import {createManagedInventory} from './ported/inventory/inventory.mjs';
import {assertItemInstance,qualifiedItemId} from './ported/items/item.mjs';
/** Additional instance slots in the SAME host farm snapshot. Existing plain
 * count inventories stay authoritative; this module never mirrors/mints them. */
const fail=code=>{const e=new Error(code);e.code=code;throw e;};
const record=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const safeInteger=n=>Number.isSafeInteger(n)&&n>=0;
function jsonValue(value,seen=new Set()){if(value===null||typeof value==='string'||typeof value==='boolean')return;if(typeof value==='number'){if(!Number.isFinite(value))fail('INSTANCE_METADATA_NOT_SERIALIZABLE');return;}if(typeof value!=='object'||seen.has(value)||!Array.isArray(value)&&Object.getPrototypeOf(value)!==Object.prototype&&Object.getPrototypeOf(value)!==null)fail('INSTANCE_METADATA_NOT_SERIALIZABLE');if(Object.getOwnPropertySymbols(value).length||Array.isArray(value)&&Object.keys(value).length!==value.length)fail('INSTANCE_METADATA_NOT_SERIALIZABLE');seen.add(value);for(const child of Object.values(value))jsonValue(child,seen);seen.delete(value);}
export function validateItemInstance(item){if(item?.inventoryForbidden===true||item?.diagnosticOnly===true||item?.readOnlyProjection===true||item?.projectToolProjection===true||item?.projectScytheProjection===true)fail('INSTANCE_OWNERSHIP_TRANSFER_REQUIRED');if(!record(item)||typeof item.itemId!=='string'||!item.itemId||!Number.isSafeInteger(item.count)||item.count<1||!Number.isInteger(item.quality)||item.quality<0)fail('INVALID_ITEM_INSTANCE');jsonValue(item);assertItemInstance(item);return item;}
export function createItemInstanceBank(capacity){if(!Number.isInteger(capacity)||capacity<1||capacity>1000)fail('INVALID_INSTANCE_CAPACITY');return{schemaVersion:1,revision:0,capacity,slots:[],lastTickSlotChanged:'0'};}
export function validateItemInstanceBank(bank){if(!record(bank)||Object.keys(bank).sort().join(',')!=='capacity,lastTickSlotChanged,revision,schemaVersion,slots'||bank.schemaVersion!==1||!safeInteger(bank.revision)||!Number.isInteger(bank.capacity)||bank.capacity<1||bank.capacity>1000||!Array.isArray(bank.slots)||bank.slots.length>bank.capacity||typeof bank.lastTickSlotChanged!=='string'||!/^\d+$/.test(bank.lastTickSlotChanged))fail('INVALID_INSTANCE_BANK');for(const item of bank.slots)if(item!==null)validateItemInstance(item);return bank;}
/** Inject the shared Item.cs rules module. No same-ID stacking fallback. */
export function applyInstanceBankCommand(bank,command,{itemRules,clockTicks,...context}={}){
 validateItemInstanceBank(bank);if(!record(command))fail('INVALID_INSTANCE_COMMAND');if(!itemRules||!['cloneItemInstance','canStackItemInstances','maxItemStack','splitItemStack','addItemToStack'].every(k=>typeof itemRules[k]==='function'))fail('INSTANCE_ITEM_RULES_REQUIRED');
 const next={...bank,slots:bank.slots.map(item=>item===null?null:itemRules.cloneItemInstance(item))};let slotChanged=false,storedCount=0,taken=null;
 if(command.type==='add'){
  validateItemInstance(command.item);let incoming=itemRules.cloneItemInstance(command.item);const max=itemRules.maxItemStack(incoming,context);if(!Number.isSafeInteger(max)||max<1)fail('INSTANCE_STACK_LIMIT_REQUIRED');
  const indexed=createManagedInventory(next.slots,{qualifiedItemId,qualifyItemId:id=>id});const candidates=new Set(indexed.getById(qualifiedItemId(incoming)));
  for(let i=0;i<next.slots.length&&incoming.count>0;i++){const existing=next.slots[i];if(existing!==null&&candidates.has(existing)&&itemRules.canStackItemInstances(existing,incoming,context)){const result=itemRules.addItemToStack(existing,incoming,context);next.slots[i]=result.stack;incoming=result.remaining??{...incoming,count:0};}}
  while(incoming.count>0){let i=next.slots.indexOf(null);if(i<0){if(next.slots.length>=next.capacity)fail('INSTANCE_BANK_FULL');i=next.slots.length;}const copy=itemRules.cloneItemInstance(incoming);copy.count=Math.min(max,incoming.count);incoming.count-=copy.count;next.slots[i]=copy;slotChanged=true;}storedCount=command.item.count;
 }else if(command.type==='take'){
  if(!Number.isInteger(command.slot)||command.slot<0||command.slot>=next.slots.length||!Number.isSafeInteger(command.count)||command.count<1)fail('INVALID_INSTANCE_TAKE');const item=next.slots[command.slot];if(item===null||item.count<command.count)fail('INSTANCE_ITEM_COUNT_REQUIRED');const result=itemRules.splitItemStack(item,command.count);taken=result.taken;next.slots[command.slot]=result.remaining;if(result.remaining===null)slotChanged=true;
 }else fail('INVALID_INSTANCE_COMMAND');
 if(bank.revision===Number.MAX_SAFE_INTEGER)fail('INSTANCE_REVISION_LIMIT');next.revision++;if(slotChanged){if(typeof clockTicks!=='function')fail('INSTANCE_CLOCK_REQUIRED');const tick=clockTicks();if(typeof tick!=='string'||!/^\d+$/.test(tick))fail('INSTANCE_TICKS_REQUIRED');next.lastTickSlotChanged=tick;}
 validateItemInstanceBank(next);return{bank:next,storedCount,taken};
}
