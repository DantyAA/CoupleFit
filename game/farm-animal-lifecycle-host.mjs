import {FARM_ANIMAL_DATA_CATALOG} from './farm-animal-data-host.mjs';
import {createFarmAnimalState,validateFarmAnimalState,farmAnimalDayUpdate} from './ported/animals/farm-animal.mjs';
const copy=x=>JSON.parse(JSON.stringify(x)),integer=n=>Number.isSafeInteger(n)&&n>=0;
const fail=code=>{const e=new Error(code);e.code=code;throw e;};
const catalog=FARM_ANIMAL_DATA_CATALOG;
const productIds=()=>[...new Set(Object.values(catalog).flatMap(d=>(d.ProduceItemIds??[]).map(e=>e.ItemId)))];
function add(bank,item){if(!item||!productIds().includes(item.itemId)||![0,1,2,4].includes(item.quality)||!integer(item.count)||item.count<1)fail('INVALID_ANIMAL_PRODUCE');const key=item.itemId+'@'+item.quality;if((bank[key]??0)>Number.MAX_SAFE_INTEGER-item.count)fail('ANIMAL_PRODUCE_LIMIT');bank[key]=(bank[key]??0)+item.count;}
export function projectAnimalCareLegacy(state){const base=copy(state);base.schemaVersion=1;delete base.collectedProduce;for(const a of Object.values(base.animals)){delete a.lifecycle;delete a.storedProduce;}return base;}
export function validateAnimalLifecycleLedger(state){if(state.schemaVersion!==2||!state.collectedProduce||Array.isArray(state.collectedProduce)||typeof state.collectedProduce!=='object'||Object.keys(state).sort().join(',')!==['schemaVersion','day','homes','animals','collectedProduce'].sort().join(','))fail('INVALID_ANIMAL_LIFECYCLE_LEDGER');for(const [key,count]of Object.entries(state.collectedProduce)){const i=key.lastIndexOf('@');if(!productIds().includes(key.slice(0,i))||!['0','1','2','4'].includes(key.slice(i+1))||!integer(count))fail('INVALID_ANIMAL_PRODUCE_INDEX');}for(const a of Object.values(state.animals)){validateFarmAnimalState(a.lifecycle);if(!Array.isArray(a.storedProduce))fail('INVALID_ANIMAL_STORED_PRODUCE');let total=0;for(const batch of a.storedProduce){const allowed=[...(catalog[a.species]?.ProduceItemIds??[]),...(catalog[a.species]?.DeluxeProduceItemIds??[])].map(e=>e.ItemId);if(!allowed.includes(batch.itemId))fail('ANIMAL_SPECIES_PRODUCE_MISMATCH');const temp={};add(temp,batch);total+=batch.count;}if(total!==a.stored)fail('ANIMAL_STORED_PRODUCE_MISMATCH');}return state;}
/** Read-only calls never upgrade. This explicit pure conversion is committed
 * only as part of a successful opt-in animal command. Existing stock is q0. */
export function upgradeAnimalCare(state,inventory){if(state.schemaVersion===2)return validateAnimalLifecycleLedger(copy(state));if(state.schemaVersion!==1)fail('UNSUPPORTED_ANIMAL_SCHEMA');const next=copy(state);next.schemaVersion=2;next.collectedProduce={};for(const id of productIds()){const n=inventory[id]??0;if(!integer(n))fail('INVALID_ANIMAL_INVENTORY');if(n)add(next.collectedProduce,{itemId:id,quality:0,count:n});}for(const a of Object.values(next.animals)){const d=catalog[a.species];a.lifecycle=createFarmAnimalState({age:Math.max(0,d.DaysToMature),daysSinceLastLay:a.progress});a.storedProduce=a.stored?[{itemId:d.ProduceItemIds[0].ItemId,quality:0,count:a.stored}]:[];}return validateAnimalLifecycleLedger(next);}
/** Quality index is metadata of the same physical inventory, never a second
 * spendable balance. External consumers spend low quality first deterministically. */
