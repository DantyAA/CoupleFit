/** GameData.Buffs.BuffData; source data only, not an active player buff or asset license. */
import {shape} from '../machines/schema-helpers.mjs';
import {normalizeBuffAttributesData} from '../objects/buff-attributes-data.mjs';
export {normalizeBuffAttributesData,BUFF_ATTRIBUTES_DEFAULTS} from '../objects/buff-attributes-data.mjs';
export function normalizeBuffData(input={},options={}) {
  const data=shape(input,{
    DisplayName:null,Description:null,IsDebuff:false,GlowColor:null,Duration:0,MaxDuration:-1,
    IconTexture:null,IconSpriteIndex:0,Effects:null,ActionsOnApply:null,CustomFields:null,
  },{
    DisplayName:'string',Description:'string',IsDebuff:'bool',GlowColor:'string',Duration:'int',
    MaxDuration:'int',IconTexture:'string',IconSpriteIndex:'int',ActionsOnApply:'strings',CustomFields:'map',
  },options);
  if(data.Effects!==null)data.Effects=normalizeBuffAttributesData(data.Effects);
  return data;
}
