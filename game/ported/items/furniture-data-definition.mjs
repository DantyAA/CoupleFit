/** FurnitureDataDefinition.cs: source raw rows or an explicit project metadata
 * provider. No original atlas, furniture table or world instance is fabricated. */
import {createBaseItemDataDefinition} from './item-data-definition.mjs';
import {createParsedItemData} from './parsed-item-data.mjs';
const fail=code=>{const e=new Error(code);e.code=code;throw e;};
const int32=s=>typeof s==='string'&&/^\s*[+-]?\d+\s*$/.test(s)&&Number(s)>=-2147483648&&Number(s)<=2147483647?Number(s):null;
export function furnitureSpriteIndex(itemId,fields){const override=int32(fields?.[8]);return override!==null&&override>-1?override:int32(itemId)??-1;}
export function createFurnitureDataDefinition({getDataSheet,getProjectData,createFurnitureInstance,getDefaultSourceRect,parseText,...providers}={}){
 if(typeof getDataSheet!=='function')fail('FURNITURE_DATA_PROVIDER_REQUIRED');let definition;
 const sheet=()=>{const data=getDataSheet();if(!data||typeof data!=='object'||Array.isArray(data))fail('FURNITURE_DATA_SHEET_REQUIRED');return data;};
 const raw=id=>{if(id===null||!Object.hasOwn(sheet(),id))return null;const value=sheet()[id];if(typeof value!=='string')fail('FURNITURE_RAW_ROW_REQUIRED');return value.split('/');};
 definition=createBaseItemDataDefinition({identifier:'(F)',standardDescriptor:'F',getAllIds:()=>Object.keys(sheet()),exists:id=>id!==null&&Object.hasOwn(sheet(),id),getData(id){if(id===null||!Object.hasOwn(sheet(),id))return null;if(getProjectData){const project=getProjectData(id);if(!project)return null;return createParsedItemData({itemType:definition,itemId:id,...project},providers);}const fields=raw(id);if(typeof parseText!=='function')fail('FURNITURE_TOKEN_PROVIDER_REQUIRED');return createParsedItemData({itemType:definition,itemId:id,spriteIndex:furnitureSpriteIndex(id,fields),textureName:fields[9]?.trim()?fields[9]:'TileSheets\\furniture',internalName:fields[0]??null,displayName:parseText(fields[7]??null),description:null,category:-24,objectType:null,rawData:fields,isErrorItem:false,excludeFromRandomSale:fields[10]?.toLowerCase()==='true'},providers);},getSourceRect(data,texture){if(data===null||texture===null)fail('FURNITURE_SOURCE_RECT_ARGUMENT_REQUIRED');if(typeof getDefaultSourceRect!=='function')fail('FURNITURE_SOURCE_RECT_PROVIDER_REQUIRED');return getDefaultSourceRect(data.itemId,texture);},createItem(data){if(data===null)fail('FURNITURE_CREATE_DATA_REQUIRED');if(typeof createFurnitureInstance!=='function')fail('FURNITURE_INSTANCE_PROVIDER_REQUIRED');return createFurnitureInstance(data.itemId,{x:0,y:0});}},providers);
 return definition;
}
