/**
 * Island workshop rules. This module only transforms caller-provided snapshots.
 * It performs no I/O: persist the returned farm inventory and workshop state in
 * the SAME transaction, under the farm write lock. Never use it as a health
 * rewards ledger or as a cross-device authority.
 *
 * An occupied station stores its output until collected. Time advances only
 * when the game explicitly advances a day; closing the game is never a penalty.
 */
import {WORKSHOP_RECIPES,WORKSHOP_STATIONS,WORKSHOP_PRODUCTS} from './workshop-catalog.mjs';
export {WORKSHOP_RECIPES,WORKSHOP_STATIONS,WORKSHOP_PRODUCTS} from './workshop-catalog.mjs';
import {createMachineState,validateMachineState,applyMachineCommand,workshopMachineContext} from './machine-runtime.mjs';
import {assertItemInstance} from './ported/items/item.mjs';
import {grassHostRandom} from './grass-host.mjs';
import {createBigCraftableDataRegistry} from './big-craftable-data-host.mjs';
const workshopCraftables=createBigCraftableDataRegistry();
const registeredStation=type=>workshopCraftables.dataForItemId(type)!==null;
const MAX_STATIONS=100;
const validId=value=>typeof value==='string'&&/^[a-zA-Z0-9_-]{1,40}$/.test(value)&&!['__proto__','constructor','prototype'].includes(value);
const integer=value=>Number.isSafeInteger(value)&&value>=0;
const exact=(value,keys)=>value&&typeof value==='object'&&!Array.isArray(value)&&Object.keys(value).sort().join(',')===[...keys].sort().join(',');
const copy=value=>structuredClone(value);
const fail=(code,message)=>{const error=new Error(message);error.code=code;throw error;};
const products=Object.keys(WORKSHOP_PRODUCTS);
const item=(itemId,count=1)=>({itemId,count,quality:0,objectType:true,maxStack:999});
export function createWorkshop(){return {schemaVersion:3,stations:{},products:Object.fromEntries(products.map(id=>[id,0]))};}
/** Read-only legacy migration. Fixed own recipes already paid their input; rebuild
 * their held output without loading again, consuming again or rolling new loot. */
