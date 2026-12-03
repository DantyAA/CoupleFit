import {contributeSourcePondRequest} from './ported/fishing/fish-pond-source-flow.mjs';
import {normalizeFishPondData,selectFishPondData} from './ported/data/fish-ponds/index.mjs';
import {createPondHabitat,pondHabitatView,applyPondHabitatUpgrade} from './ported/fishing/pond-habitat.mjs';
/** Unified farm fish authority. Old fish keys are immutable migration inputs. */
import {tileFromId} from './farm-grid.mjs';
import {createFishingStore,FISH,FISHING_SAVE_KEY,FISHING_SAVE_V2_KEY,FishingError} from './fishing-store.mjs';
import {aquacultureSaveRules} from './ported/fishing/aquaculture-save-rules.mjs';
import {checkFirstFacilityRemoval} from './ported/fishing/first-facility-removal.mjs';
import {createPondProduction,pondProductionView,applyPondProductionCommand} from './ported/fishing/pond-production.mjs';
import {advancePondProductionBatch} from './ported/fishing/pond-production-batch.mjs';
import {pondProductionRulesFor} from './ported/fishing/pond-production-data.mjs';
import {fishPondView} from './ported/fishing/pond-rules.mjs';
export const FISH_PRODUCE_CATALOG=Object.freeze({pond_roe:Object.freeze({name:'鱼塘鱼卵'})});
export const POND_PROJECT_DATA=Object.freeze(Object.keys(FISH).map(species=>normalizeFishPondData({Id:`CoupleFit_${species}`,RequiredTags:[`couplefit_fish_${species}`],Precedence:0,SpawnTime:3,ProducedItems:pondProductionRulesFor(FISH_PRODUCE_CATALOG).filter(r=>r.species===species).map(r=>({RequiredPopulation:r.minAdults,Chance:r.chance,ItemId:r.itemId,MinQuantity:r.minQuantity,MaxQuantity:r.maxQuantity})),PopulationGates:{5:['carrot 3'],7:['pumpkin 2']},CustomFields:{'couplefit.growth':'seasonal-points-6'}})));
export const POND_HABITAT_CONFIG=Object.freeze({upgrades:Object.freeze(Object.entries(POND_PROJECT_DATA[0].PopulationGates).map(([gate,[request]])=>{const [itemId,quantity]=request.split(' '),minAdults=Number(gate)-1;return{capacity:minAdults+2,minAdults,itemId,quantity:Number(quantity)};}))});
export const POND_REQUEST_CATALOG=Object.freeze({carrot:Object.freeze({name:'胡萝卜'}),pumpkin:Object.freeze({name:'南瓜'})});
export function pondHabitatFor(ledger,id){return ledger.habitats?.find(h=>h.pondId===id)??createPondHabitat({pondId:id});}
export function pondCapacityFor(ledger,id){return pondHabitatFor(ledger,id).capacity;}
const clone=s=>JSON.parse(JSON.stringify(s)),count=n=>Number.isSafeInteger(n)&&n>=0;
const exact=(s,keys)=>s&&typeof s==='object'&&!Array.isArray(s)&&Object.keys(s).sort().join(',')===[...keys].sort().join(',');
const fail=(code,message)=>{throw new FishingError(code,message)};
function memoryFishing(state,random=Math.random){const raw=JSON.stringify({schemaVersion:2,revision:state.revision,inventory:state.inventory,pending:state.pending,released:state.released,legacy:null});let result;return{store:createFishingStore({random,storage:{getItem:k=>k===FISHING_SAVE_V2_KEY?raw:null,setItem(k,v){if(k!==FISHING_SAVE_V2_KEY)throw Error('Unexpected fish write');result=JSON.parse(v)}}}),result:()=>result};}
export function fisherySnapshot(ledger){return{schemaVersion:3,revision:ledger.revision,inventory:ledger.inventory,pending:ledger.pending,released:ledger.released,ponds:ledger.ponds,tanks:ledger.tanks,habitats:ledger.habitats??[]};}
function productionFor(ledger,id){return ledger.production.find(p=>p.pondId===id)??createPondProduction({pondId:id});}
export function validateFarmFishery(ledger,calendar){
 if(!exact(ledger,['schemaVersion','revision','inventory','pending','released','ponds','tanks','production','produce','seed','legacy',...(ledger?.schemaVersion>=2?['habitats']:[]),...(ledger?.schemaVersion>=3?['requests','fishingExperience']:[])])||![1,2,3].includes(ledger.schemaVersion)||!count(ledger.revision)||!exact(ledger.legacy,['v1','v2'])||!Object.values(ledger.legacy).every(v=>v===null||typeof v==='string')||typeof ledger.seed!=='string'||!ledger.seed||!exact(ledger.produce,['pond_roe'])||!count(ledger.produce.pond_roe)||!Array.isArray(ledger.production))fail('CORRUPT_FISHERY','统一鱼篓存档异常，原内容已保留。');
 if(ledger.schemaVersion>=2){if(!Array.isArray(ledger.habitats))fail('INVALID_HABITAT','扩容记录无效。');const seen=new Set();for(const h of ledger.habitats){const pond=ledger.ponds.find(p=>p.id===h?.pondId);if(!pond||seen.has(h.pondId)||![4,6,8].includes(h.capacity)||h.capacity!==[4,6,8][h.stage])fail('INVALID_HABITAT','扩容记录与真实阶段不符。');seen.add(h.pondId);pondHabitatView({pond,habitat:h,config:POND_HABITAT_CONFIG,catalog:POND_REQUEST_CATALOG,inventory:{carrot:0,pumpkin:0}});}}
 if(ledger.schemaVersion>=3){if(!Array.isArray(ledger.requests)||!count(ledger.fishingExperience))fail('INVALID_POND_CONTRIBUTIONS','请求贡献账本无效。');const seen=new Set();for(const r of ledger.requests){const h=pondHabitatFor(ledger,r?.pondId),quote=POND_HABITAT_CONFIG.upgrades[h.stage];if(!exact(r,['pondId','stage','itemId','required','delivered'])||seen.has(r.pondId)||!ledger.ponds.some(p=>p.id===r.pondId)||!quote||r.stage!==h.stage+1||r.itemId!==quote.itemId||r.required!==quote.quantity||!count(r.delivered)||r.delivered<1||r.delivered>=r.required)fail('INVALID_POND_CONTRIBUTIONS','请求材料与当前扩容阶段不符。');seen.add(r.pondId);}}
 memoryFishing(ledger).store.load();aquacultureSaveRules.validate(fisherySnapshot(ledger));
 const seen=new Set();for(const state of ledger.production){if(seen.has(state?.pondId)||!ledger.ponds.some(p=>p.id===state?.pondId))fail('CORRUPT_FISHERY','鱼塘产物记录不属于已有鱼塘。');seen.add(state.pondId);pondProductionView({state,pond:aquacultureSaveRules.read(fisherySnapshot(ledger),{kind:'pond',pondId:state.pondId}),catalog:FISH_PRODUCE_CATALOG,inventory:ledger.produce,inventoryRevision:ledger.revision,canAdd:canAddProduce},{calendar});}return ledger;
}
export function assertFisheryLegacy(ledger,storage){if(storage.getItem(FISHING_SAVE_KEY)!==ledger.legacy.v1||storage.getItem(FISHING_SAVE_V2_KEY)!==ledger.legacy.v2)fail('LEGACY_FISHERY_CHANGED','旧版鱼篓发生变化，已暂停修改，请刷新处理冲突。');}
export function readFarmFishery(farm,storage=globalThis.localStorage){
 if(farm.fishery){validateFarmFishery(farm.fishery,farm.calendar);assertFisheryLegacy(farm.fishery,storage);return clone(farm.fishery);}
 const v1=storage.getItem(FISHING_SAVE_KEY),v2=storage.getItem(FISHING_SAVE_V2_KEY),old=createFishingStore({storage}).load();
 if(storage.getItem(FISHING_SAVE_KEY)!==v1||storage.getItem(FISHING_SAVE_V2_KEY)!==v2)fail('REVISION_CONFLICT','旧鱼篓已变化，请重新读取。');
 const ledger={schemaVersion:1,revision:old.revision,inventory:old.inventory,pending:old.pending,released:old.released??Object.fromEntries(Object.keys(FISH).map(id=>[id,0])),ponds:[],tanks:[],production:[],produce:{pond_roe:0},seed:JSON.stringify(['couplefit-local-pond-v1',farm.legacy,farm.calendar,v1,v2]),legacy:{v1,v2}};
 return validateFarmFishery(ledger,farm.calendar);
}
export function canAddProduce(id,n,inventory){return Object.hasOwn(FISH_PRODUCE_CATALOG,id)&&count(n)&&count((inventory[id]??0)+n);}
export function readFishFacility(farm,storage,target){const ledger=readFarmFishery(farm,storage),snapshot=fisherySnapshot(ledger);return{ledger,[target.kind]:aquacultureSaveRules.read(snapshot,target),...(target.kind==='pond'?{production:productionFor(ledger,target.pondId)}:{})};}
export function checkFarmFishFacilityRemoval({farm,storage,target,facilityRevision}){try{const {ledger,...records}=readFishFacility(farm,storage,target),record=records[target.kind];return checkFirstFacilityRemoval({target,facility:{...target,revision:facilityRevision},fishingSnapshot:fisherySnapshot(ledger),calendar:farm.calendar,expectedFacilityRevision:facilityRevision,expectedRevision:record.revision,expectedProductionRevision:records.production?.revision,pondProduction:{enabled:true,state:records.production},tankAccessories:{enabled:false,contents:[]}});}catch{return{ok:false,code:'OCCUPANCY_UNKNOWN'}}}
export function requireFishFacility(buildings,target,context){
 if(!context||context.buildingRevision!==buildings.revision)fail('FACILITY_REVISION_CONFLICT','设施已经变化，请重新打开。');
 if(target?.kind==='pond'){const object=buildings.objects.find(o=>o.id===target.pondId&&o.kind==='fish_pond');if(!object)fail('TARGET_CHANGED','养殖塘已被收回。');const p=tileFromId(object.tileId);if(!context.playerPosition||!Number.isFinite(context.playerPosition.x)||!Number.isFinite(context.playerPosition.y)||Math.hypot(context.playerPosition.x-p.x,context.playerPosition.y-p.y)>155)fail('NOT_AUTHORIZED','请先走近养殖塘。');return object;}
 if(target?.kind==='tank'){const room=buildings.interiors?.[target.homeId],item=room?.furniture.find(f=>f.id===target.furnitureId&&f.kind==='fish_tank');if(!item||context.homeId!==target.homeId)fail('TARGET_CHANGED','展示缸或住所已变化。');const a=context.actors?.find(a=>a.id===context.actorId),w=item.rotation%180?1:2,h=item.rotation%180?2:1;if(!a||!(((a.x===item.x-1||a.x===item.x+w)&&a.y>=item.y&&a.y<item.y+h)||((a.y===item.y-1||a.y===item.y+h)&&a.x>=item.x&&a.x<item.x+w)))fail('NOT_AUTHORIZED','请先走近展示缸。');return item;}
 fail('INVALID_TARGET','无法确认水产设施。');
}
export function applyFarmFisheryCommand(farm,ledger,action,{buildings,context,random=Math.random}={}){
 const next={...clone(ledger),schemaVersion:3,habitats:clone(ledger.habitats??[]),requests:clone(ledger.requests??[]),fishingExperience:ledger.fishingExperience??0};if(!action||typeof action.type!=='string')fail('INVALID_COMMAND','水产操作无效。');
 if(action.expectedInventoryRevision!==ledger.revision)fail('INVENTORY_REVISION_CONFLICT','鱼篓已更新，请重新选择。');
 if(action.type==='fishing'){
  const wrapper=memoryFishing(ledger,random);const saved=wrapper.store.commit(action.command,{expectedRevision:ledger.revision,now:action.now,weather:action.weather,season:farm.calendar.season});Object.assign(next,{revision:saved.revision,inventory:saved.inventory,pending:saved.pending,released:saved.released});
 }else if(action.type==='transfer'){
  requireFishFacility(buildings,action.target,context);if(action.expectedFacilityRevision!==buildings.revision)fail('FACILITY_REVISION_CONFLICT','设施已更新。');
  const result=aquacultureSaveRules.apply(fisherySnapshot(ledger),{...action,calendar:farm.calendar,pondCapacity:action.target.kind==='pond'?pondCapacityFor(ledger,action.target.pondId):undefined});Object.assign(next,result);next.revision++;
  if(action.target.kind==='pond'&&!next.production.some(p=>p.pondId===action.target.pondId))next.production.push(createPondProduction({pondId:action.target.pondId}));
 }else if(action.type==='contribute'){
  requireFishFacility(buildings,action.target,context);if(action.target.kind!=='pond'||action.expectedFacilityRevision!==buildings.revision||action.expectedMaterialRevision!==farm.revision)fail('REVISION_CONFLICT','请求或材料已变化。');
  const pond=aquacultureSaveRules.read(fisherySnapshot(ledger),action.target),habitat=pondHabitatFor(ledger,pond.id),quote=POND_HABITAT_CONFIG.upgrades[habitat.stage];
  if(!quote||pond.revision!==action.expectedRevision||habitat.revision!==action.expectedHabitatRevision||pond.adults<quote.minAdults)fail('POND_REQUEST_CHANGED','当前人口或扩容请求已变化。');
  const progress=ledger.requests?.find(r=>r.pondId===pond.id),delivered=progress?.delivered??0;
  const source=contributeSourcePondRequest({neededItem:{itemId:quote.itemId},neededItemCount:quote.quantity-delivered,hasCompletedRequest:false,maxOccupants:habitat.capacity,daysSinceSpawn:0},{itemId:quote.itemId,availableCount:farm.inventory[quote.itemId]??0,spawnTime:3,maximumForUnlocked:()=>quote.capacity});
  if(source.completed){const result=applyPondHabitatUpgrade({pond,habitat,config:POND_HABITAT_CONFIG,catalog:POND_REQUEST_CATALOG,inventory:{...farm.inventory,[quote.itemId]:farm.inventory[quote.itemId]+delivered},inventoryRevision:farm.revision},{type:'confirmUpgrade',request:{pondId:pond.id,stage:habitat.stage+1,...quote}},{calendar:farm.calendar,expectedPondRevision:pond.revision,expectedRevision:habitat.revision,expectedInventoryRevision:farm.revision});farm.inventory=result.inventory;next.ponds=next.ponds.filter(p=>p.id!==pond.id).concat(result.pond);next.habitats=next.habitats.filter(h=>h.pondId!==pond.id).concat(result.habitat);next.requests=next.requests.filter(r=>r.pondId!==pond.id);next.fishingExperience+=source.experience;
  }else{farm.inventory[quote.itemId]--;next.requests=next.requests.filter(r=>r.pondId!==pond.id).concat({pondId:pond.id,stage:habitat.stage+1,itemId:quote.itemId,required:quote.quantity,delivered:delivered+1});}next.revision++;
 }else if(action.type==='upgrade'){
  requireFishFacility(buildings,action.target,context);if(action.target.kind!=='pond'||action.expectedFacilityRevision!==buildings.revision)fail('FACILITY_REVISION_CONFLICT','鱼塘已更新。');
  const pond=aquacultureSaveRules.read(fisherySnapshot(ledger),action.target),habitat=pondHabitatFor(ledger,pond.id);if(ledger.requests?.some(r=>r.pondId===pond.id))fail('PARTIAL_REQUEST_ACTIVE','已经交付部分材料，请继续逐件交付。');
  const result=applyPondHabitatUpgrade({pond,habitat,config:POND_HABITAT_CONFIG,catalog:POND_REQUEST_CATALOG,inventory:farm.inventory,inventoryRevision:farm.revision},action.command,{calendar:farm.calendar,expectedPondRevision:action.expectedRevision,expectedRevision:action.expectedHabitatRevision,expectedInventoryRevision:action.expectedMaterialRevision});
  farm.inventory=result.inventory;next.ponds=next.ponds.filter(p=>p.id!==pond.id).concat(result.pond);next.habitats=next.habitats.filter(h=>h.pondId!==pond.id).concat(result.habitat);next.revision++;next.fishingExperience+=35;
 }else if(action.type==='collectProduce'){
  requireFishFacility(buildings,action.target,context);if(action.target.kind!=='pond'||action.expectedFacilityRevision!==buildings.revision)fail('FACILITY_REVISION_CONFLICT','鱼塘已更新。');
  const pond=aquacultureSaveRules.read(fisherySnapshot(ledger),action.target),production=productionFor(ledger,action.target.pondId);
  const result=applyPondProductionCommand({state:production,pond,catalog:FISH_PRODUCE_CATALOG,inventory:ledger.produce,inventoryRevision:ledger.revision,canAdd:canAddProduce},{type:'collect'},{calendar:farm.calendar,expectedRevision:action.expectedProductionRevision,expectedPondRevision:action.expectedRevision,expectedInventoryRevision:action.expectedInventoryRevision});next.produce=result.inventory;next.production=next.production.filter(p=>p.pondId!==production.pondId).concat(result.state);next.revision++;
 }else fail('INVALID_COMMAND','未知水产操作。');
 validateFarmFishery(next,farm.calendar);return next;
}
function dailyRoll(seed,id,day){let h=2166136261;for(const c of `${seed}|pond-production-v1|${id}|${day}`){h^=c.charCodeAt(0);h=Math.imul(h,16777619);}return(h>>>0)/4294967296;}
export function advanceFarmFishery(ledger,previousCalendar,nextCalendar,buildings){
 const entries=buildings.objects.filter(o=>o.kind==='fish_pond').map(o=>{const stored=ledger.ponds.find(p=>p.id===o.id);if(!stored)return null;const production=ledger.production.find(p=>p.pondId===o.id);return{pond:fishPondView(stored,{calendar:nextCalendar,capacity:pondCapacityFor(ledger,stored.id)}),authorized:true,state:production??null,initialize:!production,rules:(selectFishPondData(POND_PROJECT_DATA,[`couplefit_fish_${stored.species}`])?.ProducedItems??[]).map(r=>({species:stored.species,minAdults:r.RequiredPopulation,itemId:r.ItemId,chance:r.Chance,minQuantity:r.MinQuantity,maxQuantity:r.MaxQuantity}))};}).filter(Boolean);
 const proposals=advancePondProductionBatch({entries,previousCalendar,nextCalendar,catalog:FISH_PRODUCE_CATALOG,rollForDay:(id,day)=>dailyRoll(ledger.seed,id,day)});if(!proposals.length)return ledger;
 const next=clone(ledger);for(const p of proposals)next.production=next.production.filter(s=>s.pondId!==p.pondId).concat(p.state);next.revision++;validateFarmFishery(next,nextCalendar);return next;
}
/** Compatibility projection for existing fishing UI. Every real write goes to farm. */
export function createFarmFishingStore({farmStore,storage=globalThis.localStorage,onCommit}={}){return Object.freeze({load:()=>fisherySnapshot(readFarmFishery(farmStore.load(),storage)),commit(command,{expectedRevision,now,weather,season}={}){const farm=farmStore.load();const result=farmStore.commit({type:'fisheryAction',command:{type:'fishing',command,expectedInventoryRevision:expectedRevision,now,weather}},{expectedRevision:farm.revision});try{onCommit?.(result);}catch(error){console.warn('Fish saved; scene refresh failed',error);}return fisherySnapshot(result.fishery);}});}
