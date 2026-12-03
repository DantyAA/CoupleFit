/** GenericTool.cs adds only GetOneNew. Its behavior belongs to a real external
 * host (e.g. source Tool trash-can claim), not a fabricated usable farm tool. */
import {createSourceTool,copySourceToolFrom,sourceToolClaimPlan,sourceToolPurchasePlan} from './tool.mjs';
import {sourceItemBaseCopy,qualifiedItemId} from '../items/item.mjs';
export function createSourceGenericTool(){return{...createSourceTool({type:'genericTool',baseName:null,upgradeLevel:0,parentTileIndex:0,menuIndex:0}),itemId:'GenericTool',qualifiedItemId:'(T)GenericTool',runtimeType:'GenericTool',count:1,quality:0,modData:{},objectType:false,toolType:true,maxStack:1,requiresExternalBehavior:true,renderable:false};}
export const newSourceGenericToolCopy=()=>createSourceGenericTool();
export function getOneSourceGenericTool(source){const item=sourceItemBaseCopy(source,newSourceGenericToolCopy()),result=copySourceToolFrom(source,item);return{...result,tool:{...result.tool,qualifiedItemId:qualifiedItemId(result.tool)},requiresBaseItemCopy:false};}
export const sourceGenericToolClaimPlan=tool=>sourceToolClaimPlan(tool);
export const sourceGenericToolPurchasePlan=(tool,context)=>sourceToolPurchasePlan(tool,context);
