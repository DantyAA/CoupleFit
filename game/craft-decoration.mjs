/**
 * Pure rules for placing workshop decorations in the farm save.
 *
 * Persist BOTH returned fields in the same farm snapshot under its existing
 * write lock and revision check. Never persist these fields into building-store:
 * localStorage cannot atomically commit two keys. Farm/building collision
 * snapshots are advisory across keys and must be rechecked by the caller.
 */
import {validateWorkshop} from './life-workshop.mjs';
import {checkBuildingPlacement} from './building-store.mjs';
import {canTill, tileFromId} from './farm-geometry.mjs';

export const CRAFT_DECORATIONS = Object.freeze({
  wooden_charm:Object.freeze({name:'木雕小挂饰'}),
  woven_coaster:Object.freeze({name:'编织杯垫'}),
  pebble_ornament:Object.freeze({name:'彩石摆件'})
});
const integer = n => Number.isSafeInteger(n) && n>=0;
const exact = (o,keys) => o && typeof o==='object' && !Array.isArray(o) && Object.keys(o).sort().join(',') === [...keys].sort().join(',');
const fail = (code,message) => {const error=new Error(message);error.code=code;throw error;};
const copy = value => JSON.parse(JSON.stringify(value));
const validId = id => typeof id==='string' && /^craft-[1-9]\d{0,8}$/.test(id);
export function createCraftDecorations(){return {schemaVersion:1,nextId:1,objects:[]};}
export function validateCraftDecorations(state){
  if (!exact(state,['schemaVersion','nextId','objects']) || state.schemaVersion!==1 ||
      !integer(state.nextId) || state.nextId<1 || state.nextId>999999999 ||
      !Array.isArray(state.objects) || state.objects.length>1000 ||
      !state.objects.every(o=>exact(o,['id','product','tileId']) && validId(o.id) &&
        Number(o.id.slice(6))<state.nextId && Object.hasOwn(CRAFT_DECORATIONS,o.product) &&
        typeof o.tileId==='string' && canTill(tileFromId(o.tileId))) ||
      new Set(state.objects.map(o=>o.id)).size!==state.objects.length ||
      new Set(state.objects.map(o=>o.tileId)).size!==state.objects.length)
    fail('INVALID_DECORATIONS','手作摆件存档无效，原内容已保留。');
  return state;
}

/**
 * place {type,product,tileId}; pickUp {type,id}; move {type,id,tileId}.
 * A conservative planter footprint reserves room for each decoration; the
 * caller must render it and include that footprint in navigation/collision.
 * No I/O occurs; inputs are not mutated, even when a command fails.
 */
export function applyCraftDecoration(workshop,decorations,command,{occupiedPlots,buildingObjects}={}){
  validateWorkshop(workshop);validateCraftDecorations(decorations);
  if (!command || typeof command!=='object' || Array.isArray(command)) fail('INVALID_COMMAND','手作操作无效。');
  const nextWorkshop=copy(workshop),nextDecorations=copy(decorations);
  const check = (tileId,ignoreId) => {
    if (!Array.isArray(occupiedPlots) || !Array.isArray(buildingObjects)) fail('INVALID_OCCUPANCY','无法确认土地与家具状态。');
    // The building validator requires its own ID format. Shadow IDs do not
    // escape this check; all craft footprints use the conservative planter.
    const shadows=nextDecorations.objects.filter(o=>o.id!==ignoreId)
      .map((o,i)=>({id:`object-${900000000+i}`,kind:'planter',tileId:o.tileId}));
    const result=checkBuildingPlacement(tileId,{kind:'planter',objects:[...buildingObjects,...shadows],occupiedPlots});
    if (!result.ok) fail(result.code,result.message);
  };
  if (command.type==='place'){
    if (!exact(command,['type','product','tileId']) || !Object.hasOwn(CRAFT_DECORATIONS,command.product)) fail('INVALID_COMMAND','摆件类型无效。');
    if (nextWorkshop.products[command.product]<1) fail('INSUFFICIENT_PRODUCTS','还没有这个手作摆件。');
    if (nextDecorations.objects.length>=1000 || nextDecorations.nextId>=999999999) fail('OBJECT_LIMIT','手作摆件数量已达上限。');
    check(command.tileId);
    nextWorkshop.products[command.product]--;
    nextDecorations.objects.push({id:`craft-${nextDecorations.nextId++}`,product:command.product,tileId:command.tileId});
  }else if(command.type==='pickUp'){
    if (!exact(command,['type','id']) || !validId(command.id)) fail('INVALID_COMMAND','摆件参数无效。');
    const i=nextDecorations.objects.findIndex(o=>o.id===command.id);
    if(i<0) fail('NOT_FOUND','找不到这个手作摆件。');
    const product=nextDecorations.objects[i].product;
    if (nextWorkshop.products[product]>=Number.MAX_SAFE_INTEGER) fail('INVENTORY_LIMIT','工坊库存已满。');
    nextDecorations.objects.splice(i,1);nextWorkshop.products[product]++;
  }else if(command.type==='move'){
    if (!exact(command,['type','id','tileId']) || !validId(command.id)) fail('INVALID_COMMAND','摆件参数无效。');
    const object=nextDecorations.objects.find(o=>o.id===command.id);
    if(!object) fail('NOT_FOUND','找不到这个手作摆件。');
    check(command.tileId,object.id);object.tileId=command.tileId;
  }else fail('INVALID_COMMAND','未知手作操作。');
  validateWorkshop(nextWorkshop);validateCraftDecorations(nextDecorations);
  return {workshop:nextWorkshop,decorations:nextDecorations};
}
