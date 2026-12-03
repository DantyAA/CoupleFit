/** Tree.cs bridge for the existing two CoupleFit tree kinds. No persistence.
 * Host commits trees + material wood + treeInventory + statistics in one write. */
import {createTree,validateTree,applyTreeCommand,treeBoundingBox,treeIsPassable,treeDrawPlan,normalizeWildTreeData} from './ported/terrain/tree.mjs';
import {tileFromId,FARM_CELL} from './farm-grid.mjs';
import {totalDays} from './ported/world-date.mjs';
import {resolveSpawnItem} from './ported/items/item-query-resolver.mjs';
import {createCatalogQueryResolvers} from './ported/items/catalog-query-resolvers.mjs';
import {applyQuantityModifiers} from './ported/data/wild-trees/quantity-modifier.mjs';
export const TREE_GROWTH_CATALOG=Object.freeze({
 shade:Object.freeze({SeedItemId:'couplefit:shade-seed',GrowthChance:.2,FertilizedGrowthChance:1,SeedOnShakeChance:.05,SeedSpreadChance:.15,GrowsMoss:true,Textures:Object.freeze([{Texture:'cherry',Season:0},{Texture:'tree-summer',Season:1},{Texture:'tree-autumn',Season:2},{Texture:'tree-winter',Season:3}])}),
 blossom:Object.freeze({SeedItemId:'couplefit:blossom-seed',GrowthChance:.2,FertilizedGrowthChance:1,SeedOnShakeChance:.05,SeedSpreadChance:.15,GrowsMoss:true,Textures:Object.freeze([{Texture:'cherry'}])}),
});
export const TREE_ITEM_CATALOG=Object.freeze({
 '(O)388':Object.freeze({key:'wood',name:'木材',destination:'materials'}),
 '(O)92':Object.freeze({key:'sap',name:'树液',destination:'inventory'}),
 '(O)709':Object.freeze({key:'hardwood',name:'硬木',destination:'inventory'}),
 '(O)Moss':Object.freeze({key:'moss',name:'苔藓',destination:'inventory'}),
 'couplefit:tree-fertilizer':Object.freeze({key:'treeFertilizer',name:'树木肥料',destination:'inventory'}),
 'couplefit:shade-seed':Object.freeze({key:'shadeSeed',name:'庭院树种',destination:'inventory'}),
 'couplefit:blossom-seed':Object.freeze({key:'blossomSeed',name:'樱花树种',destination:'inventory'}),
});
const keys=Object.values(TREE_ITEM_CATALOG).filter(x=>x.destination==='inventory').map(x=>x.key);
const int=n=>Number.isSafeInteger(n)&&n>=0,copy=x=>JSON.parse(JSON.stringify(x));
export class TreeGrowthHostError extends Error{constructor(code,message=code){super(message);this.name='TreeGrowthHostError';this.code=code;}}
const fail=c=>{throw new TreeGrowthHostError(c);};
export function treeRandom(seed){let v=2166136261;for(const c of String(seed))v=Math.imul(v^c.charCodeAt(0),16777619)>>>0;return()=>{v=(Math.imul(v,1664525)+1013904223)>>>0;return v/4294967296;};}
export function createTreeInventory(){return Object.fromEntries(keys.map(k=>[k,0]));}
export function validateTreeInventory(i){if(!i||Object.keys(i).sort().join(',')!==[...keys].sort().join(',')||!Object.values(i).every(int))fail('INVALID_TREE_INVENTORY');return i;}
export function createPlayerTreeState({id,kind,tileId,plantedDay=0},calendar){
 if(!Object.hasOwn(TREE_GROWTH_CATALOG,kind)||!int(plantedDay))fail('INVALID_TREE_KIND');const tile=tileFromId(tileId);if(!tile)fail('INVALID_TREE_TILE');
 return{id,kind,tileId,plantedDay,settledDay:totalDays(calendar),lifecycle:createTree({id,treeType:kind,tile:{x:Math.floor(tile.x/48),y:Math.floor(tile.y/48)},growthStage:0},{rng:treeRandom(`flip:${id}`)})};
}
/** Old development records are explicitly converted once by a future save
 * write, never mutated by this pure adapter. Their displayed age stage is kept;
 * new trees use the source probabilistic daily stage rules from planting. */
