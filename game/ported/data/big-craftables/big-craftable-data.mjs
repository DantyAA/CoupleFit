import {shape} from '../machines/schema-helpers.mjs';
/** BigCraftableData CLR defaults; nullable Texture is not an installed atlas. */
export const BIG_CRAFTABLE_DATA_DEFAULTS=Object.freeze({Name:null,DisplayName:null,Description:null,Price:0,Fragility:0,CanBePlacedOutdoors:true,CanBePlacedIndoors:true,IsLamp:false,Texture:null,SpriteIndex:0,ContextTags:null,CustomFields:null});
export function normalizeBigCraftableData(input={}){return shape(input,BIG_CRAFTABLE_DATA_DEFAULTS,{Name:'string',DisplayName:'string',Description:'string',Price:'int',Fragility:'int',CanBePlacedOutdoors:'bool',CanBePlacedIndoors:'bool',IsLamp:'bool',Texture:'string',SpriteIndex:'int',ContextTags:'strings',CustomFields:'map'});}
