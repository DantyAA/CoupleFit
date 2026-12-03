/** Source ItemQueryResolver string/registration layer, with injected registries. */
export const ItemQuerySearchMode=Object.freeze({All:0,AllOfTypeItem:1,FirstOfTypeItem:2,RandomOfTypeItem:3});
const fail=code=>{const e=new Error(code);e.code=code;throw e;};
function choose(items,rng){if(!items.length)return null;if(typeof rng!=='function')fail('ITEM_QUERY_RANDOM_REQUIRED');const r=rng();if(!Number.isFinite(r)||r<0||r>=1)fail('INVALID_ITEM_QUERY_RANDOM');return items[Math.floor(r*items.length)];}
export function createItemQueryRegistry(entries={}){
 const entriesByKey=new Map();const registry={register(key,resolver){if(typeof key!=='string'||!key.trim())fail('INVALID_QUERY_KEY');if(typeof resolver!=='function')fail('INVALID_QUERY_DELEGATE');if(entriesByKey.has(key.trim().toLowerCase()))fail('DUPLICATE_QUERY_KEY');entriesByKey.set(key.trim().toLowerCase(),resolver);return registry;},get(key){return entriesByKey.get(key.toLowerCase());}};
 for(const [key,resolver]of Object.entries(entries))registry.register(key,resolver);return registry;
}
function resolverFor(registry,key){if(registry?.get)return registry.get(key);const entry=Object.entries(registry??{}).find(([k])=>k.toLowerCase()===key.toLowerCase());return entry?.[1];}
/** Queries passed to delegates carry parentContext/queryString and a bounded
 * resolveChild helper, so recursive delegates cannot accidentally hide cycles. */
export function resolveItems(query,ctx={},options={}){
 const error=message=>{ctx.logError?.(query,message);return [];};if(typeof query!=='string'||!query.trim())return error('must specify an item ID or query');
 let current=ctx.parentContext;const path=[query],objects=new Set();while(current){if(objects.has(current))return error('detected circular reference in parent contexts');objects.add(current);if(path.includes(current.queryString))return error('detected circular reference in item queries: '+[...path,current.queryString].join(' -> '));path.push(current.queryString);current=current.parentContext;}
 const split=query.indexOf(' '),key=split<0?query:query.slice(0,split),args=split<0?'':query.slice(split+1),resolver=resolverFor(ctx.queryResolvers,key),avoid=new Set(options.avoidItemIds??ctx.avoidItemIds??[]);
 const next={...ctx,queryString:query};next.resolveChild=(child,opts={})=>resolveItems(child,{...ctx,parentContext:next},opts);
 if(!resolver){if(typeof ctx.createItem!=='function')fail('ITEM_QUERY_REGISTRY_REQUIRED');const item=ctx.createItem(query);return item&&!avoid.has(item.itemId)?[item]:[];}
 let items=resolver(args,next);if(!Array.isArray(items))fail('INVALID_QUERY_RESULTS');const seen=new Set();items=items.filter(item=>{if(!item||avoid.has(item.itemId))return false;if(options.avoidRepeat??ctx.avoidRepeat){if(seen.has(item.itemId))return false;seen.add(item.itemId);}if(options.perItemCondition){if(typeof ctx.checkCondition!=='function')fail('ITEM_QUERY_CONDITION_REQUIRED');const allowed=ctx.checkCondition(options.perItemCondition,{item,inputItem:ctx.inputItem??null});if(typeof allowed!=='boolean')fail('INVALID_ITEM_QUERY_CONDITION');return allowed;}return true;});
 const mode=typeof options.mode==='string'?ItemQuerySearchMode[options.mode]:options.mode??0;if(!Object.values(ItemQuerySearchMode).includes(mode))fail('INVALID_QUERY_SEARCH_MODE');
 if(mode!==0)items=items.filter(item=>item.isItem!==false);if(mode===2)items=items.slice(0,1);if(mode===3){const chosen=choose(items,ctx.selectionRng??ctx.rng);items=chosen?[chosen]:[];}
 if(options.maxItems!==undefined&&options.maxItems!==null){if(!Number.isInteger(options.maxItems))fail('INVALID_QUERY_MAX_ITEMS');items=items.slice(0,Math.max(0,options.maxItems));}return items;
}
