import {FISH} from './fishing-store.mjs';
/** Project-owned objects only. This registry is a live projection of existing
 * crop/workshop catalogs, not an imported original-game item/price dataset. */
import {CROPS} from './overworld-systems.mjs';
import {WORKSHOP_PRODUCTS,WORKSHOP_INGREDIENT_ATTRIBUTES} from './workshop-catalog.mjs';
import {MARKET_CATALOG} from './economy-rules.mjs';
import {EXPLORATION_ITEMS} from './exploration-rules.mjs';
import {normalizeObjectData} from './ported/data/objects/object-data.mjs';
import {createCatalogQueryResolvers} from './ported/items/catalog-query-resolvers.mjs';
const own=(o,k)=>Object.hasOwn(o,k),clone=x=>structuredClone(x),local=id=>typeof id==='string'&&id.startsWith('(O)')?id.slice(3):id;
export class ObjectDataHostError extends Error{constructor(code){super(code);this.name='ObjectDataHostError';this.code=code;}}
const fail=code=>{throw new ObjectDataHostError(code);};
/** Shape-valid unknown art remains null; SpriteIndex 0 is a source default,
 * not evidence of a valid atlas. Availability is outside source ObjectData. */
export function existingObjectDataCatalog(){const entries={};
 function add(id,name,sell,origin){const edibility=WORKSHOP_INGREDIENT_ATTRIBUTES[id]?.edibility,hasEdibility=Number.isInteger(edibility);const hasPrice=Number.isSafeInteger(sell)&&sell>=0;entries[id]={data:normalizeObjectData({Name:name,DisplayName:name,Price:hasPrice?sell:0,...(hasEdibility?{Edibility:edibility}:{}),Texture:null,CustomFields:{'couplefit.origin':origin,'couplefit.priceAvailable':String(hasPrice),'couplefit.atlasAvailable':'false'}}),availability:{price:hasPrice,texture:false,palette:false,category:false,edibility:hasEdibility}};}
 for(const [cropId,crop]of Object.entries(CROPS)){add(crop.produce,crop.name,MARKET_CATALOG[crop.produce]?.sell,'CROPS');add(crop.seed,`${crop.name}种子`,MARKET_CATALOG[crop.seed]?.sell,'CROPS.seed');}
 for(const [id,product]of Object.entries(WORKSHOP_PRODUCTS))add(id,product.name,product.sell,'WORKSHOP_PRODUCTS');
 for(const [id,fish]of Object.entries(FISH))if(!own(entries,id))add(id,fish.name,undefined,'FISH');
 for(const [id,material]of Object.entries(EXPLORATION_ITEMS))if(!own(entries,id))add(id,material.name,undefined,'EXPLORATION_ITEMS');return entries;
}
export function createObjectDataRegistry({entries=existingObjectDataCatalog(),maxStack=999}={}){
 if(!Number.isSafeInteger(maxStack)||maxStack<1||!entries||typeof entries!=='object'||Array.isArray(entries))fail('INVALID_OBJECT_REGISTRY');
 const catalog={};for(const [id,entry]of Object.entries(entries)){if(!/^[A-Za-z0-9:_-]+$/.test(id)||!entry?.availability||typeof entry.availability.price!=='boolean')fail('INVALID_OBJECT_REGISTRY_ENTRY');catalog[id]={data:normalizeObjectData(entry.data),availability:clone(entry.availability)};}
 function entry(id){const key=local(id);return typeof key==='string'&&own(catalog,key)?{key,...catalog[key]}:null;}
 function dataForItemId(id){const e=entry(id);return e?clone(e.data):null;}
 function createItem(id){const e=entry(id);if(!e)return null;const item={itemId:e.key,qualifiedItemId:`(O)${e.key}`,count:1,quality:0,objectType:true,maxStack,name:e.data.Name,displayName:e.data.DisplayName};if(e.availability.price)item.price=e.data.Price;if(e.availability.edibility)item.edibility=e.data.Edibility;return item;}
 function listItems(){return Object.keys(catalog).map(itemId=>({itemId,typeId:'(O)',localItemId:itemId}));}
 function salePrice(item){const e=entry(item?.itemId);if(!e?.availability.price)fail('OBJECT_SALE_PRICE_UNAVAILABLE');return e.data.Price;}
 function excludeFromRandomSale(item){const e=entry(item?.itemId);if(!e)fail('OBJECT_NOT_REGISTERED');return e.data.ExcludeFromRandomSale;}
 return Object.freeze({createItem,dataForItemId,listItems,salePrice,excludeFromRandomSale,availabilityForItemId:id=>{const e=entry(id);return e?clone(e.availability):null;},queryResolvers:()=>createCatalogQueryResolvers({listItems,createItem,salePrice:item=>{const e=entry(item?.itemId);return e?.availability.price?e.data.Price:null;},excludeFromRandomSale})});
}
