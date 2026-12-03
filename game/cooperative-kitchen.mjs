import {planExistingRecipeCountConsumption} from './crafting-recipe-host.mjs';
/** Pure cooperative cooking. Caller reloads farm + room under one write lock.
 * Local actor context is not network authentication; no offline clock or rewards. */
import {validateInteriorLayout,validateInteriorActors,INTERIOR_CATALOG} from './interior-layout.mjs';
import {KITCHEN_STATIONS} from './interior-kitchen-stations.mjs';
export {KITCHEN_STATIONS} from './interior-kitchen-stations.mjs';
export const KITCHEN_STAGES=Object.freeze({raw:'待清洗食材',washed:'洗净食材',chopped:'切配食材',cooked:'煮好的汤',plated:'胡萝卜汤'});
export const KITCHEN_RECIPES=Object.freeze({carrot_soup:Object.freeze({name:'胡萝卜汤',ingredient:'carrot',amount:2})});
export const KITCHEN_PROCESS_STEPS=Object.freeze(Object.fromEntries(Object.entries(KITCHEN_STATIONS).filter(([,step])=>step.input).map(([kind,step])=>[kind,Object.freeze({input:step.input,output:step.output,durationMs:step.durationMs,label:({kitchen_sink:'清洗',kitchen_prep:'切配',kitchen_stove:'烹煮',kitchen_plating:'装盘'})[kind]})])));
export class CooperativeKitchenError extends Error{constructor(code,message=code){super(message);this.name='CooperativeKitchenError';this.code=code;}}
const fail=code=>{throw new CooperativeKitchenError(code);};
const uint=n=>Number.isSafeInteger(n)&&n>=0;
const id=v=>typeof v==='string'&&/^[A-Za-z0-9][A-Za-z0-9_-]{0,119}$/.test(v)&&!['__proto__','constructor','prototype'].includes(v);
const exact=(v,keys)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const copy=v=>JSON.parse(JSON.stringify(v));
export function validateCooperativeKitchen(k){
 if(!exact(k,['schemaVersion','revision','nextId','members','items','jobs'])||k.schemaVersion!==1||!uint(k.revision)||!uint(k.nextId)||k.nextId<1||k.nextId>999999999||!Array.isArray(k.members)||k.members.length<1||k.members.length>2||!k.members.every(id)||new Set(k.members).size!==k.members.length||!Array.isArray(k.items)||k.items.length>64||!Array.isArray(k.jobs)||k.jobs.length>32)fail('INVALID_KITCHEN');
 const ids=new Set(),locations=new Set();
 for(const item of k.items){
  if(!exact(item,['id','recipe','stage','location'])||!/^kitchen-[1-9]\d{0,8}$/.test(item.id)||Number(item.id.slice(8))>=k.nextId||ids.has(item.id)||!Object.hasOwn(KITCHEN_RECIPES,item.recipe)||!Object.hasOwn(KITCHEN_STAGES,item.stage))fail('INVALID_KITCHEN');ids.add(item.id);
  const l=item.location;let key;
  if(l?.type==='hand'&&exact(l,['type','actorId'])&&k.members.includes(l.actorId))key=`hand:${l.actorId}`;
  else if(l?.type==='station'&&exact(l,['type','furnitureId'])&&id(l.furnitureId))key=`station:${l.furnitureId}`;
  else if(l?.type==='table'&&exact(l,['type','furnitureId','slot'])&&id(l.furnitureId)&&uint(l.slot)&&l.slot<4&&item.stage==='plated')key=`table:${l.furnitureId}:${l.slot}`;
  else fail('INVALID_KITCHEN');if(locations.has(key))fail('INVALID_KITCHEN');locations.add(key);
 }
 const jobs=new Set();for(const job of k.jobs){const item=k.items.find(i=>i.id===job?.itemId);if(!exact(job,['itemId','stationId','remainingMs'])||!item||item.location.type!=='station'||item.location.furnitureId!==job.stationId||!uint(job.remainingMs)||job.remainingMs<1||job.remainingMs>6000||jobs.has(job.itemId))fail('INVALID_KITCHEN');jobs.add(job.itemId);}
 return true;
}
export function getKitchenOccupiedFurnitureIds(kitchen){if(kitchen===undefined)return [];validateCooperativeKitchen(kitchen);return [...new Set(kitchen.items.filter(i=>i.location.type!=='hand').map(i=>i.location.furnitureId))].sort();}
export function createCooperativeKitchen(members){const k={schemaVersion:1,revision:0,nextId:1,members:[...members],items:[],jobs:[]};validateCooperativeKitchen(k);return k;}
function validateContext(k,context){
 const {room,actors,actorId}=context??{};
 if(!validateInteriorLayout(room).ok||!validateInteriorActors(room,actors).ok||actors.length>2||!id(actorId)||!actors.some(a=>a.id===actorId)||!k.members.includes(actorId)||actors.some(a=>!k.members.includes(a.id)))fail('INVALID_KITCHEN_CONTEXT');
 const furniture=new Map(room.furniture.map(item=>[item.id,item]));
 for(const item of k.items){const l=item.location;if(l.type==='hand')continue;const f=furniture.get(l.furnitureId);if(!f||l.type==='station'&&!Object.hasOwn(KITCHEN_STATIONS,f.kind)||l.type==='table'&&(f.kind!=='table'||(room.surfaceItems??[]).some(d=>d.furnitureId===f.id&&d.slot===l.slot)))fail('INVALID_KITCHEN_CONTEXT');const station=KITCHEN_STATIONS[f.kind];if(l.type==='station'&&station.input&&![station.input,station.output].includes(item.stage))fail('INVALID_KITCHEN_CONTEXT');}
 for(const job of k.jobs){const item=k.items.find(i=>i.id===job.itemId),station=KITCHEN_STATIONS[furniture.get(job.stationId)?.kind];if(!station?.input||station.input!==item.stage||job.remainingMs>station.durationMs)fail('INVALID_KITCHEN_CONTEXT');}
 return {room,actors,actorId,furniture,actor:actors.find(a=>a.id===actorId)};
}
/** Returns cloned kitchen/inventory/dishes; rejected operations never mutate inputs.
 * Command is either {type:'kitchenTick',milliseconds} or kitchenAction with
 * action + strictly scoped furnitureId/slot/recipe. Identity comes from context.
 */
