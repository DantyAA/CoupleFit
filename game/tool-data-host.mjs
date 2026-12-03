/** Projection of the four existing farm tools and their real project levels.
 * No new tool inventory, source-game prices, assets, or C# reflection classes. */
import {TOOL_TYPES,TOOL_LEVELS,validateTools,upgradeTool} from './tool-rules.mjs';
import {normalizeToolData} from './ported/data/tools/tool-data.mjs';
import {normalizeToolUpgradeData} from './ported/data/tools/tool-upgrade-data.mjs';
import {createDomainQueryResolvers} from './ported/items/domain-query-resolvers.mjs';
const names=Object.freeze({hoe:'锄头',wateringCan:'浇水壶',axe:'斧头',pickaxe:'镐'}),clone=x=>structuredClone(x);
const toolId=id=>typeof id==='string'?id.replace(/^\(T\)/,''):null;
export class ToolDataHostError extends Error{constructor(code){super(code);this.code=code;this.name='ToolDataHostError';}}
const fail=code=>{throw new ToolDataHostError(code);};
export function existingToolData(tool,level,{upgradeFromLevel=null}={}){
 if(!TOOL_TYPES.includes(tool)||!Number.isInteger(level)||level<0||level>=TOOL_LEVELS.length)fail('INVALID_TOOL_DATA_CONTEXT');
 const cost=TOOL_LEVELS[level],requirements=upgradeFromLevel===null?null:{fromLevel:upgradeFromLevel,toLevel:level,coins:cost.coins,materials:clone(cost.materials)};
 return normalizeToolData({Name:tool,DisplayName:names[tool],UpgradeLevel:level,UpgradeFrom:requirements?[{RequireToolId:`(T)${tool}`,Price:cost.coins}]:null,CustomFields:{'couplefit.toolKind':tool,'couplefit.levelName':cost.name,'couplefit.reach':String(cost.reach),'couplefit.artAvailable':'false','couplefit.upgradeRequirements':JSON.stringify(requirements)}});
}
/** Snapshot-scoped: recreate after each real farm commit, never mutate state on
 * query. A shop quote is not authorization or a paid upgrade. */
export function createToolDataHost({tools}={}){
 const owned=clone(validateTools(tools));
 function dataForTool(id,{upgradeTarget=false}={}){const tool=toolId(id);if(!TOOL_TYPES.includes(tool))return null;const level=owned[tool]+(upgradeTarget?1:0);return level>=TOOL_LEVELS.length?null:existingToolData(tool,level,{upgradeFromLevel:upgradeTarget?owned[tool]:null});}
 function itemAt(id,upgradeTarget){const tool=toolId(id),data=dataForTool(id,{upgradeTarget});if(!data)return null;const item={itemId:tool,qualifiedItemId:`(T)${tool}`,count:1,quality:0,objectType:false,toolType:true,maxStack:1,upgradeLevel:data.UpgradeLevel,name:data.Name,displayName:data.DisplayName};if(upgradeTarget)item.upgradeRequirements=JSON.parse(data.CustomFields['couplefit.upgradeRequirements']);return item;}
 const createItem=id=>itemAt(id,false),createUpgradeItem=id=>itemAt(id,true);
 function getToolData(){return TOOL_TYPES.map(id=>({id,data:dataForTool(id,{upgradeTarget:true})})).filter(e=>e.data!==null);}
 function getToolUpgradeData(entry,player){if(!entry||!TOOL_TYPES.includes(entry.id))fail('UNKNOWN_TOOL_UPGRADE');const current=player?.tools??owned;validateTools(current);if(current[entry.id]!==owned[entry.id])fail('TOOL_QUOTE_REVISION_CONFLICT');const actual=dataForTool(entry.id,{upgradeTarget:true});if(!actual)return null;for(const raw of actual.UpgradeFrom??[]){const upgrade=normalizeToolUpgradeData(raw);if(upgrade.Condition!==null)fail('TOOL_UPGRADE_CONDITION_PROVIDER_REQUIRED');if(upgrade.RequireToolId!==null&&toolId(upgrade.RequireToolId)!==entry.id)continue;return upgrade;}return null;}
 function getDataOrErrorItem(id){const tool=toolId(id);if(!TOOL_TYPES.includes(tool))return{typeId:null,localItemId:id};return{typeId:'(T)',localItemId:tool};}
 function planUpgrade(state,tool){validateTools(state.tools);if(TOOL_TYPES.some(t=>state.tools[t]!==owned[t]))fail('TOOL_QUOTE_REVISION_CONFLICT');return upgradeTool(state,tool);}
 function salePrice(){fail('TOOL_SALE_PRICE_UNAVAILABLE');}
 const dependencies={createItem:createUpgradeItem,getToolData,getToolUpgradeData,getDataOrErrorItem,salePrice};
 return Object.freeze({dataForTool,createItem,createUpgradeItem,getToolData,getToolUpgradeData,getDataOrErrorItem,salePrice,planUpgrade,queryDependencies:()=>({...dependencies}),queryResolvers:()=>{const all=createDomainQueryResolvers(dependencies);return{TOOL_UPGRADES:all.TOOL_UPGRADES};}});
}
