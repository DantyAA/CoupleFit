/** One-snapshot fruit tree adapter, for building-store integration. All recipes
 * and names below are CoupleFit content, not a copied original-game catalog. */
import {createFruitTree,validateFruitTree,normalizeFruitTreeData,fruitTreeTooClose,fruitTreeGrowthBlocked,fruitTreeDayUpdate,fruitTreeSeasonUpdate,fruitTreeUseAction,fruitTreeToolAction,finishFruitTreeFall,fruitTreeBoundingBox,fruitTreeDrawIntent} from './ported/terrain/fruit-tree.mjs';
import {resolveSpawnItem} from './ported/items/item-query-resolver.mjs';
import {createCatalogQueryResolvers} from './ported/items/catalog-query-resolvers.mjs';
import {totalDays,dateFromTotalDays} from './ported/world-date.mjs';
import {FARM_CELL,tileFromId} from './farm-grid.mjs';
import {canTill,originalTreeObstacles} from './farm-geometry.mjs';
import {visibleOriginalTrees} from './fixed-tree-layout.mjs';
import {furnitureObstacles} from './furniture-collision.mjs';
import {treeObstacles} from './tree-planting.mjs';
import {gardenOccupiedPlots,gardenReservedPlots} from './garden-rules.mjs';
import {resourceClumpObstacles} from './resource-clump-host.mjs';
import {fenceReservedRects} from './fence-host.mjs';
export const FRUIT_TREE_CATALOG=Object.freeze({cherry:Object.freeze({DisplayName:'庭院樱桃树',Seasons:Object.freeze(['spring','summer']),Fruit:Object.freeze([Object.freeze({ItemId:'cherry',Chance:1})]),Texture:'couplefit-fruit-tree-cherry',TextureSpriteRow:0})});
/** Actual own registry entries. Unknown literal IDs cannot mint generic items. */
export const FRUIT_TREE_ITEM_CATALOG=Object.freeze({cherry:Object.freeze({itemId:'cherry',count:1,quality:0,objectType:true,maxStack:999})});
export function createFruitTreeRegistryItem(id){const item=Object.hasOwn(FRUIT_TREE_ITEM_CATALOG,id)?FRUIT_TREE_ITEM_CATALOG[id]:null;return item?structuredClone(item):null;}
/** Shared ISpawnItemData evaluation; fruit quality is overwritten by the
 * terrain's GetQuality rule after this returns, exactly as TryCreateFruit. */
