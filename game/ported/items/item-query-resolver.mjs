/** Portable ItemQueryResolver ISpawnItemData path. Registry, queries, conditions
 * and both RNG streams are explicit; this module neither invents nor saves items. */
import {normalizeGenericSpawnItemData} from '../data/wild-trees/generic-spawn-item-data.mjs';
import {applyQuantityModifiers} from '../data/wild-trees/quantity-modifier.mjs';
export class ItemQueryError extends Error{constructor(code){super(code);this.code=code;}}
const fail=c=>{throw new ItemQueryError(c);},copy=x=>JSON.parse(JSON.stringify(x));
function random(rng){if(typeof rng!=='function')fail('ITEM_QUERY_RANDOM_REQUIRED');const r=rng();if(!Number.isFinite(r)||r<0||r>=1)fail('INVALID_ITEM_QUERY_RANDOM');return r;}
function pick(list,rng){return list.length?list[Math.floor(random(rng)*list.length)]:null;}
function condition(query,item,ctx){if(!query)return true;if(typeof ctx.checkCondition!=='function')fail('ITEM_QUERY_CONDITION_REQUIRED');const result=ctx.checkCondition(query,{item,inputItem:ctx.inputItem??null});if(typeof result!=='boolean')fail('INVALID_ITEM_QUERY_CONDITION');return result;}
export function applySpawnItemFields(item,input,ctx={}){
 if(item===null)return null;const d=normalizeGenericSpawnItemData(input,{preserveUnknown:true}),next=copy(item);
 if(typeof next.itemId!=='string'||!Number.isSafeInteger(next.count)||next.count<1||!Number.isInteger(next.quality))fail('INVALID_QUERY_ITEM');
 if(next.ringType&&d.IsRecipe){if(typeof ctx.ringToRecipe!=='function')fail('ITEM_QUERY_RING_RECIPE_ADAPTER_REQUIRED');return applySpawnItemFields(ctx.ringToRecipe(next),{...d,IsRecipe:true},ctx);}
 const mods=(v,list,mode)=>applyQuantityModifiers(v,list,mode,{rng:ctx.rng,checkCondition:q=>condition(q,next,ctx)});
 let stack=1;if(!d.IsRecipe){if(d.MinStack===-1&&d.MaxStack===-1)stack=next.count;else if(d.MaxStack>1){const min=Math.max(1,d.MinStack),max=Math.max(min,d.MaxStack);stack=min+Math.floor(random(ctx.rng)*(max-min+1));
  }else if(d.MinStack>1)stack=d.MinStack;stack=Math.trunc(mods(stack,d.StackModifiers,d.StackModifierMode));}
 let quality=Math.trunc(mods(d.Quality>=0?d.Quality:next.quality,d.QualityModifiers,d.QualityModifierMode));
 if(!Number.isFinite(stack)||!Number.isFinite(quality))fail('NONFINITE_ITEM_FIELDS');
 if(d.IsRecipe)next.isRecipe=true;
 if(stack> -1&&stack!==next.count){const max=next.maxStack;if(!Number.isSafeInteger(max)||max<1)fail('ITEM_QUERY_STACK_LIMIT_REQUIRED');next.count=Math.max(1,Math.min(stack,max));}
 if(quality>=0&&quality!==next.quality){next.quality=Math.min(4,Math.max(0,quality));if(next.quality===3)next.quality=4;}
 if(d.ModData&&Object.keys(d.ModData).length)next.modData={...next.modData,...d.ModData};
 if(next.objectType!==false){if(d.ObjectInternalName!==null)next.internalName=d.ObjectInternalName;if(d.ObjectDisplayName!==null)next.displayNameFormat=d.ObjectDisplayName;}
 else if(next.toolType&&d.ToolUpgradeLevel> -1&&d.ToolUpgradeLevel!==next.upgradeLevel)next.upgradeLevel=d.ToolUpgradeLevel;
 return next;
}
/** Source TryResolveRandomItem(ISpawnItemData). Literal IDs intentionally skip
 * PerItemCondition/MaxItems as the source literal branch returns early. */
export function resolveSpawnItem(input,ctx={}){
 const d=normalizeGenericSpawnItemData(input,{preserveUnknown:true}),avoid=new Set(ctx.avoidItemIds??[]);let id=d.ItemId;
 if(d.RandomItemId?.length){const pool=ctx.avoidItemIds?d.RandomItemId.filter(x=>!avoid.has(x)):d.RandomItemId;if(!pool.length)return null;id=pick(pool,ctx.rng);}
 if(ctx.formatItemId)id=ctx.formatItemId(id);if(typeof id!=='string'||!id.trim())fail('ITEM_QUERY_ID_REQUIRED');
 const split=id.indexOf(' '),key=split<0?id:id.slice(0,split),args=split<0?'':id.slice(split+1),resolver=ctx.queryResolvers?.[key];let selected;
 if(resolver){const seen=new Set();let items=resolver(args,{...ctx,queryString:id});if(!Array.isArray(items))fail('INVALID_QUERY_RESULTS');items=items.filter(item=>{if(!item||avoid.has(item.itemId))return false;if(ctx.avoidRepeat){if(seen.has(item.itemId))return false;seen.add(item.itemId);}return condition(d.PerItemCondition,item,ctx);}).filter(item=>item.isItem!==false);selected=pick(items,ctx.selectionRng??ctx.rng);if(d.MaxItems!==null&&d.MaxItems<=0)return null;}
 else{if(typeof ctx.createItem!=='function')fail('ITEM_QUERY_REGISTRY_REQUIRED');selected=ctx.createItem(id);if(selected&&avoid.has(selected.itemId))return null;}
 return selected?applySpawnItemFields(selected,d,ctx):null;
}