export function upgradeWorkshop(input){
 if(input?.schemaVersion===3)return input;
 if(input?.schemaVersion===2){const oldProducts=products.filter(id=>id!=='aged_roe');if(!exact(input.products,oldProducts)&&!exact(input.products,products))fail('INVALID_WORKSHOP','旧机器产品目录无效。');return validateWorkshop({...copy(input),schemaVersion:3,products:{aged_roe:0,...input.products}});}
 if(input?.schemaVersion!==1)return input;
 const legacy=['strawberry_preserve','carrot_pickle','pumpkin_flour'],withBerry=[...legacy,'wild_berry_preserve'],beforeAnimal=[...withBerry,'wooden_charm','woven_coaster','pebble_ornament'];
 if(!exact(input,['schemaVersion','stations','products'])||![legacy,withBerry,beforeAnimal,products.filter(id=>id!=='aged_roe'),products].some(keys=>exact(input.products,keys))||!Object.values(input.products).every(integer)||!input.stations||typeof input.stations!=='object'||Array.isArray(input.stations)||Object.keys(input.stations).length>MAX_STATIONS)fail('INVALID_WORKSHOP','旧工坊存档无效。');
 const state={schemaVersion:3,stations:{},products:{...Object.fromEntries(products.map(id=>[id,0])),...input.products}};
 for(const [id,station]of Object.entries(input.stations)){
  if(!validId(id)||!exact(station,['type','job'])||!registeredStation(station.type))fail('INVALID_WORKSHOP','旧工坊设施无效。');const machine=createMachineState();
  if(station.job!==null){const job=station.job,r=WORKSHOP_RECIPES[job?.recipe];if(!exact(job,['recipe','remainingDays'])||!r||r.station!==station.type||!integer(job.remainingDays)||job.remainingDays>r.days)fail('INVALID_WORKSHOP','旧加工任务无效。');machine.job={ruleId:job.recipe,item:item(r.product,r.output),remainingDays:job.remainingDays,remainingMinutes:0,ready:job.remainingDays===0,customData:null,spriteOffset:0};machine.lastInput=item(r.ingredient,r.amount);}
  state.stations[id]={type:station.type,machine};
 }
 if(!Object.hasOwn(state.stations,'craft'))state.stations.craft={type:'craft_bench',machine:createMachineState()};return validateWorkshop(state);
}
export function validateWorkshop(state){
 if(!exact(state,['schemaVersion','stations','products'])||state.schemaVersion!==3||!state.stations||typeof state.stations!=='object'||Array.isArray(state.stations)||Object.keys(state.stations).length>MAX_STATIONS||!exact(state.products,products)||!Object.values(state.products).every(integer))fail('INVALID_WORKSHOP','工坊状态无效。');
 for(const [id,station]of Object.entries(state.stations)){if(!validId(id)||!exact(station,['type','machine'])||!registeredStation(station.type))fail('INVALID_WORKSHOP','工坊设施无效。');validateMachineState(station.machine);const job=station.machine.job;if(job){assertItemInstance(job.item);const r=WORKSHOP_RECIPES[job.ruleId];if(!r||r.station!==station.type||job.item.itemId!==r.product||job.item.count!==r.output||job.remainingDays>r.days||job.remainingMinutes!==0||job.ready!==(job.remainingDays===0))fail('INVALID_WORKSHOP','机器规则、持有产物与实际设施不匹配。');}}
 return state;
}
/** UI-only compatibility projection: this job is never saved or advanced. */
export function getWorkshopView(workshop){const state=upgradeWorkshop(workshop);validateWorkshop(state);return {...state,stations:Object.fromEntries(Object.entries(state.stations).map(([id,s])=>[id,{type:s.type,job:s.machine.job?{recipe:s.machine.job.ruleId,remainingDays:s.machine.job.ready?0:Math.max(s.machine.job.remainingDays,Math.ceil(s.machine.job.remainingMinutes/1440))}:null}]))};}
export function applyWorkshopCommand(workshop,farmInventory,command,context={}){
 const migrated=upgradeWorkshop(workshop);validateWorkshop(migrated);if(!farmInventory||typeof farmInventory!=='object'||Array.isArray(farmInventory)||!Object.values(farmInventory).every(integer))fail('INVALID_INVENTORY','农场库存无效。');if(!command||typeof command!=='object'||Array.isArray(command))fail('INVALID_COMMAND','工坊操作无效。');const state=copy(migrated);let inventory={...farmInventory},itemInstances=context.itemInstances;
 const getStation=id=>{if(!validId(id)||!Object.hasOwn(state.stations,id))fail('STATION_NOT_FOUND','找不到这个设施。');return state.stations[id];};
 function run(id,recipeId,operation){const station=getStation(id),machineContext=workshopMachineContext(recipeId,{...context,itemInstances,rng:grassHostRandom(`machine:${id}:${station.machine.revision}:${operation.type}`)});let result;try{result=applyMachineCommand(station.machine,inventory,state.products,operation,machineContext);}catch(e){const messages={MACHINE_BUSY:'这个设施正在使用。',MACHINE_NOT_READY:'物品还在加工，或已经收取。',MACHINE_INPUT_COUNT_REQUIRED:'加工材料不足。',MACHINE_ADDITIONAL_INPUT_REQUIRED:'额外加工材料不足。',MACHINE_INVENTORY_LIMIT:'工坊库存已满。'};if(messages[e.code])e.message=messages[e.code];throw e;}if(!result.handled)fail('MACHINE_RULE_NOT_MATCHED','当前机器没有匹配这份配方。');station.machine=result.state;inventory=result.farmInventory;state.products=result.workshopProducts;if(result.itemInstances)itemInstances=result.itemInstances;}
 switch(command.type){
 case'addStation':if(!exact(command,['type','id','stationType'])||!validId(command.id)||!registeredStation(command.stationType))fail('INVALID_COMMAND','设施参数无效。');if(Object.hasOwn(state.stations,command.id))fail('STATION_EXISTS','这个位置已有设施。');if(Object.keys(state.stations).length>=MAX_STATIONS)fail('STATION_LIMIT','工坊设施已满。');state.stations[command.id]={type:command.stationType,machine:createMachineState()};break;
 case'removeStation':{if(!exact(command,['type','id']))fail('INVALID_COMMAND','设施参数无效。');const station=getStation(command.id);if(station.machine.job)fail('STATION_BUSY','请先收取加工完成的物品。');delete state.stations[command.id];break;}
 case'start':{if(!exact(command,['type','id','recipe'])||!Object.hasOwn(WORKSHOP_RECIPES,command.recipe))fail('INVALID_COMMAND','加工参数无效。');const station=getStation(command.id),r=WORKSHOP_RECIPES[command.recipe];if(station.type!==r.station)fail('WRONG_STATION','此设施无法加工这份配方。');if(!integer(inventory[r.ingredient])||inventory[r.ingredient]<r.amount)fail('INSUFFICIENT_INGREDIENTS','加工材料不足。');run(command.id,command.recipe,{type:'load',itemId:r.ingredient});break;}
 case'advanceDay':if(!exact(command,['type']))fail('INVALID_COMMAND','时间参数无效。');for(const [id,s]of Object.entries(state.stations))if(s.machine.job)run(id,s.machine.job.ruleId,{type:'advance',minutes:0,days:1,overnight:true});break;
 case'collect':{if(!exact(command,['type','id']))fail('INVALID_COMMAND','设施参数无效。');const station=getStation(command.id);if(!station.machine.job)fail('NO_JOB','设施里没有加工物品。');if(!station.machine.job.ready)fail('NOT_READY','物品还在加工中。');run(command.id,station.machine.job.ruleId,{type:'collect'});break;}
 default:fail('INVALID_COMMAND','未知工坊操作。');
 }
 validateWorkshop(state);return {workshop:state,farmInventory:inventory,...(itemInstances?{itemInstances}:{})};
}

