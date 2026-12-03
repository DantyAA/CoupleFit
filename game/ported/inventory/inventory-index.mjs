/** InventoryIndex.cs Map adapter. Values retain item identity; this isn't an
 * inventory copy. Mutable list changes affect only this index, like source. */
const fail=code=>{const e=new Error(code);e.code=code;throw e;};
const keyRequired=key=>{if(key===null||key===undefined)fail('INVENTORY_INDEX_KEY_REQUIRED');};
export function createInventoryIndex(addImpl,removeImpl){if(typeof addImpl!=='function'||typeof removeImpl!=='function')fail('INVENTORY_INDEX_DELEGATE_REQUIRED');const index=new Map();const api={
 countKeys:()=>index.size,countItems:()=>[...index.values()].reduce((n,items)=>n+items.length,0),contains:key=>key!==null&&key!==undefined&&index.has(key),
 tryGet(key){const list=api.tryGetMutable(key);return list===null?null:new Proxy(list,{set(){fail('INVENTORY_INDEX_READ_ONLY');},deleteProperty(){fail('INVENTORY_INDEX_READ_ONLY');}});},
 tryGetMutable:key=>key===null||key===undefined?null:index.get(key)??null,
 add(item){if(item!==null)addImpl(api,item);},addWithKey(key,item){keyRequired(key);if(item===null)return;if(!index.has(key))index.set(key,[]);index.get(key).push(item);},
 remove(item){if(item!==null)removeImpl(api,item);},removeKey(key){keyRequired(key);index.delete(key);},removeItem(key,item){keyRequired(key);if(item===null)return;const list=index.get(key);if(!list)return;const position=list.indexOf(item);if(position>=0)list.splice(position,1);if(list.length===0)index.delete(key);}
 };return Object.freeze(api);}
export function inventoryIndexById(items,qualifiedItemId){if(!items||typeof items[Symbol.iterator]!=='function'||typeof qualifiedItemId!=='function')fail('INVENTORY_INDEX_ID_PROVIDER_REQUIRED');const index=createInventoryIndex((self,item)=>self.addWithKey(qualifiedItemId(item),item),(self,item)=>self.removeItem(qualifiedItemId(item),item));for(const item of items)index.add(item);return index;}
