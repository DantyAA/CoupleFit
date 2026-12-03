/** BootsDataDefinition.cs. Data/Boots slash records and Boots constructors are
 * supplied by the host. An empty provider registers no imaginary equipment. */
import {createParsedItemData} from './parsed-item-data.mjs';
import {createBaseItemDataDefinition} from './item-data-definition.mjs';
import {source16PixelItemRect,legacyDefinitionSpriteIndex} from './weapon-data-definition.mjs';
export class BootsDefinitionError extends Error{constructor(code){super(code);this.name='BootsDefinitionError';this.code=code;}}
const fail=code=>{throw new BootsDefinitionError(code);};
export function createBootsDataDefinition(options={}){let definition;
 const getDataSheet=()=>{const sheet=typeof options.getBootsData==='function'?options.getBootsData():options.entries??{};if(sheet instanceof Map)return sheet;if(!sheet||typeof sheet!=='object'||Array.isArray(sheet))fail('BOOTS_DATA_PROVIDER_INVALID');return new Map(Object.entries(sheet));};
 const getRawData=id=>{if(id===null||id===undefined)return null;const raw=getDataSheet().get(id);if(raw===null||raw===undefined)return null;if(typeof raw!=='string')fail('BOOTS_SLASH_RECORD_REQUIRED');return raw.split('/');};
 // ArgUtility.Get allowBlank=true returns raw strings, including whitespace/empty.
 const field=(fields,index)=>typeof fields[index]==='string'?fields[index]:null;
 const base=createBaseItemDataDefinition({identifier:'(B)',standardDescriptor:'B',getAllIds:()=>[...getDataSheet().keys()],exists:id=>id!==null&&id!==undefined&&getDataSheet().has(id),getData(itemId){const fields=getRawData(itemId);if(!fields)return null;return createParsedItemData({itemType:definition,itemId,spriteIndex:legacyDefinitionSpriteIndex(itemId,fields,8),textureName:field(fields,9)??'Maps\\springobjects',internalName:field(fields,0),displayName:field(fields,6),description:field(fields,1),category:-97,objectType:null,rawData:fields},options);},getSourceRect:source16PixelItemRect,createItem(data){if(!data)fail('BOOTS_PARSED_DATA_REQUIRED');if(typeof options.createBoots!=='function')fail('BOOTS_INSTANCE_PROVIDER_REQUIRED');return options.createBoots(data.itemId??data.ItemId,data);}},options);
 const getErrorData=id=>createParsedItemData({...base.getErrorData(id),itemType:definition},options);
 definition=Object.freeze({...base,getErrorData,GetErrorData:getErrorData,getDataSheet,GetDataSheet:getDataSheet,getRawData,GetRawData:getRawData,getSpriteIndex:(itemId,fields)=>legacyDefinitionSpriteIndex(itemId,fields,8),GetSpriteIndex:(itemId,fields)=>legacyDefinitionSpriteIndex(itemId,fields,8)});return definition;
}