export function upgradePlayerTreeState(tree,calendar){
 if(tree.lifecycle){validateTree(tree.lifecycle);if(!int(tree.settledDay))fail('INVALID_TREE_DAY');return copy(tree);}
 const next=createPlayerTreeState(tree,calendar),age=Math.max(0,totalDays(calendar)-tree.plantedDay);next.lifecycle.growthStage=age>=7?5:age>=4?3:age>=1?1:0;return next;
}
function resolveItem(id,count,quality){const normalized=id.startsWith('(')||id.startsWith('couplefit:')?id:`(O)${id}`,spec=TREE_ITEM_CATALOG[normalized];if(!spec)fail(`TREE_ITEM_NOT_IN_HOST_CATALOG:${normalized}`);return{...spec,count,quality};}
function combine(target,result){target.drops.push(...result.drops);target.experience.push(...result.experience);target.stats.push(...result.stats);target.effects.push(...result.effects);target.spawns.push(...result.spawns);target.removed=result.removed;target.tapper=result.tapper??target.tapper;target.state=result.state;return target;}
export function treeHostContext(tree,calendar,{player={},neighbors=[],location={},canSpreadSeed,...extensions}={}){
 const day=totalDays(calendar),ctx={catalog:TREE_GROWTH_CATALOG,calendar,player:{foragingLevel:1,luckLevel:0,dailyLuck:0,professions:[],...player},location:{isFarm:true,isOutdoors:true,...location},neighbors:neighbors.map(t=>t.lifecycle??t),rng:treeRandom(`tree:${tree.id}:${day}`),seededRng:treeRandom(`seeded:${tree.id}:${day}`),mossRng:treeRandom(`moss:${day}:${tree.id}`),resolveItem,canSpreadSeed,specialRulesEnabled:false,...extensions};
 const createQueryItem=id=>({...resolveItem(id,1,0),itemId:id.startsWith('(')||id.startsWith('couplefit:')?id:`(O)${id}`,objectType:true,maxStack:999});
 ctx.queryResolvers={...createCatalogQueryResolvers({listItems:()=>Object.keys(TREE_ITEM_CATALOG).map(itemId=>({itemId,typeId:'(O)',localItemId:itemId.replace(/^\(O\)/,'')})),createItem:createQueryItem}),...ctx.queryResolvers};
 ctx.resolveDrop??=(entry,queryContext={})=>{const result=resolveSpawnItem(entry,{rng:queryContext.rng??ctx.rng,selectionRng:ctx.rng,createItem:createQueryItem,queryResolvers:ctx.queryResolvers,checkCondition:ctx.checkCondition?(q,info)=>ctx.checkCondition(q,{...queryContext,...info}):undefined,formatItemId:queryContext.formatItemId,inputItem:ctx.inputItem});if(result&&(result.isRecipe||result.modData||result.internalName!==undefined||result.displayNameFormat!==undefined))fail('TREE_ITEM_INSTANCE_STORAGE_REQUIRED');return result;};
 ctx.modifyQuantity??=((value,modifiers,mode)=>applyQuantityModifiers(value,modifiers,mode,{rng:ctx.seededRng,checkCondition:ctx.checkCondition?(q)=>ctx.checkCondition(q,{tree,player:ctx.player,location:ctx.location}):undefined}));return ctx;
}
/** Returns the same record shape expected by building.trees. The caller owns
 * location/authority/capacity and must reject day rollback before committing. */
