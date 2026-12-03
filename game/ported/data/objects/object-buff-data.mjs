import {shape} from '../machines/schema-helpers.mjs';
import {normalizeBuffAttributesData} from './buff-attributes-data.mjs';
export const OBJECT_BUFF_DEFAULTS=Object.freeze({Id:null,BuffId:null,IconTexture:null,IconSpriteIndex:0,Duration:0,IsDebuff:false,GlowColor:null,CustomAttributes:null,CustomFields:null});
export function normalizeObjectBuffData(input={}){const d=shape(input,OBJECT_BUFF_DEFAULTS,{Id:'string',BuffId:'string',IconTexture:'string',IconSpriteIndex:'int',Duration:'int',IsDebuff:'bool',GlowColor:'string',CustomFields:'map'});d.CustomAttributes=d.CustomAttributes===null?null:normalizeBuffAttributesData(d.CustomAttributes);return d;}
export const objectBuffId=data=>data.Id??data.BuffId;
