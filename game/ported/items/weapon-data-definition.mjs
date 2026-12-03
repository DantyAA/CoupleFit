/** WeaponDataDefinition.cs. Registry data and runtime weapon constructors are
 * host providers; schema defaults alone never create real combat or artwork. */
import {normalizeWeaponData} from '../data/weapons/weapon-data.mjs';
import {createParsedItemData} from './parsed-item-data.mjs';
import {createBaseItemDataDefinition} from './item-data-definition.mjs';
export class WeaponDefinitionError extends Error{constructor(code){super(code);this.name='WeaponDefinitionError';this.code=code;}}
const fail=code=>{throw new WeaponDefinitionError(code);};
const int32=n=>Number.isInteger(n)&&n>=-2147483648&&n<=2147483647;
function parseInt32(raw){if(typeof raw!=='string'||!/^\s*[+-]?\d+\s*$/.test(raw))return null;const n=Number(raw);return int32(n)?n===0?0:n:null;}
/** Shared tiny source geometry used by weapon and boots definitions. Source
 * Game1 formula divides the pixel product, not a rounded tile-column count. */
export function source16PixelItemRect(data,texture,index){if(!data)fail('ITEM_PARSED_DATA_REQUIRED');if(!texture)fail('ITEM_TEXTURE_REQUIRED');const width=texture.width??texture.Width;if(!Number.isInteger(width)||width<=0||!int32(index)||!int32(index*16))fail('ITEM_ATLAS_GEOMETRY_INVALID');const x=index*16%width,y=Math.trunc(index*16/width)*16;return{x:x===0?0:x,y:y===0?0:y,width:16,height:16};}
export function legacyDefinitionSpriteIndex(itemId,fields,overrideField){const override=parseInt32(fields?.[overrideField]);return override!==null&&override> -1?override:parseInt32(itemId)??-1;}
export const sourceWeaponIsScythe=id=>['47','53','66','(W)47','(W)53','(W)66'].includes(id);
function sheetEntries(options){const entries=typeof options.getWeaponData==='function'?options.getWeaponData():options.entries??{};if(entries instanceof Map)return entries;if(!entries||typeof entries!=='object'||Array.isArray(entries))fail('WEAPON_DATA_PROVIDER_INVALID');return new Map(Object.entries(entries));}
function text(raw,options){if(raw===null||raw===undefined)return null;if(typeof raw!=='string')fail('WEAPON_TOKEN_TEXT_INVALID');if(typeof options.parseText==='function')return options.parseText(raw);if(raw.includes('['))fail('WEAPON_TOKEN_PARSER_PROVIDER_REQUIRED');return raw;}
export function createWeaponDataDefinition(options={}){let definition;
 const getRawData=id=>{if(id===null||id===undefined)return null;const raw=sheetEntries(options).get(id);return raw===null||raw===undefined?null:normalizeWeaponData(raw);};
 const base=createBaseItemDataDefinition({identifier:'(W)',standardDescriptor:'W',getAllIds:()=>[...sheetEntries(options).keys()],exists:id=>id!==null&&id!==undefined&&sheetEntries(options).has(id),getData(itemId){const raw=getRawData(itemId);if(!raw)return null;const scythe=(options.isScythe??sourceWeaponIsScythe)('(W)'+itemId);return createParsedItemData({itemType:definition,itemId,spriteIndex:raw.SpriteIndex,textureName:raw.Texture,internalName:raw.Name,displayName:text(raw.DisplayName,options),description:text(raw.Description,options),category:scythe?-99:-98,objectType:null,rawData:raw},options);},getSourceRect:source16PixelItemRect,createItem(data){if(!data)fail('WEAPON_PARSED_DATA_REQUIRED');const id=data.itemId??data.ItemId,slingshot=['32','33','34'].includes(id),factory=slingshot?options.createSlingshot:options.createMeleeWeapon;if(typeof factory!=='function')fail(slingshot?'SLINGSHOT_INSTANCE_PROVIDER_REQUIRED':'MELEE_WEAPON_INSTANCE_PROVIDER_REQUIRED');return factory(id,data);}},options);
 const getErrorData=id=>createParsedItemData({...base.getErrorData(id),itemType:definition},options);
 definition=Object.freeze({...base,getErrorData,GetErrorData:getErrorData,getRawData,GetRawData:getRawData,getSpriteIndex:(itemId,fields)=>legacyDefinitionSpriteIndex(itemId,fields,15),GetSpriteIndex:(itemId,fields)=>legacyDefinitionSpriteIndex(itemId,fields,15)});return definition;
}
