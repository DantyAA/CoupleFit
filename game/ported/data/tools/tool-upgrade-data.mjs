import {shape} from '../machines/schema-helpers.mjs';
export const TOOL_UPGRADE_DATA_DEFAULTS=Object.freeze({Condition:null,Price:-1,RequireToolId:null,TradeItemId:null,TradeItemAmount:1});
export function normalizeToolUpgradeData(input={}){return shape(input,TOOL_UPGRADE_DATA_DEFAULTS,{Condition:'string',Price:'int',RequireToolId:'string',TradeItemId:'string',TradeItemAmount:'int'});}
