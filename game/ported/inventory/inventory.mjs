import {inventoryIndexById} from './inventory-index.mjs';
/** Inventory.cs managed list, not a wallet or stacking algorithm. References are
 * retained like source IList; transaction hosts clone before invoking mutations. */
export class InventoryError extends Error{constructor(code){super(code);this.code=code;this.name='InventoryError';}}
const fail=code=>{throw new InventoryError(code);};
export function createManagedInventory(initial=[],{qualifyItemId,qualifiedItemId,clockTicks,onSlotChanged,onInventoryReplaced}={}){
 if(!Array.isArray(initial))fail('INVALID_INVENTORY_LIST');let slots=[...initial],lastTick='0',itemsById=null,cachedStackCount=null;
 const now=()=>{if(typeof clockTicks!=='function')fail('INVENTORY_CLOCK_REQUIRED');const t=clockTicks();if(typeof t!=='string'||!/^\d+$/.test(t))fail('INVENTORY_TICKS_REQUIRED');return t;};
 const index=(i,insert=false)=>{if(!Number.isInteger(i)||i<0||i>slots.length-(insert?0:1))fail('INVENTORY_INDEX_RANGE');};
 const range=(i,n)=>{if(!Number.isInteger(i)||!Number.isInteger(n)||i<0||n<0||i+n>slots.length)fail('INVENTORY_RANGE');};
 const id=item=>typeof qualifiedItemId==='function'?qualifiedItemId(item):(item?.qualifiedItemId??qualify(item?.itemId));
 const qualify=value=>{if(typeof qualifyItemId==='function')return qualifyItemId(value);if(typeof value==='string'&&/^\([^()]+\).+/.test(value))return value;fail('INVENTORY_QUALIFY_PROVIDER_REQUIRED');};

 const getIndex=()=>itemsById??(itemsById=inventoryIndexById(slots,id));
 const clearIndex=()=>{itemsById=null;cachedStackCount=null;};
 const updateIndex=(before,after)=>{if(before===after)return;itemsById?.remove(before);itemsById?.add(after);cachedStackCount=null;};
 const byId=value=>{const key=qualify(value);return key===null?[]:getIndex().tryGet(key)??[];};
 const api={get count(){return slots.length;},get isReadOnly(){return false;},get lastTickSlotChanged(){return lastTick;},get(indexValue){index(indexValue);return slots[indexValue];},set(i,item){index(i);const b=slots[i];if(b!==item){const tick=now();slots[i]=item;updateIndex(b,item);lastTick=tick;onSlotChanged?.({inventory:api,index:i,before:b,after:item});}},
 hasAny:()=>getIndex().countKeys()>0,hasEmptySlots:()=>slots.length>api.countItemStacks(),countItemStacks:()=>cachedStackCount??(cachedStackCount=getIndex().countItems()),
 overwriteWith(list){if(list===api||list===slots)return;if(!Array.isArray(list))fail('INVALID_INVENTORY_LIST');const after=[...list],before=slots;if(before.length||after.length){const tick=now();slots=after;clearIndex();lastTick=tick;onInventoryReplaced?.({inventory:api,before,after});}},
 getRange(i,n){range(i,n);return slots.slice(i,i+n);},addRange(items){if(!Array.isArray(items))fail('INVALID_INVENTORY_LIST');for(const item of [...items])api.add(item);},removeRange(i,n){range(i,n);for(let k=0;k<n;k++)api.removeAt(i);},removeEmptySlots(){for(let i=slots.length-1;i>=0;i--)if(slots[i]===null)api.removeAt(i);},
 containsId(value,minimum){const key=qualify(value),items=key===null?null:getIndex().tryGet(key);if(items===null)return false;if(minimum===undefined||minimum<=1)return true;let count=0;for(const item of items){if(id(item)===key)count+=item.count;if(count>=minimum)return true;}return false;},countId(value){const key=qualify(value),items=key===null?[]:getIndex().tryGet(key)??[];return items.reduce((n,item)=>n+(id(item)===key?item.count:0),0);},getById:value=>byId(value),
 reduceId(value,count){if(!Number.isSafeInteger(count))fail('INVENTORY_COUNT_REQUIRED');const items=[...byId(value)];let remaining=count;for(const item of items){if(remaining<=0)break;const n=Math.min(remaining,item.count);if(n===item.count){const oldIndex=slots.indexOf(item);api.set(oldIndex,null);item.count=0;}else item.count-=n;remaining-=n;}return count-remaining;},
 removeButKeepEmptySlot(item){if(item===null)return false;const i=slots.indexOf(item);if(i<0)return false;api.set(i,null);return true;},
 add(item){const tick=item!==null?now():null;const i=slots.length;slots.push(item);if(item!==null){updateIndex(null,item);lastTick=tick;onSlotChanged?.({inventory:api,index:i,before:null,after:item});}},clear(){const before=slots;if(before.length){const tick=now();slots=[];clearIndex();lastTick=tick;onInventoryReplaced?.({inventory:api,before,after:slots});}},contains:item=>item!==null&&(getIndex().tryGetMutable(id(item))?.includes(item)??false),
 copyTo(array,offset){if(!Array.isArray(array)||!Number.isInteger(offset)||offset<0||array.length-offset<slots.length)fail('INVENTORY_COPY_RANGE');for(let i=0;i<slots.length;i++)array[offset+i]=slots[i];},remove(item){if(item===null)return false;const i=slots.indexOf(item);if(i<0)return false;api.removeAt(i);return true;},indexOf:item=>slots.indexOf(item),
 insert(i,item){index(i,true);const tick=item!==null?now():null;slots.splice(i,0,item);if(item!==null){updateIndex(null,item);lastTick=tick;onSlotChanged?.({inventory:api,index:i,before:null,after:item});}},removeAt(i){index(i);const before=slots[i],tick=before!==null?now():null;slots.splice(i,1);if(before!==null){updateIndex(before,null);lastTick=tick;onSlotChanged?.({inventory:api,index:i,before,after:null});}},toArray:()=>[...slots],[Symbol.iterator]:()=>slots[Symbol.iterator]()};return Object.freeze(api);
}
