/** Atomic two-slot gesture over the source InventoryMenu. Never persist a held
 * cursor item; closing the UI cannot lose or duplicate items. */
import {createInventoryMenu,inventoryMenuLeftClick,inventoryMenuRightClick} from './ported/inventory/inventory-menu.mjs';
import {validateItemInstanceBank} from './item-instance-bank.mjs';
import {organizeItemGrabItems} from './ported/inventory/item-grab-menu.mjs';
const fail=code=>{const e=new Error(code);e.code=code;throw e;};
export function organizeInstanceSlots(bank,{clockTicks}={}){
 validateItemInstanceBank(bank);
 if(bank.revision===Number.MAX_SAFE_INTEGER)fail('INSTANCE_REVISION_LIMIT');
 const slots=Array.from({length:bank.capacity},(_,i)=>bank.slots[i]??null);
 const sorted=organizeItemGrabItems(slots);
 const tick=clockTicks?.();if(typeof tick!=='string'||!/^\d+$/.test(tick))fail('INSTANCE_TICKS_REQUIRED');
 const next={...bank,revision:bank.revision+1,slots:sorted,lastTickSlotChanged:tick};
 validateItemInstanceBank(next);return next;
}
export function moveInstanceSlots(bank,{from,to,mode='all'},{clockTicks}={}){
 validateItemInstanceBank(bank);
 if(!['all','one','half'].includes(mode)||![from,to].every(n=>Number.isInteger(n)&&n>=0&&n<bank.capacity)||from===to)fail('INVALID_INSTANCE_MOVE');
 if(!bank.slots[from])fail('INSTANCE_ITEM_COUNT_REQUIRED');
 const slots=Array.from({length:bank.capacity},(_,i)=>bank.slots[i]??null);
 let {state}=createInventoryMenu({actualInventory:slots,capacity:bank.capacity,rows:bank.capacity%3===0?3:1,maxItems:bank.capacity,inventoryIsPlayer:false,playerItemCount:bank.capacity,playerInventory:false});
 const event={slot:from,heldItem:null,playSound:false};
 let result=mode==='all'?inventoryMenuLeftClick(state,event):inventoryMenuRightClick(state,{...event,shift:mode==='half'});
 result=inventoryMenuLeftClick(result.state,{slot:to,heldItem:result.heldItem,playSound:false});
 if(result.heldItem!==null)result=inventoryMenuLeftClick(result.state,{slot:from,heldItem:result.heldItem,playSound:false});
 if(result.heldItem!==null)fail('INSTANCE_MOVE_TARGET_INCOMPATIBLE');
 if(bank.revision===Number.MAX_SAFE_INTEGER)fail('INSTANCE_REVISION_LIMIT');
 const tick=clockTicks?.();if(typeof tick!=='string'||!/^\d+$/.test(tick))fail('INSTANCE_TICKS_REQUIRED');
 const next={...bank,revision:bank.revision+1,slots:result.state.actualInventory,lastTickSlotChanged:tick};
 validateItemInstanceBank(next);return next;
}