/**
 * Sell a product for local farm coins, or use one as a shared picnic provision.
 * The returned picnic event is a description only: the caller must apply its
 * chosen companionship effect and persist it atomically with the new workshop
 * state. Nothing here grants health points or feeds a pet. All inputs remain
 * untouched, including on failure. Callers must serialize read/modify/write.
 *
 * sell: {type:'sell', product, quantity};
 * picnic: {type:'picnic', product}.
 */
export function useWorkshopProduct(workshop, farmCoins, command) {
  workshop=upgradeWorkshop(workshop);validateWorkshop(workshop);
  if (!integer(farmCoins)) fail('INVALID_COINS','经营币状态无效。');
  if (!command || typeof command!=='object' || Array.isArray(command) ||
      !Object.hasOwn(WORKSHOP_PRODUCTS,command.product)) fail('INVALID_COMMAND','加工品操作无效。');
  const product=WORKSHOP_PRODUCTS[command.product];
  let quantity;
  if (command.type==='sell' && exact(command,['type','product','quantity']) && Number.isSafeInteger(command.quantity) && command.quantity>0) quantity=command.quantity;
  else if (command.type==='picnic' && exact(command,['type','product']) && product.picnic) quantity=1;
  else fail('INVALID_COMMAND','加工品操作无效。');
  if (workshop.products[command.product]<quantity) fail('INSUFFICIENT_PRODUCTS','加工品数量不足。');
  let coins=farmCoins;
  if (command.type==='sell') {
    const proceeds=product.sell*quantity;
    if (!Number.isSafeInteger(proceeds) || !Number.isSafeInteger(coins+proceeds)) fail('COIN_LIMIT','经营币数量已达上限。');
    coins+=proceeds;
  }
  const next=copy(workshop);
  next.products[command.product]-=quantity;
  return {workshop:next,coins,event:command.type==='picnic'?{type:'picnic',product:command.product}:null};
}