export function applyCooperativeKitchen(kitchen,inventory,dishes,command,{expectedRevision,context}={}){
 if(!kitchen){if(!Array.isArray(context?.actors))fail('INVALID_KITCHEN_CONTEXT');kitchen=createCooperativeKitchen(context.actors.map(a=>a.id));}
 validateCooperativeKitchen(kitchen);if(!uint(expectedRevision)||expectedRevision!==kitchen.revision)fail('REVISION_CONFLICT');if(kitchen.revision===Number.MAX_SAFE_INTEGER)fail('REVISION_LIMIT');
 const ctx=validateContext(kitchen,context),k=copy(kitchen),nextInventory=copy(inventory),nextDishes=copy(dishes);
 if(!uint(nextInventory?.carrot)||!uint(nextDishes?.carrot_soup))fail('INVALID_INVENTORY');
 const hand=()=>k.items.find(i=>i.location.type==='hand'&&i.location.actorId===ctx.actorId);
 const near=f=>{const spec=INTERIOR_CATALOG[f.kind],turned=f.rotation%180!==0,w=turned?spec.height:spec.width,h=turned?spec.width:spec.height;return Math.max(f.x-ctx.actor.x,0,ctx.actor.x-(f.x+w-1))+Math.max(f.y-ctx.actor.y,0,ctx.actor.y-(f.y+h-1))===1;};
 const target=(furnitureId,type)=>{const f=ctx.furniture.get(furnitureId);if(!f||(type==='table'?f.kind!=='table':!Object.hasOwn(KITCHEN_STATIONS,f.kind)))fail('INVALID_STATION');if(!near(f))fail('TOO_FAR');return f;};
 const requireHand=()=>{const item=hand();if(!item)fail('EMPTY_HAND');return item;};
 const fields=(required,optional=[])=>{if(!command||typeof command!=='object'||Array.isArray(command)||!required.every(key=>Object.hasOwn(command,key))||Object.keys(command).some(key=>![...required,...optional].includes(key)))fail('INVALID_COMMAND');};
 if(command?.type==='kitchenTick'){
  fields(['type','milliseconds']);if(!uint(command.milliseconds)||command.milliseconds<1||command.milliseconds>1000)fail('INVALID_TICK');if(!k.jobs.length)fail('NO_JOB');
  for(const job of [...k.jobs]){job.remainingMs=Math.max(0,job.remainingMs-command.milliseconds);if(job.remainingMs===0){const item=k.items.find(i=>i.id===job.itemId),f=ctx.furniture.get(job.stationId);item.stage=KITCHEN_STATIONS[f.kind].output;k.jobs.splice(k.jobs.indexOf(job),1);}}
 }else{
  if(command?.type!=='kitchenAction')fail('INVALID_COMMAND');
  switch(command.action){
   case 'takeIngredients':{
    fields(['type','action','recipe'],['furnitureId']);if(!Object.hasOwn(KITCHEN_RECIPES,command.recipe))fail('INVALID_RECIPE');if(command.furnitureId!==undefined){const f=target(command.furnitureId);if(f.kind!=='kitchen_counter')fail('INVALID_STATION');}
    if(hand())fail('HANDS_FULL');if(k.items.length>=64||k.nextId===999999999)fail('ITEM_LIMIT');const recipe=KITCHEN_RECIPES[command.recipe];if((nextInventory[recipe.ingredient]??0)<recipe.amount)fail('INSUFFICIENT_INGREDIENTS');const materials=planExistingRecipeCountConsumption('kitchen',command.recipe,nextInventory);Object.assign(nextInventory,materials.counts);k.items.push({id:`kitchen-${k.nextId++}`,recipe:command.recipe,stage:'raw',location:{type:'hand',actorId:ctx.actorId}});break;
   }
   case 'put':{
    fields(['type','action','furnitureId'],['itemId']);const f=target(command.furnitureId),item=requireHand();if(command.itemId!==undefined&&item.id!==command.itemId)fail('NOT_OWNER');if(k.items.some(i=>i.location.type==='station'&&i.location.furnitureId===f.id))fail('OCCUPIED');const spec=KITCHEN_STATIONS[f.kind];if(spec.input&&spec.input!==item.stage)fail('WRONG_STAGE');item.location={type:'station',furnitureId:f.id};break;
   }
   case 'start':{
    fields(['type','action','furnitureId']);const f=target(command.furnitureId),item=k.items.find(i=>i.location.type==='station'&&i.location.furnitureId===f.id),spec=KITCHEN_STATIONS[f.kind];if(!item)fail('EMPTY_STATION');if(k.jobs.some(j=>j.itemId===item.id))fail('BUSY');if(!spec.input||spec.input!==item.stage)fail('WRONG_STAGE');k.jobs.push({itemId:item.id,stationId:f.id,remainingMs:spec.durationMs});break;
   }
   case 'take':{
    fields(['type','action','furnitureId']);const f=target(command.furnitureId);if(hand())fail('HANDS_FULL');const item=k.items.find(i=>i.location.type==='station'&&i.location.furnitureId===f.id);if(!item)fail('EMPTY_STATION');if(k.jobs.some(j=>j.itemId===item.id))fail('BUSY');item.location={type:'hand',actorId:ctx.actorId};break;
   }
   case 'storeDish':case 'returnIngredients':{
    fields(['type','action']);const item=requireHand(),store=command.action==='storeDish';if(item.stage!==(store?'plated':'raw'))fail('WRONG_STAGE');const values=store?nextDishes:nextInventory,key=store?'carrot_soup':'carrot',amount=store?1:2;if(values[key]>Number.MAX_SAFE_INTEGER-amount)fail('INVENTORY_LIMIT');values[key]+=amount;k.items.splice(k.items.indexOf(item),1);break;
   }
   case 'serve':case 'takeServed':{
    fields(['type','action','furnitureId','slot']);const f=target(command.furnitureId,'table');if(!uint(command.slot)||command.slot>3)fail('INVALID_SLOT');const existing=k.items.find(i=>i.location.type==='table'&&i.location.furnitureId===f.id&&i.location.slot===command.slot);
    if(command.action==='serve'){const item=requireHand();if(item.stage!=='plated')fail('WRONG_STAGE');if(existing||(ctx.room.surfaceItems??[]).some(d=>d.furnitureId===f.id&&d.slot===command.slot))fail('OCCUPIED');item.location={type:'table',furnitureId:f.id,slot:command.slot};}
    else{if(hand())fail('HANDS_FULL');if(!existing)fail('EMPTY_STATION');existing.location={type:'hand',actorId:ctx.actorId};}break;
   }
   default:fail('INVALID_COMMAND');
  }
 }
 k.revision++;validateCooperativeKitchen(k);return {kitchen:k,inventory:nextInventory,dishes:nextDishes};
}