export function resolveFruitTreeSpawnItem(drop,{rng,checkCondition,queryResolvers={},createItem=createFruitTreeRegistryItem,location,onError}={}){
 try{
  queryResolvers={...createCatalogQueryResolvers({listItems:()=>Object.keys(FRUIT_TREE_ITEM_CATALOG).map(itemId=>({itemId,typeId:'(O)',localItemId:itemId})),createItem}),...queryResolvers};
  const item=resolveSpawnItem(drop,{rng,selectionRng:rng,createItem:id=>{const item=createItem(id);if(item===null)throw new FruitTreeHostError('FRUIT_ITEM_NOT_REGISTERED',`未登记的果树产物：${id}`);return item;},queryResolvers,avoidRepeat:false,inputItem:null,checkCondition:checkCondition?(query,extra)=>checkCondition(query,{...extra,location,player:null}):undefined});
  if(item===null)return null;
  // The present bank stores itemId@quality counts, not instance metadata.
  // Refuse variants now rather than silently destroy names/modData/recipes.
  if(item.isRecipe||item.modData&&Object.keys(item.modData).length||item.internalName!==undefined||item.displayNameFormat!==undefined||item.toolType||item.ringType||item.objectType===false)throw new FruitTreeHostError('FRUIT_INSTANCE_INVENTORY_REQUIRED','当前果树仓储不能保存配方、工具或自定义实例信息。');
  if(!/^[A-Za-z0-9:_-]+$/.test(item.itemId)||!Number.isSafeInteger(item.count)||item.count<1)throw new FruitTreeHostError('INVALID_FRUIT_QUERY_RESULT','果树物品查询产生了无效物品。');
  return{id:item.itemId,stack:item.count,quality:item.quality};
 }catch(error){if(typeof onError==='function')onError({type:'fruit-item-query-error',query:drop.ItemId??drop.RandomItemId??null,code:error.code??'INVALID_FRUIT_QUERY',message:error.message});else throw error;return null;}
}
export const FRUIT_TREE_RECIPES=Object.freeze({cherry:Object.freeze({wood:4})});
const record=x=>x!==null&&typeof x==='object'&&!Array.isArray(x),int=(x,min=0)=>Number.isSafeInteger(x)&&x>=min,clone=x=>structuredClone(x),exact=(x,k)=>record(x)&&Object.keys(x).sort().join(',')===[...k].sort().join(',');
export class FruitTreeHostError extends Error{constructor(code,message){super(message);this.name='FruitTreeHostError';this.code=code;}}
const fail=(code,message)=>{throw new FruitTreeHostError(code,message);};
const intersects=(a,b)=>a.x<b.x+b.width&&a.x+a.width>b.x&&a.y<b.y+b.height&&a.y+a.height>b.y;
function day(calendar){try{return totalDays(calendar);}catch{fail('INVALID_DAY','无法确认果树日期。');}}
function rngFor(seed){let n=2166136261;for(const c of seed)n=Math.imul(n^c.charCodeAt(0),16777619)>>>0;return()=>{n=(n+0x6D2B79F5)>>>0;let t=Math.imul(n^(n>>>15),1|n);t^=t+Math.imul(t^(t>>>7),61|t);return((t^(t>>>14))>>>0)/4294967296;};}
const fruitId=(id,q)=>`${id}@${q}`;
export function createFruitTreeLedger(calendar){return {schemaVersion:1,nextId:1,lastDay:day(calendar),lastSwingTicker:0,trees:[],inventory:{},lastOutcome:null};}
export function validateFruitTreeLedger(l){
 if(!exact(l,['schemaVersion','nextId','lastDay','lastSwingTicker','trees','inventory','lastOutcome'])||l.schemaVersion!==1||!int(l.nextId,1)||!int(l.lastDay)||!int(l.lastSwingTicker)||!Array.isArray(l.trees)||l.trees.length>1000||!record(l.inventory)||Object.keys(l.inventory).length>2048||!Object.entries(l.inventory).every(([id,n])=>/^[A-Za-z0-9:_-]+@[0124]$/.test(id)&&int(n)))fail('CORRUPT_FRUIT_TREES','果树存档格式异常。');
 const ids=new Set(),tiles=new Set();for(const tree of l.trees){try{validateFruitTree(tree);}catch{fail('CORRUPT_FRUIT_TREES','果树状态异常。');}const t=tileFromId(`tile-${tree.tile.x}-${tree.tile.y}`);if(!t||!/^fruit-tree-[1-9]\d{0,8}$/.test(tree.id)||Number(tree.id.slice(11))>=l.nextId||ids.has(tree.id)||tiles.has(t.id)||!Object.hasOwn(FRUIT_TREE_CATALOG,tree.dataId)||tree.destroy)fail('CORRUPT_FRUIT_TREES','果树位置或类型异常。');ids.add(tree.id);tiles.add(t.id);}
 if(l.lastOutcome!==null&&(!record(l.lastOutcome)||typeof l.lastOutcome.type!=='string'||!Array.isArray(l.lastOutcome.drops)||!Array.isArray(l.lastOutcome.effects)))fail('CORRUPT_FRUIT_TREES','果树反馈异常。');return l;
}
export function fruitTreeOccupiedPlots(l){if(l==null)return[];validateFruitTreeLedger(l);return l.trees.map(t=>({id:t.id,x:(t.tile.x+.5)*FARM_CELL,y:(t.tile.y+.5)*FARM_CELL}));}
export function fruitTreeObstacles(l){if(l==null)return[];validateFruitTreeLedger(l);return l.trees.filter(t=>t.health>-99).map(t=>({id:t.id,...fruitTreeBoundingBox(t,{cellSize:FARM_CELL})}));}
export function fruitTreeRenderIntents(l,calendar){if(l==null)return[];validateFruitTreeLedger(l);return l.trees.map(t=>fruitTreeDrawIntent(t,FRUIT_TREE_CATALOG[t.dataId],{ctx:{season:calendar.season,ignoreSeasons:false},cellSize:FARM_CELL}));}
const boxForTile=p=>({x:p.x-FARM_CELL/2,y:p.y-FARM_CELL/2,width:FARM_CELL,height:FARM_CELL});
function staticRects(buildings){return [...furnitureObstacles(buildings.objects),...treeObstacles(buildings.trees??[]),...originalTreeObstacles(buildings.originalTrees),...gardenOccupiedPlots(buildings.garden).map(boxForTile),...gardenReservedPlots().map(boxForTile),...resourceClumpObstacles(buildings.resourceClumps),...fenceReservedRects(buildings.fences)];}
export function validateFruitTreeWorld(l,{buildings,cottageLayout}={}){validateFruitTreeLedger(l);const blocked=staticRects(buildings);for(const tree of l.trees){const p=tileFromId(`tile-${tree.tile.x}-${tree.tile.y}`);if(!canTill(p,buildings.originalTrees,buildings.removedOriginalTiles,cottageLayout)||blocked.some(r=>intersects(boxForTile(p),r)))fail('FRUIT_TREE_OCCUPIED','果树与道路、建筑、树木或物品重叠。');}return l;}
function near(tree,playerPosition){const p={x:(tree.tile.x+.5)*48,y:(tree.tile.y+.5)*48};if(!record(playerPosition)||![playerPosition.x,playerPosition.y].every(Number.isFinite)||Math.hypot(p.x-playerPosition.x,p.y-playerPosition.y)>=100)fail('TOO_FAR','请先走近果树。');}
function addInventory(ledger,materials,drops){for(const drop of drops){if(!record(drop.item)||!int(drop.count,1)||![0,1,2,4].includes(drop.item.quality))fail('INVALID_FRUIT_DROP','果树产物无效。');if(drop.itemId==='wood'){if(materials.wood>Number.MAX_SAFE_INTEGER-drop.count)fail('MATERIAL_LIMIT','木材已满，操作未保存。');materials.wood+=drop.count;}else{const id=fruitId(drop.itemId,drop.item.quality);if(!/^[A-Za-z0-9:_-]+@[0124]$/.test(id)||(ledger.inventory[id]??0)>Number.MAX_SAFE_INTEGER-drop.count)fail('INVENTORY_LIMIT','果树收纳已满，操作未保存。');ledger.inventory[id]=(ledger.inventory[id]??0)+drop.count;}}}
/** occupiedPlots includes all soil/crops; emptySoilTileIds identifies bare soil
 * for the source's growth exception. Actors do not block daily growth. */
