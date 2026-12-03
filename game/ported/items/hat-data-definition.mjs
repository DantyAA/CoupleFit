/** HatDataDefinition.cs. Slash data and Hat runtime construction are explicit
 * providers; default sheet is empty and a source asset path isn't installed art. */
import {createParsedItemData} from './parsed-item-data.mjs';
import {createBaseItemDataDefinition} from './item-data-definition.mjs';
import {legacyDefinitionSpriteIndex} from './weapon-data-definition.mjs';
export class HatDefinitionError extends Error{constructor(code){super(code);this.name='HatDefinitionError';this.code=code;}}
const fail=code=>{throw new HatDefinitionError(code);},int32=n=>Number.isInteger(n)&&n>=-2147483648&&n<=2147483647;
export function hatItemSourceRect(data,texture,spriteIndex){if(!data)fail('HAT_PARSED_DATA_REQUIRED');if(!texture)fail('HAT_TEXTURE_REQUIRED');const width=texture.width??texture.Width;if(!Number.isInteger(width)||width<=0||!int32(spriteIndex)||!int32(spriteIndex*20))fail('HAT_ATLAS_GEOMETRY_INVALID');const x=spriteIndex*20%width,y=Math.trunc(spriteIndex*20/width)*80;return{x:x===0?0:x,y:y===0?0:y,width:20,height:20};}
export function createHatDataDefinition(options={}){let definition;
 const getDataSheet=()=>{const data=typeof options.getHatData==='function'?options.getHatData():options.entries??{};if(data instanceof Map)return data;if(!data||typeof data!=='object'||Array.isArray(data))fail('HAT_DATA_PROVIDER_INVALID');return new Map(Object.entries(data));};
 const getRawData=id=>{if(id===null||id===undefined)return null;const data=getDataSheet().get(id);if(data===null||data===undefined)return null;if(typeof data!=='string')fail('HAT_SLASH_RECORD_REQUIRED');return data.split('/');};
 const field=(fields,index)=>typeof fields[index]==='string'?fields[index]:null;
 const getSpriteIndex=(id,fields)=>legacyDefinitionSpriteIndex(id,fields,6);
 const base=createBaseItemDataDefinition({identifier:'(H)',standardDescriptor:'H',getAllIds:()=>[...getDataSheet().keys()],exists:id=>id!==null&&id!==undefined&&getDataSheet().has(id),getData:id=>{const fields=getRawData(id);if(!fields)return null;return createParsedItemData({itemType:definition,itemId:id,spriteIndex:getSpriteIndex(id,fields),textureName:field(fields,7)??'Characters\\Farmer\\hats',internalName:field(fields,0),displayName:field(fields,5),description:field(fields,1),category:-95,objectType:null,rawData:fields},options);},getSourceRect:hatItemSourceRect,createItem:data=>{if(!data)fail('HAT_PARSED_DATA_REQUIRED');if(typeof options.createHat!=='function')fail('HAT_INSTANCE_PROVIDER_REQUIRED');return options.createHat(data.itemId??data.ItemId,data);}},options);
 const getErrorData=id=>createParsedItemData({...base.getErrorData(id),itemType:definition},options);
 definition=Object.freeze({...base,getErrorData,GetErrorData:getErrorData,getDataSheet,GetDataSheet:getDataSheet,getRawData,GetRawData:getRawData,getSpriteIndex,GetSpriteIndex:getSpriteIndex});return definition;
}
