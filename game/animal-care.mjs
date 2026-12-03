/**
 * Farm animal life rules; pure snapshots, no timers or persistence.
 * Callers must serialize read/modify/write and atomically persist BOTH returned
 * values with the explicit game-day advance. Never use this as a health ledger.
 * Animals never lose care or health when a day is missed or the app is closed.
 */
import {FARM_ANIMAL_CARE_CATALOG} from './farm-animal-data-host.mjs';
import {applyAnimalLifecycleCommand,projectAnimalCareLegacy,validateAnimalLifecycleLedger} from './farm-animal-lifecycle-host.mjs';
export {upgradeAnimalCare,reconcileAnimalProduceTotals,assertAnimalProduceTotals} from './farm-animal-lifecycle-host.mjs';
export const ANIMAL_HOMES = Object.freeze({
  coop: Object.freeze({ name:'温暖鸡舍', capacity:4, species:Object.freeze(['hen']) }),
  barn: Object.freeze({ name:'舒适畜舍', capacity:4, species:Object.freeze(['cow','sheep']) })
});
export const ANIMAL_SPECIES = FARM_ANIMAL_CARE_CATALOG;
const MAX_HOMES=40, MAX_ANIMALS=160, MAX_STORED=99;
const safeInt=n=>Number.isSafeInteger(n)&&n>=0;
const id=v=>typeof v==='string'&&/^[a-zA-Z0-9_-]{1,40}$/.test(v)&&!['__proto__','prototype','constructor'].includes(v);
const name=v=>typeof v==='string'&&v.trim()===v&&v.length>0&&v.length<=24&&!/[\u0000-\u001f\u007f]/.test(v);
const record=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const exact=(v,keys)=>record(v)&&Object.keys(v).sort().join(',')===[...keys].sort().join(',');
const fail=(code,message)=>{const error=new Error(message);error.code=code;throw error;};
const clone=value=>JSON.parse(JSON.stringify(value));

export function createAnimalCare() {
  return {schemaVersion:1, day:1, homes:{}, animals:{}};
}

/** Reject unknown versions and invalid saves rather than overwrite them. */
function validateLegacyAnimalCare(state) {
  if (!exact(state,['schemaVersion','day','homes','animals']) || state.schemaVersion!==1 ||
      !safeInt(state.day) || state.day<1 || !record(state.homes) || !record(state.animals) ||
      Object.keys(state.homes).length>MAX_HOMES || Object.keys(state.animals).length>MAX_ANIMALS)
    fail('INVALID_ANIMAL_STATE','动物家园状态无效。');
  for (const [key,home] of Object.entries(state.homes)) {
    if (!id(key)||!exact(home,['type'])||!Object.hasOwn(ANIMAL_HOMES,home.type))
      fail('INVALID_ANIMAL_STATE','动物住所无效。');
  }
  const occupants=Object.create(null);
  for (const [key,animal] of Object.entries(state.animals)) {
    const animalKeys=['species','name','homeId','fedDay','caredDay','progress','stored'];
    // careDays is optional so pre-existing v1 snapshots stay readable.
    if (!id(key)||!(exact(animal,animalKeys)||exact(animal,[...animalKeys,'careDays']))||
        !Object.hasOwn(ANIMAL_SPECIES,animal.species)||!name(animal.name)||!id(animal.homeId)||
        !Object.hasOwn(state.homes,animal.homeId)||!safeInt(animal.fedDay)||animal.fedDay>state.day||
        !safeInt(animal.caredDay)||animal.caredDay>state.day||!safeInt(animal.progress)||
        animal.progress>=ANIMAL_SPECIES[animal.species].days||!safeInt(animal.stored)||animal.stored>MAX_STORED||
        (Object.hasOwn(animal,'careDays')&&(!safeInt(animal.careDays)||animal.careDays>1000000)))
      fail('INVALID_ANIMAL_STATE','动物状态无效。');
    const home=state.homes[animal.homeId];
    if (!ANIMAL_HOMES[home.type].species.includes(animal.species)) fail('INVALID_ANIMAL_STATE','动物和住所不匹配。');
    occupants[animal.homeId]=(occupants[animal.homeId]||0)+1;
    if (occupants[animal.homeId]>ANIMAL_HOMES[home.type].capacity) fail('INVALID_ANIMAL_STATE','动物住所已满。');
  }
  return state;
}

/** Read-only feedback; older animals start recording new care from zero. */
export function getAnimalCareFeedback(state, animalId) {
  validateAnimalCare(state);
  if (!id(animalId)||!Object.hasOwn(state.animals,animalId)) fail('ANIMAL_NOT_FOUND','找不到这只动物。');
  const animal=state.animals[animalId], days=animal.careDays??0;
  const thresholds=[0,3,10,25,50,100];
  const level=thresholds.reduce((current,threshold,index)=>days>=threshold?index+1:current,1);
  const next=thresholds[level]??null;
  return {
    careDays:days, bondLevel:level, nextBondAt:next,
    fedToday:animal.fedDay===state.day, caredToday:animal.caredDay===state.day,
    productionProgress:animal.progress, productionDays:ANIMAL_SPECIES[animal.species].days,
    stored:animal.stored, storageFull:animal.stored===MAX_STORED
  };
}

