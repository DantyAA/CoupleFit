/** Read-only projections of the four actually owned farm tools. Registering
 * this provider doesn't give inventory/equipment or alter farm.tools. */
import {createSourceErrorTool} from './ported/tools/error-tool.mjs';
import {TOOL_TYPES,validateTools} from './tool-rules.mjs';
import {createToolDataHost} from './tool-data-host.mjs';
import {createToolItemDataDefinition,ToolItemDefinitionError} from './ported/items/tool-data-definition.mjs';
export function createProjectToolItemProvider({tools,sourceTools=null,renderProviders={},onDiagnostic=()=>{}}={}){
 const owned=structuredClone(validateTools(tools)),host=createToolDataHost({tools:owned});
 const sourceSnapshot=sourceTools===null?null:structuredClone(sourceTools);
 const local=id=>typeof id==='string'?id.replace(/^\(T\)/,''):null;
 const availabilityForItemId=id=>TOOL_TYPES.includes(local(id))?{price:false,texture:false,palette:false,category:true,physicalOwnership:false,readOnlyProjection:true,ownershipSource:'farm.tools',toolKind:local(id),upgradeLevel:owned[local(id)]}:null;
 const definition=createToolItemDataDefinition({definitionExtensions:{availabilityForItemId,getOwnedToolSnapshot:()=>({tools:structuredClone(owned),sourceTools:structuredClone(sourceSnapshot)})},getToolData:id=>TOOL_TYPES.includes(id)?host.dataForTool(id):null,listToolIds:()=>[...TOOL_TYPES],createToolInstance:data=>{const item=host.createItem(data.itemId);if(!item)return null;const kind=item.itemId;const projection={...item,type:kind,toolKind:kind,toolType:true,objectType:false,projectToolProjection:true,ownershipSource:'farm.tools',count:1,maxStack:1};if(kind==='wateringCan'&&sourceSnapshot!==null){const can=sourceSnapshot.wateringCan;if(!can||!Number.isSafeInteger(can.waterLeft)||typeof can.isBottomless!=='boolean')throw new ToolItemDefinitionError('INVALID_OWNED_WATERING_CAN_STATE');projection.waterLeft=can.waterLeft;projection.isBottomless=can.isBottomless;}return projection;},createErrorTool:data=>{if(typeof data?.itemId!=='string'||!data.itemId)throw new ToolItemDefinitionError('TOOL_PARSED_DATA_REQUIRED');return createSourceErrorTool({itemId:data.itemId});},getErrorItemName:id=>'工具数据不可用 ('+(id??'')+')',getUnnamedItemName:id=>'未命名工具 ('+(id??'')+')',renderProviders,onDiagnostic});
 return definition;
}
