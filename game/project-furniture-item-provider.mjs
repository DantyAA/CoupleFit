/** A projection of real room furniture kinds, not a second placed-world ledger.
 * Inject existing building names/material recipes; no building-store import cycle. */
import {INTERIOR_CATALOG} from './interior-layout.mjs';
import {KITCHEN_STATIONS} from './interior-kitchen-stations.mjs';
import {createFurnitureDataDefinition} from './ported/items/furniture-data-definition.mjs';
import {serializeItemInstance} from './ported/items/item.mjs';
const copy=x=>structuredClone(x),local=id=>typeof id==='string'&&id.startsWith('(F)')?id.slice(3):id;
const fail=code=>{const e=new Error(code);e.code=code;throw e;};
export function createProjectFurnitureItemProvider({catalog=INTERIOR_CATALOG,names={},buildingCatalog={},materialRecipes={},renderProviders={}}={}){
 const keys=Object.keys(catalog),has=id=>typeof local(id)==='string'&&Object.hasOwn(catalog,local(id));
 const name=id=>names[id]??KITCHEN_STATIONS[id]?.name??buildingCatalog[id]?.name??id;
 const availabilityForItemId=id=>has(id)?{price:false,texture:false,sourceRotationData:false,sourceFurnitureType:false,existingRoomKind:true,instancePlacement:false,materialCost:Object.hasOwn(materialRecipes,local(id))}:null;
 const dataForItemId=id=>{if(!has(id))return null;const key=local(id),spec=catalog[key];return{kind:key,name:name(key),width:spec.width,height:spec.height,layer:spec.layer,seats:spec.seats??0,surfaceSlots:spec.slots??0,materialCost:Object.hasOwn(materialRecipes,key)?copy(materialRecipes[key]):null};};
 const createItem=id=>{if(!has(id))return null;const key=local(id),spec=dataForItemId(key);return serializeItemInstance({itemId:`(F)${key}`,qualifiedItemId:`(F)${key}`,typeId:'(F)',count:1,quality:0,objectType:false,runtimeType:'Furniture',maxStack:1,category:-24,name:spec.name,displayName:spec.name,furnitureKind:key,projectFurniture:{width:spec.width,height:spec.height,layer:spec.layer,seats:spec.seats,surfaceSlots:spec.surfaceSlots}});};
 const definition=createFurnitureDataDefinition({...renderProviders,getDataSheet:()=>Object.fromEntries(keys.map(key=>[key,catalog[key]])),getProjectData:key=>{const data=dataForItemId(key);return data?{spriteIndex:-1,textureName:null,internalName:data.name,displayName:data.name,description:null,category:-24,objectType:null,rawData:data,isErrorItem:false,excludeFromRandomSale:false}:null;},createFurnitureInstance:id=>createItem(id),getDefaultSourceRect:renderProviders.getDefaultSourceRect});
 return Object.freeze({definition,dataForItemId,createItem,availabilityForItemId,listItems:()=>keys.map(key=>({itemId:`(F)${key}`,localItemId:key,typeId:'(F)'})),salePrice(){fail('PROJECT_FURNITURE_SALE_PRICE_UNAVAILABLE');},excludeFromRandomSale(){fail('PROJECT_FURNITURE_RANDOM_SALE_POLICY_UNAVAILABLE');}});
}
