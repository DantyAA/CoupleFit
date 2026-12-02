/** Local construction prototype. One storage key contains both materials and
 * placed objects so a write cannot charge without placing. The caller supplies
 * a fresh snapshot of occupied farm plots; cross-key/tab checks are not atomic.
 */
import {canTill, tileFromId} from './farm-geometry.mjs';
import {furnitureObstacles, validFurnitureOrientation} from './furniture-collision.mjs';
import {farmFurnitureOverlap} from './farm-furniture-geometry.mjs';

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
  if(s?.schemaVersion!==1&&s?.schemaVersion!==2)fail('UNSUPPORTED_SCHEMA','建造存档版本不支持，原内容已保留。');
  if(!(exact(s,['schemaVersion','revision','nextId','materials','objects'])||exact(s,['schemaVersion','revision','nextId','materials','objects','resourceReadyDays','resourceLastDay']))||!integer(s.revision)||!integer(s.nextId)||s.nextId<1||s.nextId>999999999
    ||!exact(s.materials,['wood','stone'])||!integer(s.materials.wood)||!integer(s.materials.stone)
    ||!Array.isArray(s.objects)||s.objects.length>1000
    ||!s.objects.every(o=>(exact(o,['id','kind','tileId'])||(s.schemaVersion===2&&exact(o,['id','kind','tileId','orientation'])&&o.orientation==='side'&&o.kind==='bench'))&&validId(o.id)&&Number(o.id.slice(7))<s.nextId&&typeof o.kind==='string'&&Object.hasOwn(BUILDINGS,o.kind)&&typeof o.tileId==='string'&&canTill(tileFromId(o.tileId)))
    ||new Set(s.objects.map(o=>o.id)).size!==s.objects.length||new Set(s.objects.map(o=>o.tileId)).size!==s.objects.length
    ||(s.resourceReadyDays!==undefined&&(!s.resourceReadyDays||typeof s.resourceReadyDays!=='object'||Array.isArray(s.resourceReadyDays)||!Object.entries(s.resourceReadyDays).every(([id,day])=>Object.hasOwn(RESOURCE_NODES,id)&&integer(day))))
    ||(s.resourceLastDay!==undefined&&!integer(s.resourceLastDay)))
    fail('CORRUPT_SAVE','建造存档格式异常，原内容已保留。');
  // Migrate in memory only; the original is preserved until the next successful write.
  if(s.resourceReadyDays===undefined)s.resourceReadyDays={};
  if(s.resourceLastDay===undefined)s.resourceLastDay=0;
  return s;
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
export function checkBuildingPlacement(tileId,{kind,orientation,objects=[],occupiedPlots=[],ignoreId}={}){
  const tile=typeof tileId==='string'?tileFromId(tileId):null;
  if(!tile||!canTill(tile))return {ok:false,code:'INVALID_GROUND',message:'请选择远离道路、水面和树木的草地。'};
  if(typeof kind!=='string'||!Object.hasOwn(BUILDINGS,kind)||!validFurnitureOrientation(kind,orientation)||!Array.isArray(objects)||objects.some(o=>!o||!validId(o.id)||typeof o.kind!=='string'||!Object.hasOwn(BUILDINGS,o.kind)||!validFurnitureOrientation(o.kind,o.orientation)||typeof o.tileId!=='string'||!tileFromId(o.tileId))||!Array.isArray(occupiedPlots)||occupiedPlots.some(p=>!p||!Number.isFinite(p.x)||!Number.isFinite(p.y)))
    return {ok:false,code:'INVALID_OCCUPANCY',message:'无法确认当前土地是否空闲。'};
  if(objects.some(o=>o.id!==ignoreId&&o.tileId===tileId))return {ok:false,code:'OCCUPIED',message:'这里已经摆放了家具。'};
  const [candidate]=furnitureObstacles([{id:'candidate',kind,tileId,orientation}]);
  // canTill reserves a 48px tile; extend that conservative test for any
  // portion of the furniture footprint protruding beyond the tile.
  const extraX=Math.max(0,(candidate.width-48)/2),extraY=Math.max(0,(candidate.height-48)/2);
  if([-extraX,extraX].some(dx=>[-extraY,extraY].some(dy=>!canTill({x:tile.x+dx,y:tile.y+dy}))))
    return {ok:false,code:'INVALID_GROUND',message:'家具太靠近道路、水面或树木。'};
  if(furnitureObstacles(objects.filter(o=>o.id!==ignoreId)).some(r=>candidate.x<=r.x+r.width&&candidate.x+candidate.width>=r.x&&candidate.y<=r.y+r.height&&candidate.y+candidate.height>=r.y))
    return {ok:false,code:'OCCUPIED',message:'这里太靠近其他家具了。'};
  try{if(farmFurnitureOverlap(occupiedPlots,[{id:'candidate',kind,tileId,orientation}]))return {ok:false,code:'FARM_OCCUPIED',message:'这里靠近农田或作物，请选择其他草地。'};}catch{return {ok:false,code:'INVALID_OCCUPANCY',message:'无法确认当前土地是否空闲。'};}
  return {ok:true,tile};
}
export function createBuildingStore({storage}={}){
  if(storage===undefined){try{storage=globalThis.localStorage;}catch(cause){throw new BuildingError('STORAGE_UNAVAILABLE','本机建造存档不可用。',cause);}}
  if(!storage||typeof storage.getItem!=='function'||typeof storage.setItem!=='function')fail('STORAGE_UNAVAILABLE','本机建造存档不可用。');
  const read=()=>{try{return storage.getItem(BUILDING_SAVE_KEY);}catch(cause){throw new BuildingError('STORAGE_READ','读取建造存档失败。',cause);}};
  const decode=raw=>{if(raw===null)return initial();let state;try{state=JSON.parse(raw);}catch(cause){throw new BuildingError('CORRUPT_SAVE','建造存档无法解析，原内容已保留。',cause);}return validate(state);};
  return Object.freeze({
    load(){return clone(decode(read()));},
    commit(command,{expectedRevision,occupiedPlots,calendar,playerPosition}={}){
      const raw=read(),state=decode(raw);
      if(expectedRevision!==undefined&&(!integer(expectedRevision)||expectedRevision!==state.revision))fail('REVISION_CONFLICT','建造存档已更新，请重新读取。');
      if(!command||typeof command!=='object'||Array.isArray(command))fail('INVALID_COMMAND','未知建造操作。');
      const requirePlacement=(tileId,kind,ignoreId,orientation)=>{
        // Explicitly require a farm snapshot; omitting it silently risks crops.
        if(!Array.isArray(occupiedPlots))fail('INVALID_OCCUPANCY','无法确认当前土地是否空闲。');
        const result=checkBuildingPlacement(tileId,{kind,orientation,objects:state.objects,occupiedPlots,ignoreId});
        if(!result.ok)fail(result.code,result.message);
      };
      if(command.type==='gather'){
        if(!exact(command,['type','nodeId'])||typeof command.nodeId!=='string'||!Object.hasOwn(RESOURCE_NODES,command.nodeId))fail('INVALID_COMMAND','采集点不存在。');
        const node=RESOURCE_NODES[command.nodeId],day=resourceDay(calendar);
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
      if(state.revision===Number.MAX_SAFE_INTEGER)fail('REVISION_LIMIT','建造存档版本已达上限。');
      state.revision++;state.schemaVersion=2;validate(state);
      if(read()!==raw)fail('REVISION_CONFLICT','建造存档已更新，请重试。');
      try{storage.setItem(BUILDING_SAVE_KEY,JSON.stringify(state));}catch(cause){throw new BuildingError('STORAGE_WRITE','建造保存失败，操作未保存。',cause);}
      return clone(state);
    }
  });
}
