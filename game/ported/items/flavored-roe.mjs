/** ObjectDataDefinition.cs:121–141,248–262 flavored Roe factories.
 * No catalog, fish prices, wallet, RNG, storage or machine mutation is invented.
 * All results use the existing flat Item instance contract. */
import {assertItemInstance,cloneItemInstance,itemTypeId,qualifiedItemId,unqualifiedItemId,sourceItemRuntimeClass} from './item.mjs';
export class FlavoredRoeError extends Error{constructor(code){super(code);this.name='FlavoredRoeError';this.code=code;}}
const fail=code=>{throw new FlavoredRoeError(code);};
const int32=n=>Number.isInteger(n)&&n>=-2147483648&&n<=2147483647;
const copy=x=>structuredClone(x);
function object(item){assertItemInstance(item);if(itemTypeId(item)!=='(O)'||item.bigCraftable)fail('ROE_OBJECT_INGREDIENT_REQUIRED');return item;}
function color(value){if(value===null||value===undefined)return null;let rgba;if(Array.isArray(value)&&[3,4].includes(value.length))rgba=[...value.slice(0,3),value[3]??255];else if(typeof value==='object'&&!Array.isArray(value)&&['r','g','b'].every(k=>Object.hasOwn(value,k)))rgba=[value.r,value.g,value.b,value.a??255];else fail('ROE_COLOR_PROVIDER_INVALID');if(!rgba.every(v=>Number.isInteger(v)&&v>=0&&v<=255))fail('ROE_COLOR_PROVIDER_INVALID');return rgba;}
function price(item,options){const n=Object.hasOwn(item,'price')?item.price:typeof options.priceForItem==='function'?options.priceForItem(cloneItemInstance(item)):undefined;if(!int32(n))fail('ROE_PRICE_PROVIDER_REQUIRED');return n;}
function checkedPrice(n){if(!int32(n))fail('ROE_PRICE_OVERFLOW');return n;}
function internalName(item){const n=item.internalName??item.name??item.baseName;if(typeof n!=='string'||!n)fail('ROE_FISH_INTERNAL_NAME_REQUIRED');return n;}
function localId(id){if(typeof id!=='string'||!id.trim())fail('ROE_ITEM_ID_REQUIRED');return id.startsWith('(O)')?id.slice(3):id;}
function fresh(id,options){if(typeof options.createItem!=='function')fail('ROE_ITEM_TEMPLATE_PROVIDER_REQUIRED');const item=options.createItem(id);if(!item)fail('ROE_ITEM_TEMPLATE_UNAVAILABLE');const result=cloneItemInstance(object(item));if(unqualifiedItemId(result)!==localId(id))fail('ROE_ITEM_TEMPLATE_ID_MISMATCH');result.count=1;result.quality=0;return result;}
/** TailoringMenu.GetDyeColor:646–662. Source tag→palette resolution is a host
 * provider; absent tag color genuinely falls back to Orange in the factories. */
export function sourceRoeDyeColor(item,{getColorFromTags,getDyeColor}={}){if(!item)return null;object(item);if(qualifiedItemId(item)==='(O)74')return[255,255,255,255];if(sourceItemRuntimeClass(item)==='ColoredObject')return color(item.color);const provider=getColorFromTags??getDyeColor;return typeof provider==='function'?color(provider(cloneItemInstance(item))):null;}
function finish(item,{name,preserve,parent,color:rgba,price:amount},options){item.runtimeType='ColoredObject';item.color=copy(rgba);item.name=name;item.internalName=name;item.preserve=preserve;item.preservedParentSheetIndex=parent;item.price=checkedPrice(amount);item.displayName=typeof options.displayNameForItem==='function'?options.displayNameForItem(copy(item)):name;if(typeof item.displayName!=='string')fail('ROE_DISPLAY_NAME_PROVIDER_INVALID');return assertItemInstance(item);}
/** Fresh output quality is 0 even for iridium fish. Machine CopyQuality is a
 * later, explicit MachineItemOutput step, not part of this source factory. */
export function createFlavoredRoe(ingredient,options={}){if(!ingredient)fail('ROE_INGREDIENT_REQUIRED');object(ingredient);const roe=fresh(options.roeItemId??'812',options),fishPrice=price(ingredient,options),basePrice=price(roe,options);const rgba=qualifiedItemId(ingredient)==='(O)698'?[61,55,42,255]:sourceRoeDyeColor(ingredient,options)??[255,165,0,255];return finish(roe,{name:internalName(ingredient)+' Roe',preserve:'Roe',parent:unqualifiedItemId(ingredient),color:rgba,price:basePrice+Math.trunc(fishPrice/2)},options);}
/** Passing a fish first creates Roe; passing the configured actual Roe ID
 * preserves its existing fish flavor/color/instance price before doubling. */
export function createFlavoredAgedRoe(ingredient,options={}){if(!ingredient)fail('ROE_INGREDIENT_REQUIRED');object(ingredient);const roeId=localId(options.roeItemId??'812'),roe=unqualifiedItemId(ingredient)===roeId?cloneItemInstance(ingredient):createFlavoredRoe(ingredient,options);const aged=fresh(options.agedRoeItemId??'447',options),parent=roe.preservedParentSheetIndex??null;if(parent!==null&&typeof parent!=='string')fail('ROE_FLAVOR_PARENT_INVALID');return finish(aged,{name:'Aged '+internalName(roe),preserve:'AgedRoe',parent,color:sourceRoeDyeColor(roe,options)??[255,165,0,255],price:price(roe,options)*2},options);}
/** Narrow factory adapter for the already implemented FLAVORED_ITEM resolver.
 * Other preserve kinds remain the host's responsibility, never fake fallbacks. */
export function createRoeFlavoredItem(type,ingredient,options={}){if(type==='Roe')return createFlavoredRoe(ingredient,options);if(type==='AgedRoe')return createFlavoredAgedRoe(ingredient,options);fail('ROE_FLAVOR_TYPE_UNSUPPORTED');}