export function applyPlayerTreeCommand(tree,command,calendar,options={}){
 const next=upgradePlayerTreeState(tree,calendar);if(totalDays(calendar)<next.settledDay)fail('TREE_DAY_ROLLBACK');
 const context=treeHostContext(next,calendar,options),result=applyTreeCommand(next.lifecycle,command,context);next.lifecycle=result.state;
 if(command.type==='day')next.settledDay=totalDays(calendar);
 return{tree:next,...result,state:undefined};
}
/** Resolve all elapsed game days in order. Never age by wall-clock time. */
export function settlePlayerTreeDays(tree,calendar,options={}){
 let next=upgradePlayerTreeState(tree,calendar),delta=totalDays(calendar)-next.settledDay;if(delta<0)fail('TREE_DAY_ROLLBACK');if(delta>4096)fail('TREE_CATCHUP_REQUIRES_BATCH');
 const aggregate={drops:[],experience:[],stats:[],effects:[],spawns:[],tapper:null,removed:false};
 let current=calendar;const days=[];for(let i=0;i<delta;i++)days.push(next.settledDay+i+1);
 // Reconstruct prior dates through the common absolute-day API, not duplicated
 // modulo-season arithmetic. Loaded lazily below from the shared date module.
 for(const day of days){current=dateForDay(day);const result=applyPlayerTreeCommand(next,{type:'day'},current,options);next=result.tree;aggregate.drops.push(...result.drops);aggregate.experience.push(...result.experience);aggregate.stats.push(...result.stats);aggregate.effects.push(...result.effects);aggregate.spawns.push(...result.spawns);aggregate.tapper=result.tapper??aggregate.tapper;aggregate.removed=result.removed;if(result.removed)break;}
 return{tree:next,...aggregate};
}
import {dateFromTotalDays} from './ported/world-date.mjs';
const dateForDay=day=>dateFromTotalDays(day);
/** Animation completion is a real second command: crown awards happen after
 * fall ticks, not on the axe hit that first leaves a standing stump. */
export function finishPlayerTreeFall(tree,calendar,options={}){
 let next=upgradePlayerTreeState(tree,calendar);const c=treeHostContext(next,calendar,options),aggregate={state:next.lifecycle,drops:[],experience:[],stats:[],effects:[],spawns:[],tapper:null,removed:false};let frames=0;
 while(aggregate.state.falling){if(++frames>2048)fail('TREE_FALL_DID_NOT_TERMINATE');combine(aggregate,applyTreeCommand(aggregate.state,{type:'tick',elapsedMilliseconds:1000/60},c));}
 next.lifecycle=aggregate.state;return{tree:next,...aggregate,state:undefined,frames};
}
export function applyTreeHostDrops(materials,inventory,drops){
 if(!materials||!int(materials.wood)||!int(materials.stone))fail('INVALID_TREE_MATERIALS');validateTreeInventory(inventory);const nextMaterials={...materials},nextInventory={...inventory};
 for(const d of drops){if(!int(d.count)||d.count<1)fail('INVALID_TREE_DROP');const spec=resolveItem(d.itemId,d.count,d.quality??0),target=spec.destination==='materials'?nextMaterials:nextInventory;if(!Object.hasOwn(target,spec.key)||target[spec.key]>Number.MAX_SAFE_INTEGER-d.count)fail('TREE_INVENTORY_LIMIT');target[spec.key]+=d.count;}
 return{materials:nextMaterials,treeInventory:nextInventory};
}
export function playerTreeObstacles(trees){return trees.flatMap(t=>{if(!t.lifecycle)fail('TREE_LIFECYCLE_REQUIRED');return t.lifecycle.destroy||treeIsPassable(t.lifecycle)?[]:[{id:t.id,...treeBoundingBox(t.lifecycle,{tileSize:FARM_CELL})}];});}
export function playerTreeRenderPlan(tree,calendar,options={}){const next=upgradePlayerTreeState(tree,calendar);return treeDrawPlan(next.lifecycle,treeHostContext(next,calendar,options));}
// Verify the project-owned catalog against source data defaults on import.
for(const data of Object.values(TREE_GROWTH_CATALOG))normalizeWildTreeData(data);
