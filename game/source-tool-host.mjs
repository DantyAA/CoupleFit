import {useSourceToolBase} from './ported/tools/tool.mjs';
/** Source tool dispatch adapters for already-live Tree/ResourceClump commands.
 * Reuse their real drop/capacity ledgers; this module creates no second wallet. */
import {createSourceAxe,useSourceAxe,beginSourceAxe} from './ported/tools/axe.mjs';
import {createSourcePickaxe,useSourcePickaxe,beginSourcePickaxe} from './ported/tools/pickaxe.mjs';
import {applyPlayerTreeCommand} from './tree-growth-host.mjs';
import {strikeResourceClump} from './resource-clump-host.mjs';
export function applySourceAxeToTree(tree,calendar,{upgradeLevel=0,additionalPower=0,isEfficient=false,power=1,shaving=false,...treeOptions}={}){
 const tool=createSourceAxe({upgradeLevel,additionalPower,isEfficient});const tile=tree.lifecycle?.tile;if(!tile)throw new TypeError('Source axe requires an actual initialized tree');let result;
 const plan=useSourceAxe(tool,{x:tile.x*64+32,y:tile.y*64+32,power,foragingLevel:treeOptions.player?.foragingLevel??1,hasMapTreeStump:()=>false,performLocationToolAction:()=>false,terrainAt:t=>t.x===tile.x&&t.y===tile.y?{id:tree.id}:null,performTerrainToolAction:(terrain,temporary)=>{result=applyPlayerTreeCommand(tree,{type:'tool',tool:{type:'axe',level:temporary.upgradeLevel,shaving}},calendar,treeOptions);return result;},largeTerrainFeatures:()=>[],objectAt:()=>null});
 if(!result)throw new Error('SOURCE_AXE_TREE_NOT_DISPATCHED');const lifecycle=beginSourceAxe(tool,{facing:2});const base=useSourceToolBase(tool,{x:tile.x*64+32,y:tile.y*64+32,actorId:treeOptions.player?.id??null});plan.effects.unshift(...lifecycle.effects,...base.effects);return{...result,sourceToolPlan:{tool:plan.tool,staminaCost:plan.staminaCost,effects:plan.effects,temporaryUpgradeLevel:tool.upgradeLevel+tool.additionalPower}};
}
export function applySourcePickaxeToResourceClump(ledger,materials,command,context={}){
 if(command.tool!=='pickaxe')throw new TypeError('Source pickaxe dispatch requires the pickaxe command');
 const entity=ledger.entities.find(e=>e.id===command.id);if(!entity)throw new Error('CLUMP_NOT_FOUND');const tool=createSourcePickaxe({upgradeLevel:ledger.toolLevels.pickaxe});let result;
 const plan=useSourcePickaxe(tool,{x:entity.tile.x*64+32,y:entity.tile.y*64+32,toolPower:0,miningLevel:0,performLocationToolAction:()=>{result=strikeResourceClump(ledger,materials,command,context);return{handled:true};}});
 const lifecycle=beginSourcePickaxe(tool,{facing:2}),base=useSourceToolBase(tool,{x:entity.tile.x*64+32,y:entity.tile.y*64+32,actorId:context.actorId??null});plan.effects.unshift(...lifecycle.effects,...base.effects);return{...result,sourceToolPlan:{tool:plan.tool,staminaCost:plan.staminaCost,effects:plan.effects}};
}