export function applyFruitTreeHostCommand(input,materials,command,{calendar,buildings,cottageLayout,occupiedPlots,emptySoilTileIds=[],roadTiles,playerPosition,actors,checkCondition,itemQueryResolvers,createFruitItem}={}){
 const l=clone(input??createFruitTreeLedger(calendar));validateFruitTreeLedger(l);if(!exact(materials,['wood','stone'])||!Object.values(materials).every(n=>int(n))||!record(command))fail('INVALID_COMMAND','果树操作参数无效。');const currentDay=day(calendar);if(currentDay<l.lastDay)fail('DAY_ROLLBACK','果树日期早于上次处理日期。');const nextMaterials={...materials},effects=[],drops=[];
 if(!Array.isArray(occupiedPlots)||occupiedPlots.some(p=>!record(p)||![p.x,p.y].every(Number.isFinite))||!Array.isArray(roadTiles)||roadTiles.some(id=>!tileFromId(id))||!Array.isArray(emptySoilTileIds)||emptySoilTileIds.some(id=>!tileFromId(id)))fail('INVALID_OCCUPANCY','请确认农田、道路和空土状态。');
 const ctx=date=>({season:date.season,ignoreSeasons:false}),rects=staticRects(buildings),emptySoil=new Set(emptySoilTileIds);
 function occupancyAt(x,y){const t=tileFromId(`tile-${x}-${y}`);if(!t)return {occupied:true,emptyHoeDirt:false,itemId:null};const b=boxForTile(t),otherTrees=l.trees.filter(t=>t.health>-99).map(t=>fruitTreeBoundingBox(t,{cellSize:48}));return {occupied:rects.some(r=>intersects(b,r))||otherTrees.some(r=>intersects(b,r))||occupiedPlots.some(p=>intersects(b,boxForTile(p)))||roadTiles.includes(t.id),emptyHoeDirt:emptySoil.has(t.id)&&!rects.some(r=>intersects(b,r))&&!otherTrees.some(r=>intersects(b,r))&&!roadTiles.includes(t.id),itemId:null};}
 function settle(){const delta=currentDay-l.lastDay;if(delta>4096)fail('DAY_LIMIT','果树跨日过多，请分批同步游戏日期。');for(let d=l.lastDay+1;d<=currentDay;d++){const date=dateFromTotalDays(d),previous=dateFromTotalDays(d-1);for(const tree of [...l.trees]){let s=tree;if(previous.season!==date.season)s=fruitTreeSeasonUpdate(s,FRUIT_TREE_CATALOG[s.dataId],{ctx:ctx(date)}).state;const result=fruitTreeDayUpdate(s,FRUIT_TREE_CATALOG[s.dataId],{ctx:ctx(date),growthBlocked:fruitTreeGrowthBlocked(s.tile,occupancyAt),rng:rngFor(`fruit:${s.id}:${d}`),checkCondition,resolveItem:(drop,{rng,location})=>resolveFruitTreeSpawnItem(drop,{rng,location,checkCondition,queryResolvers:itemQueryResolvers,createItem:createFruitItem,onError:error=>effects.push({...error,id:s.id,day:d})})});effects.push(...result.effects);const index=l.trees.findIndex(t=>t.id===s.id);if(result.state.destroy)l.trees.splice(index,1);else l.trees[index]=result.state;}l.lastDay=d;}}
 settle();let target=null;
 if(command.type==='advanceDay'){if(!exact(command,['type']))fail('INVALID_COMMAND','果树日期操作无效。');}
 else if(command.type==='plant'){
  if(!exact(command,['type','dataId','tileId'])||!Object.hasOwn(FRUIT_TREE_CATALOG,command.dataId))fail('INVALID_COMMAND','果树类型无效。');const p=tileFromId(command.tileId);if(!p)fail('INVALID_TILE','请选择合法的空草地。');const position={x:Math.floor(p.x/48),y:Math.floor(p.y/48)},probe={tile:position};near(probe,playerPosition);
  const b=boxForTile(p);if(!Array.isArray(actors)||actors.length!==3||!['self','partner','cat'].every(id=>actors.some(a=>a?.id===id))||actors.some(a=>!record(a)||![a.x,a.y,a.radius].every(Number.isFinite)||a.radius<=0))fail('INVALID_ACTORS','请确认双方与宠物的位置。');if(actors.some(a=>intersects(b,{x:a.x-a.radius,y:a.y-a.radius,width:a.radius*2,height:a.radius*2})))fail('ACTOR_OCCUPIED','请先让人物与宠物离开种植位置。');
  if(!canTill(p,buildings.originalTrees,buildings.removedOriginalTiles,cottageLayout)||rects.some(r=>intersects(b,r))||occupiedPlots.some(t=>intersects(b,boxForTile(t)))||roadTiles.includes(p.id))fail('FRUIT_TREE_OCCUPIED','这里已有道路、农田或其他物品。');
  const other=[...l.trees.map(t=>({type:'fruit',tile:t.tile})),...(buildings.trees??[]).map(t=>{const p=tileFromId(t.tileId);return {type:'ordinary',tile:{x:Math.floor(p.x/48),y:Math.floor(p.y/48)}};}),...visibleOriginalTrees(buildings.originalTrees).map(t=>({type:'ordinary',tile:{x:Math.floor(t.x/48),y:Math.floor(t.y/48)}}))];if(fruitTreeTooClose(position,other))fail('TREE_TOO_CLOSE','果树周围两格内已有其他树木。');
  if(l.trees.length>=1000||l.nextId>=999999999)fail('TREE_LIMIT','果树数量已达上限。');const seedQuality=[0,1,2,4].find(q=>(l.inventory[fruitId(`sapling:${command.dataId}`,q)]??0)>0),seed=fruitId(`sapling:${command.dataId}`,seedQuality??0),cost=FRUIT_TREE_RECIPES[command.dataId].wood;if(seedQuality!==undefined)l.inventory[seed]--;else{if(nextMaterials.wood<cost)fail('INSUFFICIENT_MATERIALS','木材不足，请先采集。');nextMaterials.wood-=cost;}
  target=createFruitTree({id:`fruit-tree-${l.nextId++}`,dataId:command.dataId,tile:position,growthRate:(seedQuality??0)+1,flipped:rngFor(`flip:${l.nextId}:${currentDay}`)()<.5});l.trees.push(target);effects.push({type:'plant',id:target.id});
 }else{
  if(!exact(command,command.type==='tool'?['type','id','tool','swingTicker']:['type','id'])||!['shake','tool','finishFall','strikeLightning'].includes(command.type))fail('INVALID_COMMAND','未知果树操作。');target=l.trees.find(t=>t.id===command.id);if(!target)fail('TREE_NOT_FOUND','果树已经移除。');if(!['finishFall','strikeLightning'].includes(command.type))near(target,playerPosition);const random=rngFor(`action:${target.id}:${currentDay}:${l.lastSwingTicker+1}`);let result;
  if(command.type==='shake')result=fruitTreeUseAction(target,{ctx:ctx(calendar),playerX:playerPosition.x/48,playerTileX:Math.floor(playerPosition.x/48),rng:random});
  else if(command.type==='finishFall'){if(!target.falling)fail('NOT_FALLING','果树没有待完成的倒伏。');result=finishFruitTreeFall(target);}
  else if(command.type==='strikeLightning'){target.struckByLightningCountdown=4;target.fruits=[];effects.push({type:'lightning',id:target.id});}
  else{if(!['axe','pickaxe','hoe'].includes(command.tool)||!int(command.swingTicker,1)||command.swingTicker!==l.lastSwingTicker+1)fail('INVALID_SWING','工具动作已经过期。');l.lastSwingTicker=command.swingTicker;result=fruitTreeToolAction(target,{tool:{type:command.tool,level:0,ownerId:'self',shaving:false},ctx:ctx(calendar),playerX:playerPosition.x/48,playerTileX:Math.floor(playerPosition.x/48),rng:random});}
  if(result){/* Phaser owns transient sway; do not persist a permanent maxShake input lock. */result.state.maxShake=0;result.state.shakeRotation=0;effects.push(...result.effects);drops.push(...result.drops);const index=l.trees.findIndex(t=>t.id===target.id);if(result.removed||result.state.destroy||result.state.health<=-99&&!result.state.falling)l.trees.splice(index,1);else l.trees[index]=result.state;}
 }
 addInventory(l,nextMaterials,drops);l.lastOutcome={type:command.type,id:target?.id??null,drops:clone(drops),effects:clone(effects)};validateFruitTreeLedger(l);validateFruitTreeWorld(l,{buildings,cottageLayout});return {ledger:l,materials:nextMaterials,outcome:l.lastOutcome};
}