export function reconcileAnimalProduceTotals(input,inventory){const state=copy(validateAnimalLifecycleLedger(input));for(const id of productIds()){const total=inventory[id]??0;if(!integer(total))fail('INVALID_ANIMAL_INVENTORY');const indexed=[0,1,2,4].reduce((n,q)=>n+(state.collectedProduce[id+'@'+q]??0),0);if(!Number.isSafeInteger(indexed))fail('ANIMAL_PRODUCE_LIMIT');if(total>indexed)fail('ANIMAL_PRODUCE_UNTRACKED_INCREASE');let consume=indexed-total;for(const q of [0,1,2,4]){const key=id+'@'+q,n=Math.min(consume,state.collectedProduce[key]??0);if(n){state.collectedProduce[key]-=n;consume-=n;}}}return state;}
function randomFor(seed){let h=2166136261;for(const c of seed)h=Math.imul(h^c.charCodeAt(0),16777619)>>>0;return()=>{h=(Math.imul(h,1664525)+1013904223)>>>0;return h/4294967296;};}
export function applyAnimalLifecycleCommand(input,inventory,command,{legacyApply,legacyValidate,grazing={},rng,professions=[],dailyLuck=0,checkCondition}={}){
 let state=reconcileAnimalProduceTotals(upgradeAnimalCare(input,inventory),inventory);legacyValidate(projectAnimalCareLegacy(state));let nextInventory={...inventory};const before=copy(state);
 if(command.type==='advanceDay'){
  if(Object.keys(command).sort().join(',')!=='type')fail('INVALID_COMMAND');if(state.day===Number.MAX_SAFE_INTEGER)fail('DAY_LIMIT');
  for(const [id,a]of Object.entries(state.animals)){const d=catalog[a.species],life=copy(a.lifecycle),g=grazing[id];if(g){if(!integer(g.friendship)||g.friendship>1000||!integer(g.happiness)||g.happiness>255)fail('INVALID_GRAZING_PROGRESS');life.friendship=Math.max(life.friendship,g.friendship);life.happiness=Math.max(life.happiness,g.happiness);}const fed=a.fedDay===state.day||d.GrassEatAmount<1,cared=a.caredDay===state.day;if(fed)life.fullness=255;if(cared)life.happiness=255;const result=farmAnimalDayUpdate(life,d,{rng:typeof rng==='function'?()=>rng(id,state.day):randomFor('animal:'+id+':'+state.day),professions,dailyLuck,checkCondition,eligible:fed&&cared&&a.stored<99});a.lifecycle=result.state;for(const batch of result.produce){if(a.stored+batch.count>99)fail('ANIMAL_STORAGE_FULL');a.storedProduce.push({itemId:batch.itemId,quality:batch.quality,count:batch.count});a.stored+=batch.count;}a.progress=Math.min(Math.max(0,d.DaysToProduce-1),a.lifecycle.daysSinceLastLay);}
  state.day++;
 }else{
  const result=legacyApply(projectAnimalCareLegacy(state),inventory,command);nextInventory=result.farmInventory;
  state={...result.animalCare,schemaVersion:2,collectedProduce:state.collectedProduce};
  for(const [id,a]of Object.entries(state.animals)){const old=before.animals[id];if(old){a.lifecycle=copy(old.lifecycle);a.storedProduce=copy(old.storedProduce);}else{a.lifecycle=createFarmAnimalState();a.storedProduce=[];}
   const collected=old&&old.stored>a.stored;if(collected){for(const batch of old.storedProduce)add(state.collectedProduce,batch);a.storedProduce=[];a.lifecycle.currentProduce=null;}
  }
 }
 validateAnimalLifecycleLedger(state);legacyValidate(projectAnimalCareLegacy(state));state=reconcileAnimalProduceTotals(state,nextInventory);return{animalCare:state,farmInventory:nextInventory};
}

/** Load boundary: exact equality, never repair a lower/corrupt persisted total. */
export function assertAnimalProduceTotals(state,inventory){validateAnimalLifecycleLedger(state);for(const id of productIds()){const total=inventory[id]??0,indexed=[0,1,2,4].reduce((n,q)=>n+(state.collectedProduce[id+'@'+q]??0),0);if(!integer(total)||!Number.isSafeInteger(indexed)||total!==indexed)fail('ANIMAL_PRODUCE_TOTAL_MISMATCH');}return state;}
