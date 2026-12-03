/** Local construction prototype. One storage key contains both materials and
 * placed objects so a write cannot charge without placing. The caller supplies
 * a fresh snapshot of occupied farm plots; cross-key/tab checks are not atomic.
 */
import {canTill, tileFromId} from './farm-geometry.mjs';
import {furnitureObstacles, validFurnitureOrientation} from './furniture-collision.mjs';
import {farmFurnitureOverlap} from './farm-furniture-geometry.mjs';
import {TREE_TYPES,checkTreePlacement,treeObstacles,treeGrowthStage} from './tree-planting.mjs';
import {ORIGINAL_FARM_TREES,readOriginalTreeState,removeOriginalTree,activeOriginalTreeResourceNodes} from './fixed-tree-layout.mjs';
import {editOriginalPath,validateOriginalPathRemovals,originalPathTileRect} from './original-paths.mjs';
import {createPlayerPathStore,PLAYER_PATHS_SAVE_KEY} from './player-paths.mjs';
import {cottageLayoutFromBuilding,prepareCottageBuildingMove} from './cottage-building-transition.mjs';

export const BUILDING_SAVE_KEY = 'couplefit-building-v1';
export const BUILDINGS = Object.freeze({
  bench: Object.freeze({name:'木长椅', cost:Object.freeze({wood:4,stone:0})}),
  lantern: Object.freeze({name:'庭院灯', cost:Object.freeze({wood:2,stone:2})}),
  planter: Object.freeze({name:'花箱', cost:Object.freeze({wood:3,stone:2})})
});
// Fixed nodes persist their next available game day alongside material balances.
// Positions are world coordinates; rendering and movement are handled by the scene.
export const RESOURCE_NODES = Object.freeze({
  'tree-west':Object.freeze({kind:'wood',x:250,y:720,amount:3,respawnDays:3}),
  'tree-east':Object.freeze({kind:'wood',x:920,y:750,amount:3,respawnDays:3}),
  'stone-south':Object.freeze({kind:'stone',x:1100,y:1000,amount:2,respawnDays:2}),
  'stone-east':Object.freeze({kind:'stone',x:1800,y:1250,amount:2,respawnDays:2})
});
export class BuildingError extends Error {
  constructor(code,message,cause){super(message,{cause});this.name='BuildingError';this.code=code;}
}
const fail=(code,message)=>{throw new BuildingError(code,message);};
const integer=n=>Number.isSafeInteger(n)&&n>=0;
const exact=(o,keys)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).sort().join(',')===[...keys].sort().join(',');
const clone=s=>JSON.parse(JSON.stringify(s));
const validId=id=>typeof id==='string'&&/^object-[1-9]\d{0,8}$/.test(id);
const initial=()=>({schemaVersion:1,revision:0,nextId:1,materials:{wood:12,stone:8},objects:[],resourceReadyDays:{},resourceLastDay:0});
function validate(s){
  if(![1,2,3,4,5,6].includes(s?.schemaVersion))fail('UNSUPPORTED_SCHEMA','建造存档版本不支持，原内容已保留。');
  let cottageLayout;try{cottageLayout=cottageLayoutFromBuilding(s);}catch{fail('CORRUPT_SAVE','主屋位置存档格式异常，原内容已保留。');}
  if(s.schemaVersion>=4){try{readOriginalTreeState(s.originalTrees);}catch{fail('CORRUPT_SAVE','原有树木存档格式异常，原内容已保留。');}}
  if(s.schemaVersion>=5){try{validateOriginalPathRemovals(s.removedOriginalTiles);}catch{fail('CORRUPT_SAVE','原有道路存档格式异常，原内容已保留。');}}
  if(!(s.schemaVersion<=2&&(exact(s,['schemaVersion','revision','nextId','materials','objects'])||exact(s,['schemaVersion','revision','nextId','materials','objects','resourceReadyDays','resourceLastDay']))||s.schemaVersion===3&&exact(s,['schemaVersion','revision','nextId','materials','objects','resourceReadyDays','resourceLastDay','trees'])||s.schemaVersion===4&&exact(s,['schemaVersion','revision','nextId','materials','objects','resourceReadyDays','resourceLastDay','trees','originalTrees'])||s.schemaVersion===5&&exact(s,['schemaVersion','revision','nextId','materials','objects','resourceReadyDays','resourceLastDay','trees','originalTrees','removedOriginalTiles'])||s.schemaVersion===6&&exact(s,['schemaVersion','revision','nextId','materials','objects','resourceReadyDays','resourceLastDay','trees','originalTrees','removedOriginalTiles','cottage']))||!integer(s.revision)||!integer(s.nextId)||s.nextId<1||s.nextId>999999999
    ||!exact(s.materials,['wood','stone'])||!integer(s.materials.wood)||!integer(s.materials.stone)
    ||!Array.isArray(s.objects)||s.objects.length>1000
    ||!s.objects.every(o=>(exact(o,['id','kind','tileId'])||(s.schemaVersion>=2&&exact(o,['id','kind','tileId','orientation'])&&o.orientation==='side'&&o.kind==='bench'))&&validId(o.id)&&Number(o.id.slice(7))<s.nextId&&typeof o.kind==='string'&&Object.hasOwn(BUILDINGS,o.kind)&&typeof o.tileId==='string'&&canTill(tileFromId(o.tileId),s.originalTrees,s.removedOriginalTiles,cottageLayout))
    ||new Set(s.objects.map(o=>o.id)).size!==s.objects.length||new Set(s.objects.map(o=>o.tileId)).size!==s.objects.length
    ||(s.resourceReadyDays!==undefined&&(!s.resourceReadyDays||typeof s.resourceReadyDays!=='object'||Array.isArray(s.resourceReadyDays)||!Object.entries(s.resourceReadyDays).every(([id,day])=>(Object.hasOwn(RESOURCE_NODES,id)||(s.schemaVersion>=3&&Array.isArray(s.trees)&&s.trees.some(tree=>tree?.id===id)))&&integer(day))))
    ||(s.resourceLastDay!==undefined&&!integer(s.resourceLastDay))
    ||(s.schemaVersion>=3&&(!Array.isArray(s.trees)||s.trees.length>1000||s.trees.some(t=>!exact(t,['id','kind','tileId','plantedDay'])||!/^tree-[1-9]\d{0,8}$/.test(t.id)||Number(t.id.slice(5))>=s.nextId||!Object.hasOwn(TREE_TYPES,t.kind)||!canTill(tileFromId(t.tileId),s.originalTrees,s.removedOriginalTiles,cottageLayout)||!integer(t.plantedDay))||new Set(s.trees.map(t=>t.id)).size!==s.trees.length||new Set(s.trees.map(t=>t.tileId)).size!==s.trees.length)))
    fail('CORRUPT_SAVE','建造存档格式异常，原内容已保留。');
  // Migrate in memory only; the original is preserved until the next successful write.
  if(s.resourceReadyDays===undefined)s.resourceReadyDays={};
  if(s.resourceLastDay===undefined)s.resourceLastDay=0;
  return s;
}
/** Prepare a copy for the future cottage migration. This never writes storage;
 * the caller must supply a freshly validated snapshot under the farm lock. */