/**
 * Commands: addHome {id,homeType}; removeHome {id}; adopt {id,species,name,homeId};
 * rename {id,name}; move {id,homeId}; feed {id}; care {id}; advanceDay;
 * collect {id}; feedAll; careAll; collectAll. Construction/adoption costs are deliberately caller-owned.
 * The day advances only by command; fed and cared animals advance production,
 * which waits in the animal's home until collected. Missing a day never reduces
 * progress, removes a product, or penalizes the animal. Inventory is local farm
 * inventory, not health points. Input snapshots are never mutated on failure.
 */
function applyLegacyAnimalCareCommand(state, farmInventory, command) {
  validateAnimalCare(state);
  if (!record(farmInventory) || !Object.entries(farmInventory).every(([key,value])=>id(key)&&safeInt(value)))
    fail('INVALID_INVENTORY','农场库存无效。');
  if (!record(command)) fail('INVALID_COMMAND','动物照护操作无效。');
  const next=clone(state), inventory={...farmInventory};
  const animalFor=key=>{
    if (!id(key)||!Object.hasOwn(next.animals,key)) fail('ANIMAL_NOT_FOUND','找不到这只动物。');
    return next.animals[key];
  };
  const destination=(homeId,species,exclude)=>{
    if (!id(homeId)||!Object.hasOwn(next.homes,homeId)) fail('HOME_NOT_FOUND','找不到这座住所。');
    const home=next.homes[homeId], config=ANIMAL_HOMES[home.type];
    if (!config.species.includes(species)) fail('WRONG_HOME','这座住所不适合这只动物。');
    if (Object.entries(next.animals).filter(([key,a])=>key!==exclude&&a.homeId===homeId).length>=config.capacity)
      fail('HOME_FULL','这座住所已经住满了。');
  };
  switch(command.type) {
    case 'addHome':
      if (!exact(command,['type','id','homeType'])||!id(command.id)||!Object.hasOwn(ANIMAL_HOMES,command.homeType)) fail('INVALID_COMMAND','住所参数无效。');
      if (Object.hasOwn(next.homes,command.id)) fail('HOME_EXISTS','住所已经存在。');
      if (Object.keys(next.homes).length>=MAX_HOMES) fail('HOME_LIMIT','住所数量已达上限。');
      next.homes[command.id]={type:command.homeType}; break;
    case 'removeHome':
      if (!exact(command,['type','id'])||!id(command.id)) fail('INVALID_COMMAND','住所参数无效。');
      if (!Object.hasOwn(next.homes,command.id)) fail('HOME_NOT_FOUND','找不到这座住所。');
      if (Object.values(next.animals).some(animal=>animal.homeId===command.id)) fail('HOME_OCCUPIED','请先为动物安排新家。');
      delete next.homes[command.id]; break;
    case 'adopt':
      if (!exact(command,['type','id','species','name','homeId'])||!id(command.id)||!Object.hasOwn(ANIMAL_SPECIES,command.species)||!name(command.name)) fail('INVALID_COMMAND','领养参数无效。');
      if (Object.hasOwn(next.animals,command.id)) fail('ANIMAL_EXISTS','这只动物已经在家园中。');
      if (Object.keys(next.animals).length>=MAX_ANIMALS) fail('ANIMAL_LIMIT','动物数量已达上限。');
      destination(command.homeId,command.species);
      next.animals[command.id]={species:command.species,name:command.name,homeId:command.homeId,fedDay:0,caredDay:0,progress:0,stored:0}; break;
    case 'rename': {
      if (!exact(command,['type','id','name'])||!name(command.name)) fail('INVALID_COMMAND','名字无效。');
      animalFor(command.id).name=command.name; break;
    }
    case 'move': {
      if (!exact(command,['type','id','homeId'])) fail('INVALID_COMMAND','住所参数无效。');
      const animal=animalFor(command.id); destination(command.homeId,animal.species,command.id); animal.homeId=command.homeId; break;
    }
    case 'feed': {
      if (!exact(command,['type','id'])) fail('INVALID_COMMAND','喂食参数无效。');
      const animal=animalFor(command.id), feed=ANIMAL_SPECIES[animal.species].feed;
      if (animal.fedDay===next.day) fail('ALREADY_FED','今天已经喂过了。');
      if (!Object.hasOwn(inventory,feed)||inventory[feed]<1) fail('INSUFFICIENT_FEED','饲料不足。');
      inventory[feed]--; animal.fedDay=next.day; break;
    }
    case 'care': {
      if (!exact(command,['type','id'])) fail('INVALID_COMMAND','照护参数无效。');
      const animal=animalFor(command.id);
      if (animal.caredDay===next.day) fail('ALREADY_CARED','今天已经陪伴过了。');
      animal.caredDay=next.day;
      animal.careDays=Math.min(1000000,(animal.careDays??0)+1); break;
    }
    case 'feedAll': {
      if (!exact(command,['type'])) fail('INVALID_COMMAND','喂食参数无效。');
      const pending=Object.values(next.animals).filter(animal=>animal.fedDay!==next.day);
      if (!pending.length) fail('ALREADY_FED','今天的伙伴都已经喂过了。');
      const needed=Object.create(null);
      for (const animal of pending) {
        const feed=ANIMAL_SPECIES[animal.species].feed;
        needed[feed]=(needed[feed]||0)+1;
      }
      for (const [feed,quantity] of Object.entries(needed))
        if ((inventory[feed]||0)<quantity) fail('INSUFFICIENT_FEED','饲料不足，未进行批量喂食。');
      for (const [feed,quantity] of Object.entries(needed)) inventory[feed]-=quantity;
      for (const animal of pending) animal.fedDay=next.day;
      break;
    }
    case 'careAll': {
      if (!exact(command,['type'])) fail('INVALID_COMMAND','照护参数无效。');
      const pending=Object.values(next.animals).filter(animal=>animal.caredDay!==next.day);
      if (!pending.length) fail('ALREADY_CARED','今天的伙伴都已经陪伴过了。');
      for (const animal of pending) {
        animal.caredDay=next.day;
        animal.careDays=Math.min(1000000,(animal.careDays??0)+1);
      }
      break;
    }
    case 'collectAll': {
      if (!exact(command,['type'])) fail('INVALID_COMMAND','收取参数无效。');
      const totals=Object.create(null);
      for (const animal of Object.values(next.animals)) {
        if (!animal.stored) continue;
        const product=ANIMAL_SPECIES[animal.species].product;
        totals[product]=(totals[product]||0)+animal.stored;
      }
      if (!Object.keys(totals).length) fail('NOT_READY','这里还没有可以收取的产物。');
      for (const [product,quantity] of Object.entries(totals))
        if ((inventory[product]||0)>Number.MAX_SAFE_INTEGER-quantity) fail('INVENTORY_LIMIT','物品数量已达上限。');
      for (const [product,quantity] of Object.entries(totals)) inventory[product]=(inventory[product]||0)+quantity;
      for (const animal of Object.values(next.animals)) animal.stored=0;
      break;
    }
    case 'advanceDay':
      if (!exact(command,['type'])) fail('INVALID_COMMAND','时间参数无效。');
      if (next.day===Number.MAX_SAFE_INTEGER) fail('DAY_LIMIT','游戏日已达上限。');
      for (const animal of Object.values(next.animals)) {
        // Full storage pauses progress without consuming it or discarding output.
        if (animal.fedDay===next.day && animal.caredDay===next.day && animal.stored<MAX_STORED) {
          animal.progress++;
          if (animal.progress>=ANIMAL_SPECIES[animal.species].days) { animal.progress=0; animal.stored++; }
        }
      }
      next.day++; break;
    case 'collect': {
      if (!exact(command,['type','id'])) fail('INVALID_COMMAND','收取参数无效。');
      const animal=animalFor(command.id), product=ANIMAL_SPECIES[animal.species].product;
      if (!animal.stored) fail('NOT_READY','这里还没有可以收取的产物。');
      const old=Object.hasOwn(inventory,product)?inventory[product]:0;
      if (old>Number.MAX_SAFE_INTEGER-animal.stored) fail('INVENTORY_LIMIT','物品数量已达上限。');
      inventory[product]=old+animal.stored; animal.stored=0; break;
    }
    default: fail('INVALID_COMMAND','未知动物照护操作。');
  }
  return {animalCare:next,farmInventory:inventory};
}

/** Schema2 reads are pure; old/non-capable writers may never modify it. */
export function validateAnimalCare(state){if(state?.schemaVersion===2||state?.schemaVersion===3||state?.schemaVersion===4){validateAnimalLifecycleLedger(state);validateLegacyAnimalCare(projectAnimalCareLegacy(state));return state;}return validateLegacyAnimalCare(state);}
export function applyAnimalCareCommand(state,inventory,command,options={}){if(state?.schemaVersion===2||state?.schemaVersion===3||state?.schemaVersion===4||options.supportsFarmAnimalLifecycle===true){if(options.supportsFarmAnimalLifecycle!==true)fail('ANIMAL_LIFECYCLE_CAPABILITY_REQUIRED','当前客户端尚不支持动物生命周期，请更新后再操作。');return applyAnimalLifecycleCommand(state,inventory,command,{...options,legacyApply:applyLegacyAnimalCareCommand,legacyValidate:validateLegacyAnimalCare});}return applyLegacyAnimalCareCommand(state,inventory,command);}
