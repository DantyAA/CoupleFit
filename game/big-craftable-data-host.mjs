/** Existing project workshop stations only: no source-game data/art/economy. */
import {WORKSHOP_STATIONS} from './workshop-catalog.mjs';
import {WORKBENCH_CRAFTABLES} from './workbench-catalog.mjs';
import {normalizeBigCraftableData} from './ported/data/big-craftables/big-craftable-data.mjs';
import {createCatalogQueryResolvers} from './ported/items/catalog-query-resolvers.mjs';
const clone=x=>structuredClone(x),keyOf=id=>typeof id==='string'?id.replace(/^\(BC\)/,''):null;
const fail=code=>{const e=new Error(code);e.code=code;throw e;};
export function createBigCraftableDataRegistry(){
 const catalog=Object.fromEntries(Object.entries(WORKSHOP_STATIONS).map(([id,station])=>[id,normalizeBigCraftableData({Name:station.name,DisplayName:station.name,CustomFields:{'couplefit.origin':'WORKSHOP_STATIONS','couplefit.priceAvailable':'false','couplefit.atlasAvailable':'false','couplefit.physicalPlacementAvailable':'false'}})]));
 for(const[id,entry]of Object.entries(WORKBENCH_CRAFTABLES))catalog[id]=normalizeBigCraftableData({Name:entry.name,DisplayName:entry.name,CustomFields:{'couplefit.origin':'WORKBENCH_CRAFTABLES','couplefit.priceAvailable':'false','couplefit.atlasAvailable':'false','couplefit.physicalPlacementAvailable':String(entry.physicalPlacement)}});
 const has=id=>typeof keyOf(id)==='string'&&Object.hasOwn(catalog,keyOf(id));
 function dataForItemId(id){return has(id)?clone(catalog[keyOf(id)]):null;}
 function createItem(id){if(!has(id))return null;const key=keyOf(id),data=catalog[key];return{itemId:`(BC)${key}`,qualifiedItemId:`(BC)${key}`,typeId:'(BC)',count:1,quality:0,objectType:true,bigCraftable:true,maxStack:999,name:data.Name,displayName:data.DisplayName};}
 const listItems=()=>Object.keys(catalog).map(id=>({itemId:`(BC)${id}`,typeId:'(BC)',localItemId:id}));
 return Object.freeze({dataForItemId,createItem,listItems,availabilityForItemId:id=>has(id)?{price:false,texture:false,physicalPlacement:WORKBENCH_CRAFTABLES[keyOf(id)]?.physicalPlacement===true}:null});
}
/** Merge real O/BC providers through the existing query implementation. Missing
 * BC pricing/random-sale policy refuses the respective optional query mode. */
export function createWorkshopCatalogQueries(objects,craftables){
 return createCatalogQueryResolvers({listItems:()=>[...objects.listItems(),...craftables.listItems()],createItem:id=>id.startsWith('(BC)')?craftables.createItem(id):objects.createItem(id),salePrice:item=>{if(item.bigCraftable)fail('BIG_CRAFTABLE_SALE_PRICE_UNAVAILABLE');return objects.availabilityForItemId(item.itemId)?.price?objects.salePrice(item):null;},excludeFromRandomSale:item=>{if(item.typeId==='(BC)')fail('BIG_CRAFTABLE_RANDOM_SALE_POLICY_UNAVAILABLE');return objects.excludeFromRandomSale(item);}});
}