export function prepareBuildingSnapshotForCottage(snapshot){
  let state;try{state=validate(clone(snapshot));}catch(cause){if(cause instanceof BuildingError)throw cause;throw new BuildingError('CORRUPT_SAVE','建造存档格式异常，原内容已保留。',cause);}
  if(state.schemaVersion===6)return state;
  state.trees??=[];
  state.originalTrees??=readOriginalTreeState(undefined);
  state.removedOriginalTiles??=[];
  state.schemaVersion=5;
  return validate(state);
}
/** Convert a validated in-game calendar snapshot to a zero-based absolute day. */
export function resourceDay(calendar){
  const seasons=['spring','summer','autumn','winter'];
  if(!calendar||!Number.isSafeInteger(calendar.year)||calendar.year<1||!seasons.includes(calendar.season)||!Number.isSafeInteger(calendar.day)||calendar.day<1||calendar.day>28)fail('INVALID_DAY','无法确认游戏日期。');
  const day=(calendar.year-1)*112+seasons.indexOf(calendar.season)*28+calendar.day-1;
  if(!Number.isSafeInteger(day)||day>Number.MAX_SAFE_INTEGER-3)fail('INVALID_DAY','游戏日期超出范围。');
  return day;
}
/** Farm plots include tilled tiles and legacy planted plots in world coordinates. */
export function checkBuildingPlacement(tileId,{kind,orientation,objects=[],occupiedPlots=[],ignoreId,originalTrees,removedOriginalTiles,cottageLayout}={}){
  const tile=typeof tileId==='string'?tileFromId(tileId):null;
  try{readOriginalTreeState(originalTrees);}catch{return {ok:false,code:'INVALID_OCCUPANCY',message:'无法确认原有树木状态。'};}
  if(!tile||!canTill(tile,originalTrees,removedOriginalTiles,cottageLayout))return {ok:false,code:'INVALID_GROUND',message:'请选择远离道路、水面和树木的草地。'};
  if(typeof kind!=='string'||!Object.hasOwn(BUILDINGS,kind)||!validFurnitureOrientation(kind,orientation)||!Array.isArray(objects)||objects.some(o=>!o||!validId(o.id)||typeof o.kind!=='string'||!Object.hasOwn(BUILDINGS,o.kind)||!validFurnitureOrientation(o.kind,o.orientation)||typeof o.tileId!=='string'||!tileFromId(o.tileId))||!Array.isArray(occupiedPlots)||occupiedPlots.some(p=>!p||!Number.isFinite(p.x)||!Number.isFinite(p.y)))
    return {ok:false,code:'INVALID_OCCUPANCY',message:'无法确认当前土地是否空闲。'};
  if(objects.some(o=>o.id!==ignoreId&&o.tileId===tileId))return {ok:false,code:'OCCUPIED',message:'这里已经摆放了家具。'};
  const [candidate]=furnitureObstacles([{id:'candidate',kind,tileId,orientation}]);
  // canTill reserves a 48px tile; extend that conservative test for any
  // portion of the furniture footprint protruding beyond the tile.
  const extraX=Math.max(0,(candidate.width-48)/2),extraY=Math.max(0,(candidate.height-48)/2);
  if([-extraX,extraX].some(dx=>[-extraY,extraY].some(dy=>!canTill({x:tile.x+dx,y:tile.y+dy},originalTrees,removedOriginalTiles,cottageLayout))))
    return {ok:false,code:'INVALID_GROUND',message:'家具太靠近道路、水面或树木。'};
  if(furnitureObstacles(objects.filter(o=>o.id!==ignoreId)).some(r=>candidate.x<=r.x+r.width&&candidate.x+candidate.width>=r.x&&candidate.y<=r.y+r.height&&candidate.y+candidate.height>=r.y))
    return {ok:false,code:'OCCUPIED',message:'这里太靠近其他家具了。'};
  try{if(farmFurnitureOverlap(occupiedPlots,[{id:'candidate',kind,tileId,orientation}]))return {ok:false,code:'FARM_OCCUPIED',message:'这里靠近农田或作物，请选择其他草地。'};}catch{return {ok:false,code:'INVALID_OCCUPANCY',message:'无法确认当前土地是否空闲。'};}
  return {ok:true,tile};
}
export function createBuildingStore({storage,supportsCottageLayout=false}={}){
  if(storage===undefined){try{storage=globalThis.localStorage;}catch(cause){throw new BuildingError('STORAGE_UNAVAILABLE','本机建造存档不可用。',cause);}}
  if(!storage||typeof storage.getItem!=='function'||typeof storage.setItem!=='function')fail('STORAGE_UNAVAILABLE','本机建造存档不可用。');
  const read=()=>{try{return storage.getItem(BUILDING_SAVE_KEY);}catch(cause){throw new BuildingError('STORAGE_READ','读取建造存档失败。',cause);}};
  const decode=raw=>{if(raw===null)return initial();let state;try{state=JSON.parse(raw);}catch(cause){throw new BuildingError('CORRUPT_SAVE','建造存档无法解析，原内容已保留。',cause);}return validate(state);};
  return Object.freeze({
    load(){const state=decode(read());if(state.schemaVersion===6&&supportsCottageLayout!==true)fail('COTTAGE_LAYOUT_NOT_READY','此版本暂不支持已移动主屋的农场，原存档已保留。');return clone(state);},
    // For original-road edits, playerPaths and originalOccupied must be fresh
    // snapshots acquired under the shared farm write lock by the caller.
    // Cottage moves require that same lock for cottageOccupancy: plots, paths,
    // both actors and cat, resources, and a complete prepared v5/v6 buildings snapshot.
    commit(command,{expectedRevision,occupiedPlots,roadTiles,calendar,playerPosition,originalOccupied,playerPaths,cottageOccupancy}={}){
      const raw=read();let state=decode(raw);
      // Clients must opt in only when their scene and all farm writers understand
      // relocated-house geometry. Older clients cannot overwrite that layout.
      if(state.schemaVersion===6&&supportsCottageLayout!==true)fail('COTTAGE_LAYOUT_NOT_READY','此版本暂不支持修改已移动主屋的农场，原存档已保留。');
      let checkedLegacyPathRaw; // Only set for initial-path edits; recheck before writing.
      if(expectedRevision!==undefined&&(!integer(expectedRevision)||expectedRevision!==state.revision))fail('REVISION_CONFLICT','建造存档已更新，请重新读取。');
      if(!command||typeof command!=='object'||Array.isArray(command))fail('INVALID_COMMAND','未知建造操作。');
      const requirePlacement=(tileId,kind,ignoreId,orientation)=>{
        // Explicitly require a farm snapshot; omitting it silently risks crops.
        if(!Array.isArray(occupiedPlots))fail('INVALID_OCCUPANCY','无法确认当前土地是否空闲。');
        const result=checkBuildingPlacement(tileId,{kind,orientation,objects:state.objects,occupiedPlots,ignoreId,originalTrees:state.originalTrees,removedOriginalTiles:state.removedOriginalTiles,cottageLayout:cottageLayoutFromBuilding(state)});
        if(!result.ok)fail(result.code,result.message);
        if(state.trees?.length){const [candidate]=furnitureObstacles([{id:'candidate',kind,tileId,orientation}]);if(treeObstacles(state.trees).some(r=>candidate.x<=r.x+r.width&&candidate.x+candidate.width>=r.x&&candidate.y<=r.y+r.height&&candidate.y+candidate.height>=r.y))fail('OCCUPIED','这里靠近种植的树木。');}
      };
      if(command.type==='moveCottage'){
        if(supportsCottageLayout!==true)fail('COTTAGE_LAYOUT_NOT_READY','此版本暂不支持移动主屋，原存档已保留。');
        if(!exact(command,['type','anchor']))fail('INVALID_COMMAND','主屋位置参数无效。');
        if(!integer(expectedRevision)||expectedRevision!==state.revision)fail('REVISION_CONFLICT','请先重新读取建造存档。');
        const building=prepareBuildingSnapshotForCottage(state);
        // A matching revision alone is insufficient: callers must supply the
        // complete validated layout used for their occupancy decision. Compare
        // structure rather than property insertion order, then trust our copy.
        const equal=(a,b)=>a===b||!!a&&!!b&&typeof a==='object'&&typeof b==='object'&&Array.isArray(a)===Array.isArray(b)&&Object.keys(a).length===Object.keys(b).length&&Object.keys(a).every(k=>Object.hasOwn(b,k)&&equal(a[k],b[k]));
        if(!cottageOccupancy||![5,6].includes(cottageOccupancy.buildings?.schemaVersion)||!equal(cottageOccupancy.buildings,building))fail('REVISION_CONFLICT','农场布局已变化或不完整，请重新读取。');
        try{state=prepareCottageBuildingMove(building,command.anchor,{expectedRevision,occupancy:{...cottageOccupancy,buildings:building}}).next;}
        catch(cause){throw new BuildingError(cause.code??'INVALID_OCCUPANCY',cause.message,cause);}
      }else if(command.type==='removeOriginalPath'||command.type==='restoreOriginalPath'){
        if(!exact(command,['type','tileId'])||typeof command.tileId!=='string')fail('INVALID_COMMAND','道路参数无效。');
        if(!integer(expectedRevision)||expectedRevision!==state.revision)fail('REVISION_CONFLICT','请先重新读取建造存档。');
        // Decode through the existing validator against the exact captured raw
        // value, without granting the temporary store write access to storage.
        let legacyRaw;try{legacyRaw=storage.getItem(PLAYER_PATHS_SAVE_KEY);}catch(cause){throw new BuildingError('STORAGE_READ','读取旧道路存档失败。',cause);}
        let paths;try{paths=createPlayerPathStore({storage:{getItem:()=>legacyRaw,setItem:()=>{throw new Error('read only');}}}).load();}
        catch{fail('LEGACY_PATH_STATE','旧道路存档无法读取，原内容已保留。');}
        if(paths.removedOriginalTiles.length)fail('LEGACY_PATH_STATE','旧道路移除记录需要先迁移，原内容已保留。');
        // Compare fields rather than JSON property ordering; reject incomplete,
        // stale or malformed caller snapshots even when the saved key is absent.
        if(!exact(playerPaths,['schemaVersion','revision','tiles','removedOriginalTiles'])||playerPaths.schemaVersion!==paths.schemaVersion||playerPaths.revision!==paths.revision||!Array.isArray(playerPaths.tiles)||!Array.isArray(playerPaths.removedOriginalTiles)||playerPaths.removedOriginalTiles.length!==0||playerPaths.tiles.length!==paths.tiles.length||playerPaths.tiles.some((t,i)=>!exact(t,['tileId','style'])||t.tileId!==paths.tiles[i].tileId||t.style!==paths.tiles[i].style))fail('REVISION_CONFLICT','道路状态已变化或未提供，请重新读取。');
        checkedLegacyPathRaw=legacyRaw;
        let occupied=originalOccupied;
        if(command.type==='restoreOriginalPath'){
          if(!Array.isArray(originalOccupied))fail('INVALID_OCCUPANCY','无法确认土地是否空闲。');
          try{occupied=[...originalOccupied,...furnitureObstacles(state.objects),...treeObstacles(state.trees??[]),...paths.tiles.map(t=>originalPathTileRect(t.tileId))];}
          catch{fail('INVALID_OCCUPANCY','无法确认土地、家具和树木的位置。');}
        }
        try{state.removedOriginalTiles=editOriginalPath(state.removedOriginalTiles??[],{type:command.type==='removeOriginalPath'?'remove':'restore',tileId:command.tileId},{occupied});}
        catch(cause){throw new BuildingError('ORIGINAL_PATH_EDIT',cause.message,cause);}
        state.trees??=[];state.originalTrees??=readOriginalTreeState(undefined);
      }else if(command.type==='plantTree'){
        if(!exact(command,['type','kind','tileId'])||!Object.hasOwn(TREE_TYPES,command.kind))fail('INVALID_COMMAND','树木类型无效。');
        const result=checkTreePlacement(command.tileId,{trees:state.trees??[],objects:state.objects,occupiedPlots,roadTiles,originalTrees:state.originalTrees,removedOriginalTiles:state.removedOriginalTiles,cottageLayout:cottageLayoutFromBuilding(state)});if(!result.ok)fail(result.code,result.message);
        const day=resourceDay(calendar),cost=TREE_TYPES[command.kind].woodCost;
        if(state.materials.wood<cost)fail('INSUFFICIENT_MATERIALS','材料不足。');
        if((state.trees?.length??0)>=1000||state.nextId>=999999999)fail('OBJECT_LIMIT','树木数量已达上限。');
        state.materials.wood-=cost;(state.trees??=[]).push({id:`tree-${state.nextId++}`,kind:command.kind,tileId:command.tileId,plantedDay:day});
      }else if(command.type==='removeTree'){
        if(!exact(command,['type','id'])||typeof command.id!=='string'||!/^tree-[1-9]\d{0,8}$/.test(command.id))fail('INVALID_COMMAND','树木参数无效。');
        const i=(state.trees??[]).findIndex(t=>t.id===command.id);if(i<0)fail('NOT_FOUND','树木不存在。');
        const cost=TREE_TYPES[state.trees[i].kind].woodCost;if(state.materials.wood>Number.MAX_SAFE_INTEGER-cost)fail('MATERIAL_LIMIT','材料数量已达上限。');
        delete state.resourceReadyDays[state.trees[i].id];state.trees.splice(i,1);state.materials.wood+=cost;
      }else if(command.type==='gatherTree'){
        if(!exact(command,['type','id'])||typeof command.id!=='string')fail('INVALID_COMMAND','树木参数无效。');
        if(!integer(expectedRevision)||expectedRevision!==state.revision)fail('REVISION_CONFLICT','请先重新读取建造存档。');
        const tree=(state.trees??[]).find(t=>t.id===command.id);if(!tree)fail('NOT_FOUND','树木不存在。');
        const tile=tileFromId(tree.tileId),day=resourceDay(calendar);
        if(!playerPosition||!Number.isFinite(playerPosition.x)||!Number.isFinite(playerPosition.y)||Math.hypot(playerPosition.x-tile.x,playerPosition.y-tile.y)>=95)fail('TOO_FAR','请先走近树木。');
        if(treeGrowthStage(tree,day)!=='mature')fail('NOT_MATURE','树木长成后才能拾取落枝。');
        if(day<state.resourceLastDay)fail('DAY_ROLLBACK','游戏日期早于上次采集日期，无法采集。');
        if(day<(state.resourceReadyDays[tree.id]??0))fail('RESOURCE_RESTING','落枝还在恢复，请过几天再来。');
        if(state.materials.wood>Number.MAX_SAFE_INTEGER-2)fail('MATERIAL_LIMIT','材料数量已达上限。');
        state.materials.wood+=2;state.resourceReadyDays[tree.id]=day+3;state.resourceLastDay=day;
      }else if(command.type==='removeOriginalTree'){
        if(!exact(command,['type','id'])||typeof command.id!=='string')fail('INVALID_COMMAND','树木参数无效。');
        if(!integer(expectedRevision)||expectedRevision!==state.revision)fail('REVISION_CONFLICT','请先重新读取建造存档。');
        const tree=ORIGINAL_FARM_TREES.find(t=>t.id===command.id);
        if(!tree)fail('NOT_FOUND','树木不存在。');
        if(!playerPosition||!Number.isFinite(playerPosition.x)||!Number.isFinite(playerPosition.y)||Math.hypot(playerPosition.x-tree.x,playerPosition.y-tree.y)>100)fail('TOO_FAR','请先走近树木。');
        let next;try{next=removeOriginalTree(state.originalTrees,tree.id);}catch{fail('NOT_FOUND','树木已经移除。');}
        const wood=3;if(state.materials.wood>Number.MAX_SAFE_INTEGER-wood)fail('MATERIAL_LIMIT','材料数量已达上限。');
        state.originalTrees=next;state.trees??=[];state.materials.wood+=wood;
      }else if(command.type==='gather'){
        if(!exact(command,['type','nodeId'])||typeof command.nodeId!=='string'||!Object.hasOwn(RESOURCE_NODES,command.nodeId))fail('INVALID_COMMAND','采集点不存在。');
        const node=RESOURCE_NODES[command.nodeId],day=resourceDay(calendar);
        if(node.kind==='wood'&&!activeOriginalTreeResourceNodes(state.originalTrees).includes(command.nodeId))fail('NOT_FOUND','采集点已经移除。');
        if(!playerPosition||!Number.isFinite(playerPosition.x)||!Number.isFinite(playerPosition.y)||Math.hypot(playerPosition.x-node.x,playerPosition.y-node.y)>100)fail('TOO_FAR','请先走近采集点。');
        if(day<state.resourceLastDay)fail('DAY_ROLLBACK','游戏日期早于上次采集日期，无法采集。');
        if(day<(state.resourceReadyDays[command.nodeId]??0))fail('RESOURCE_RESTING','资源正在恢复，请过几天再来。');
        if(state.materials[node.kind]>Number.MAX_SAFE_INTEGER-node.amount)fail('MATERIAL_LIMIT','材料数量已达上限。');
        state.materials[node.kind]+=node.amount;
        state.resourceReadyDays[command.nodeId]=day+node.respawnDays;state.resourceLastDay=day;
      }else if(command.type==='place'){
        if(!(exact(command,['type','kind','tileId'])||exact(command,['type','kind','tileId','orientation']))||typeof command.kind!=='string'||!Object.hasOwn(BUILDINGS,command.kind)||!validFurnitureOrientation(command.kind,command.orientation))fail('INVALID_COMMAND','家具类型无效。');
        requirePlacement(command.tileId,command.kind,undefined,command.orientation);
        if(state.objects.length>=1000||state.nextId>=999999999)fail('OBJECT_LIMIT','家具数量已达上限。');
        const cost=BUILDINGS[command.kind].cost;
        if(state.materials.wood<cost.wood||state.materials.stone<cost.stone)fail('INSUFFICIENT_MATERIALS','材料不足。');
        state.materials.wood-=cost.wood;state.materials.stone-=cost.stone;
        state.objects.push({id:`object-${state.nextId++}`,kind:command.kind,tileId:command.tileId,...(command.orientation==='side'?{orientation:'side'}:{})});
      }else if(command.type==='move'){
        if(!(exact(command,['type','id','tileId'])||exact(command,['type','id','tileId','orientation']))||!validId(command.id))fail('INVALID_COMMAND','家具参数无效。');
        const object=state.objects.find(o=>o.id===command.id);if(!object)fail('NOT_FOUND','家具不存在。');
        const orientation=command.orientation??object.orientation;
        if(!validFurnitureOrientation(object.kind,orientation))fail('INVALID_COMMAND','家具方向无效。');
        requirePlacement(command.tileId,object.kind,object.id,orientation);object.tileId=command.tileId;
        if(orientation==='side')object.orientation='side';else delete object.orientation;
      }else if(command.type==='rotate'){
        if(!exact(command,['type','id'])||!validId(command.id))fail('INVALID_COMMAND','家具参数无效。');
        const object=state.objects.find(o=>o.id===command.id);if(!object)fail('NOT_FOUND','家具不存在。');
        if(object.kind!=='bench')fail('INVALID_COMMAND','这个家具暂不支持旋转。');
        const orientation=object.orientation==='side'?'normal':'side';
        requirePlacement(object.tileId,object.kind,object.id,orientation);
        if(orientation==='side')object.orientation='side';else delete object.orientation;
      }else if(command.type==='remove'){
        if(!exact(command,['type','id'])||!validId(command.id))fail('INVALID_COMMAND','家具参数无效。');
        const i=state.objects.findIndex(o=>o.id===command.id);if(i<0)fail('NOT_FOUND','家具不存在。');
        const object=state.objects[i],cost=BUILDINGS[object.kind].cost;
        if(state.materials.wood>Number.MAX_SAFE_INTEGER-cost.wood||state.materials.stone>Number.MAX_SAFE_INTEGER-cost.stone)fail('MATERIAL_LIMIT','材料数量已达上限。');
        state.objects.splice(i,1);
        state.materials.wood+=cost.wood;state.materials.stone+=cost.stone;
      }else fail('INVALID_COMMAND','未知建造操作。');
      if(command.type!=='moveCottage'){
        if(state.revision===Number.MAX_SAFE_INTEGER)fail('REVISION_LIMIT','建造存档版本已达上限。');
        state.revision++;
      }
      state.schemaVersion=state.schemaVersion===6?6:state.removedOriginalTiles!==undefined?5:state.originalTrees!==undefined?4:state.trees===undefined?2:3;validate(state);
      if(read()!==raw)fail('REVISION_CONFLICT','建造存档已更新，请重试。');
      if(checkedLegacyPathRaw!==undefined){let current;try{current=storage.getItem(PLAYER_PATHS_SAVE_KEY);}catch(cause){throw new BuildingError('STORAGE_READ','读取旧道路存档失败。',cause);}if(current!==checkedLegacyPathRaw)fail('REVISION_CONFLICT','道路存档已更新，请重试。');}
      try{storage.setItem(BUILDING_SAVE_KEY,JSON.stringify(state));}catch(cause){throw new BuildingError('STORAGE_WRITE','建造保存失败，操作未保存。',cause);}
      return clone(state);
    }
  });
}
