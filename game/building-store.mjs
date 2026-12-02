/** Local construction prototype. One storage key contains both materials and
 * placed objects so a write cannot charge without placing. The caller supplies
 * a fresh snapshot of occupied farm plots; cross-key/tab checks are not atomic.
 */
import {canTill, tileFromId} from './farm-geometry.mjs';

export const BUILDING_SAVE_KEY = 'couplefit-building-v1';
export const BUILDINGS = Object.freeze({
  bench: Object.freeze({name:'木长椅', cost:Object.freeze({wood:4,stone:0})}),
  lantern: Object.freeze({name:'庭院灯', cost:Object.freeze({wood:2,stone:2})}),
  planter: Object.freeze({name:'花箱', cost:Object.freeze({wood:3,stone:2})})
});
export class BuildingError extends Error {
  constructor(code,message,cause){super(message,{cause});this.name='BuildingError';this.code=code;}
}
const fail=(code,message)=>{throw new BuildingError(code,message);};
const integer=n=>Number.isSafeInteger(n)&&n>=0;
const exact=(o,keys)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).sort().join(',')===[...keys].sort().join(',');
const clone=s=>JSON.parse(JSON.stringify(s));
const validId=id=>typeof id==='string'&&/^object-[1-9]\d{0,8}$/.test(id);
const initial=()=>({schemaVersion:1,revision:0,nextId:1,materials:{wood:12,stone:8},objects:[]});
function validate(s){
  if(s?.schemaVersion!==1)fail('UNSUPPORTED_SCHEMA','建造存档版本不支持，原内容已保留。');
  if(!exact(s,['schemaVersion','revision','nextId','materials','objects'])||!integer(s.revision)||!integer(s.nextId)||s.nextId<1||s.nextId>999999999
    ||!exact(s.materials,['wood','stone'])||!integer(s.materials.wood)||!integer(s.materials.stone)
    ||!Array.isArray(s.objects)||s.objects.length>1000
    ||!s.objects.every(o=>exact(o,['id','kind','tileId'])&&validId(o.id)&&Number(o.id.slice(7))<s.nextId&&Object.hasOwn(BUILDINGS,o.kind)&&canTill(tileFromId(o.tileId)))
    ||new Set(s.objects.map(o=>o.id)).size!==s.objects.length||new Set(s.objects.map(o=>o.tileId)).size!==s.objects.length)
    fail('CORRUPT_SAVE','建造存档格式异常，原内容已保留。');
  return s;
}
/** Farm plots must include both tilled tiles and legacy planted plots, as
 * world coordinates. Conservative 48px padding keeps their artwork clear. */
export function checkBuildingPlacement(tileId,{objects=[],occupiedPlots=[],ignoreId}={}){
  const tile=tileFromId(tileId);
  if(!tile||!canTill(tile))return {ok:false,code:'INVALID_GROUND',message:'请选择远离道路、水面和树木的草地。'};
  if(!Array.isArray(objects)||objects.some(o=>!o||!validId(o.id)||!tileFromId(o.tileId))||!Array.isArray(occupiedPlots)||occupiedPlots.some(p=>!p||!Number.isFinite(p.x)||!Number.isFinite(p.y)))
    return {ok:false,code:'INVALID_OCCUPANCY',message:'无法确认当前土地是否空闲。'};
  if(objects.some(o=>o.id!==ignoreId&&o.tileId===tileId))return {ok:false,code:'OCCUPIED',message:'这里已经摆放了家具。'};
  if(occupiedPlots.some(p=>Math.abs(p.x-tile.x)<48&&Math.abs(p.y-tile.y)<48))return {ok:false,code:'FARM_OCCUPIED',message:'这里靠近农田或作物，请选择其他草地。'};
  return {ok:true,tile};
}
export function createBuildingStore({storage}={}){
  if(storage===undefined){try{storage=globalThis.localStorage;}catch(cause){throw new BuildingError('STORAGE_UNAVAILABLE','本机建造存档不可用。',cause);}}
  if(!storage||typeof storage.getItem!=='function'||typeof storage.setItem!=='function')fail('STORAGE_UNAVAILABLE','本机建造存档不可用。');
  const read=()=>{try{return storage.getItem(BUILDING_SAVE_KEY);}catch(cause){throw new BuildingError('STORAGE_READ','读取建造存档失败。',cause);}};
  const decode=raw=>{if(raw===null)return initial();let state;try{state=JSON.parse(raw);}catch(cause){throw new BuildingError('CORRUPT_SAVE','建造存档无法解析，原内容已保留。',cause);}return validate(state);};
  return Object.freeze({
    load(){return clone(decode(read()));},
    commit(command,{expectedRevision,occupiedPlots}={}){
      const raw=read(),state=decode(raw);
      if(expectedRevision!==undefined&&(!integer(expectedRevision)||expectedRevision!==state.revision))fail('REVISION_CONFLICT','建造存档已更新，请重新读取。');
      if(!command||typeof command!=='object'||Array.isArray(command))fail('INVALID_COMMAND','未知建造操作。');
      const requirePlacement=(tileId,ignoreId)=>{
        // Explicitly require a farm snapshot; omitting it silently risks crops.
        if(!Array.isArray(occupiedPlots))fail('INVALID_OCCUPANCY','无法确认当前土地是否空闲。');
        const result=checkBuildingPlacement(tileId,{objects:state.objects,occupiedPlots,ignoreId});
        if(!result.ok)fail(result.code,result.message);
      };
      if(command.type==='place'){
        if(!exact(command,['type','kind','tileId'])||!Object.hasOwn(BUILDINGS,command.kind))fail('INVALID_COMMAND','家具类型无效。');
        requirePlacement(command.tileId);
        if(state.objects.length>=1000||state.nextId>=999999999)fail('OBJECT_LIMIT','家具数量已达上限。');
        const cost=BUILDINGS[command.kind].cost;
        if(state.materials.wood<cost.wood||state.materials.stone<cost.stone)fail('INSUFFICIENT_MATERIALS','材料不足。');
        state.materials.wood-=cost.wood;state.materials.stone-=cost.stone;
        state.objects.push({id:`object-${state.nextId++}`,kind:command.kind,tileId:command.tileId});
      }else if(command.type==='move'){
        if(!exact(command,['type','id','tileId'])||!validId(command.id))fail('INVALID_COMMAND','家具参数无效。');
        const object=state.objects.find(o=>o.id===command.id);if(!object)fail('NOT_FOUND','家具不存在。');
        requirePlacement(command.tileId,object.id);object.tileId=command.tileId;
      }else if(command.type==='remove'){
        if(!exact(command,['type','id'])||!validId(command.id))fail('INVALID_COMMAND','家具参数无效。');
        const i=state.objects.findIndex(o=>o.id===command.id);if(i<0)fail('NOT_FOUND','家具不存在。');
        const [object]=state.objects.splice(i,1),cost=BUILDINGS[object.kind].cost;
        state.materials.wood+=cost.wood;state.materials.stone+=cost.stone;
      }else fail('INVALID_COMMAND','未知建造操作。');
      state.revision++;validate(state);
      if(read()!==raw)fail('REVISION_CONFLICT','建造存档已更新，请重试。');
      try{storage.setItem(BUILDING_SAVE_KEY,JSON.stringify(state));}catch(cause){throw new BuildingError('STORAGE_WRITE','建造保存失败，操作未保存。',cause);}
      return clone(state);
    }
  });
}
