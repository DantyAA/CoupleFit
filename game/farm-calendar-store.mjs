import {createCrabPotLedger,validateCrabPotLedger,applyCrabPotAction} from './crab-pot-host.mjs';
import {storageChestWorld} from './storage-chest-world.mjs';
import {worldSignWorld} from './world-sign-world.mjs';
import {createWorldSignLedger,validateWorldSignLedger,applyWorldSignAction} from './world-sign-host.mjs';
import {createStorageChestLedger,validateStorageChestLedger,applyStorageChestAction} from './storage-chest-host.mjs';
import {createItemInstanceBank} from './item-instance-bank.mjs';
import {applyWorkbenchCraft} from './workbench-host.mjs';
import {WORKBENCH_RECIPE_CATALOG} from './workbench-catalog.mjs';
import {createProjectItemRegistry} from './project-item-registry.mjs';
import {moveInstanceSlots,organizeInstanceSlots} from './instance-slot-menu-host.mjs';
import {createFoodBuffLedger,validateFoodBuffLedger,consumeFarmDish,clearFoodBuffsOnNewDay} from './food-buff-host.mjs';
import {createQuestDeliveryBasket,validateQuestDeliveryBasket,applyQuestBasketAction,questBasketCount} from './quest-delivery-basket-host.mjs';
import {createIslandOrders,validateIslandOrders,applyIslandOrderAction,applyIslandOrderEvents,expireIslandOrders} from './special-order-host.mjs';
import {validateQuestJournal,upgradeQuestJournal,createQuestJournal,applyQuestJournalAction,applyQuestJournalDelivery,applyQuestJournalEvents} from './quest-journal-host.mjs';
import * as itemInstanceRules from './ported/items/item.mjs';
import {validateItemInstanceBank,applyInstanceBankCommand} from './item-instance-bank.mjs';
import {initialSourceSoilTools,validateSourceSoilTools,planSourceSoilTool} from './source-soil-tool-host.mjs';
import {createSourceSoilWorld} from './source-soil-world.mjs';
import {readFarmFishery,validateFarmFishery,assertFisheryLegacy,applyFarmFisheryCommand,advanceFarmFishery} from './fish-facility-host.mjs';
import {createGiantCropLedger,validateGiantCropFarm,growGiantCropAtAnchor,strikeGiantCrop,giantCropOccupiedPlots} from './giant-crop-host.mjs';
import {createGrassFarm,validateGrassFarm,applyGrassFarmCommand} from './grass-farm-bridge.mjs';
import {createBuildingStore} from './building-store.mjs';
import {createPlayerPathStore,PLAYER_PATHS_SAVE_KEY} from './player-paths.mjs';
import {grassOccupiedPlots} from './grass-host.mjs';
/** Atomic local farm/calendar snapshot. Migration reads but never deletes old keys.
 * All farm, pet and calendar mutations must use this store after cutover. Separate
 * localStorage keys and cross-tab writes cannot provide transactional concurrency.
 */
import {CROPS, OVERWORLD_SAVE_KEY, createOverworldStore} from './overworld-systems.mjs';
import {CALENDAR_SAVE_KEY, createCalendarStore, SEASONS, DAYS_PER_SEASON} from './calendar.mjs';
import {advanceGameDate} from './ported/world-date.mjs';
import {createFarmTerrainStore,FARM_TERRAIN_SAVE_KEY} from './farm-terrain.mjs';
import {createLegacySoilStore,LEGACY_SOIL_SAVE_KEY} from './legacy-soil.mjs';
import {createUnifiedSoil,validateUnifiedSoil,soilIds,soilTile,soilId} from './unified-soil.mjs';
import {overnightSoilWater} from './ported/farming/soil-water.mjs';
import {weatherForDay} from './weather.mjs';
import {currentCropData,currentCropSeasonBonus} from './ported/farming/current-crop-adapter.mjs';
import {cropHarvestQuantity,cropRegrowth} from './ported/farming/crop-harvest.mjs';
import {createCropLifecycle,validateCropLifecycle,cropLifecycleReady,cropLifecycleProgress,cropIsInSeason,advanceCropLifecycle,regrowCropAfterHarvest} from './ported/farming/crop-lifecycle.mjs';
import {advanceCropProgress} from './ported/farming/crop-growth.mjs';
import {trade} from './economy-rules.mjs';
import {createExploration, validateExploration, applyExplorationCommand, EXPLORATION_ITEMS} from './exploration-rules.mjs';
import {createWorkshop, upgradeWorkshop, validateWorkshop, applyWorkshopCommand, useWorkshopProduct, WORKSHOP_RECIPES} from './life-workshop.mjs';
import {createAnimalCare, validateAnimalCare, applyAnimalCareCommand, reconcileAnimalProduceTotals, assertAnimalProduceTotals} from './animal-care.mjs';
import {validateEventMemories, participateInIslandEvent} from './island-events.mjs';
import {validateTools,createTools} from './tool-rules.mjs';
import {applyIndoorPotHostCommand,validateIndoorPotLedger} from './indoor-pot-host.mjs';
import {validateInteriorActors,validateInteriorLayout} from './interior-layout.mjs';
import {validateCooperativeKitchen,applyCooperativeKitchen} from './cooperative-kitchen.mjs';

export const ANIMAL_PRODUCT_PRICES=Object.freeze({egg:15,milk:28,wool:40});
// Provisional local farm economy prices; health points are never consumed.
export const ANIMAL_HOME_COSTS=Object.freeze({
  coop:Object.freeze({coins:50,materials:Object.freeze({driftwood:4,pebble:2})}),
  barn:Object.freeze({coins:100,materials:Object.freeze({driftwood:8,pebble:4})})
});
export const ANIMAL_ADOPTION_COSTS=Object.freeze({hen:30,cow:80,sheep:70});

function initialWorkshop(){
  let workshop=createWorkshop();
  for(const [id,stationType] of [['jar','preserving_jar'],['mill','mill'],['craft','craft_bench']]) workshop=applyWorkshopCommand(workshop,{}, {type:'addStation',id,stationType}).workshop;
  return workshop;
}

export const LEGACY_FARM_CALENDAR_SAVE_KEY = 'couplefit-farm-calendar-v2';
export const FARM_CALENDAR_SAVE_KEY = 'couplefit-farm-calendar-v3';
export const COOKING_RECIPES = Object.freeze({
  strawberry_jam: Object.freeze({name:'草莓果酱', ingredient:'strawberry', amount:2}),
  carrot_soup: Object.freeze({name:'胡萝卜汤', ingredient:'carrot', amount:2})
});
export function harvestYield(crop,season){return cropHarvestQuantity(currentCropData(crop))+currentCropSeasonBonus(crop,season)}
export class FarmCalendarError extends Error {
  constructor(code, message, cause) { super(message, {cause}); this.name = 'FarmCalendarError'; this.code = code; }
}
const fail = (code, message) => { throw new FarmCalendarError(code, message); };
const clone = value => JSON.parse(JSON.stringify(value));
const exact = (value, keys) => value && typeof value === 'object' && !Array.isArray(value)
  && Object.keys(value).sort().join(',') === [...keys].sort().join(',');
const integer = value => Number.isSafeInteger(value) && value >= 0;
const validId = value => typeof value === 'string' && /^[a-zA-Z0-9_-]{1,40}$/.test(value)
  && !['__proto__','constructor','prototype'].includes(value);
const mockStorage = (key, state) => ({getItem: k => k === key ? JSON.stringify(state) : null, setItem() { throw Error('read only'); }});
function validate(state, version = [4,5,6,7,8,9,10].includes(state?.schemaVersion)?state.schemaVersion:3) {
  if (state && Number.isSafeInteger(state.schemaVersion) && state.schemaVersion !== version)
    fail('UNSUPPORTED_SCHEMA', '农场日历存档版本不支持，原内容已保留。');
  if (!state || typeof state !== 'object' || Array.isArray(state)) fail('CORRUPT_SAVE','农场日历存档格式异常，原内容已保留。');
  const v3keys=['schemaVersion','revision','inventory','plots','pet','calendar','dishes','legacy'];
  if (!(version === 2 ? exact(state,['schemaVersion','revision','inventory','plots','pet','calendar']) : (v3keys.every(key=>Object.hasOwn(state,key)) && Object.keys(state).every(key=>[...v3keys,...(version>=5?['soil']:[]),...(version>=6?['indoorPots']:[]),...(version>=8?['grass']:[]),...(version>=9?['giantCrops']:[]),...(version>=10?['fishery']:[]),'coins','workshop','exploration','animalCare','eventMemories','tools','kitchen','sourceTools','itemInstances','questJournal','islandOrders','questDeliveryBasket','foodBuffs','storageChests','worldSigns','crabPots'].includes(key)))) || state.schemaVersion !== version
      || (version >= 3 && (!exact(state.dishes,Object.keys(COOKING_RECIPES)) || !Object.values(state.dishes).every(integer)
        || (Object.hasOwn(state,'coins') && !integer(state.coins))
        || !exact(state.legacy,['farm','world','calendar']) || !Object.values(state.legacy).every(v => v === null || typeof v === 'string')))
      || !integer(state.revision) || !state.plots || typeof state.plots !== 'object' || Array.isArray(state.plots)
      || !Object.entries(state.plots).every(([id, plot]) => validId(id) && exact(plot,version>=4?['crop','watered','wateredToday','lifecycle']:['crop','watered','wateredToday'])
        && typeof plot.wateredToday === 'boolean')
      || !exact(state.calendar,['year','season','day'])) fail('CORRUPT_SAVE','农场日历存档格式异常，原内容已保留。');
  if(version>=7&&(!exact(state.inventory,['carrotSeed','strawberrySeed','pumpkinSeed','carrot','strawberry','pumpkin','teaSapling','teaLeaf'])||!Object.values(state.inventory).every(integer)))fail('CORRUPT_SAVE','茶苗和茶叶背包存档异常。');
  const projectedInventory=version>=7?Object.fromEntries(Object.entries(state.inventory).filter(([id])=>!['teaSapling','teaLeaf'].includes(id))):state.inventory;
  const plots = Object.fromEntries(Object.entries(state.plots).map(([id, {crop, watered}]) => [id, {crop,watered}]));
  try {
    createOverworldStore({storage:mockStorage(OVERWORLD_SAVE_KEY,{schemaVersion:1,revision:state.revision,inventory:projectedInventory,plots,pet:state.pet})}).load();
    createCalendarStore({storage:mockStorage(CALENDAR_SAVE_KEY,{schemaVersion:1,revision:0,...state.calendar})}).load();
  } catch (cause) { throw new FarmCalendarError('CORRUPT_SAVE','农场日历存档格式异常，原内容已保留。',cause); }
  if(version>=4){try{for(const plot of Object.values(state.plots)){const data=currentCropData(plot.crop);validateCropLifecycle(plot.lifecycle,data);if(cropLifecycleProgress(plot.lifecycle,data)!==plot.watered)throw new TypeError('Crop progress disagrees with lifecycle');}}catch(cause){throw new FarmCalendarError('CORRUPT_SAVE','作物阶段存档格式异常，原内容已保留。',cause);}}
  if(Object.hasOwn(state,'crabPots')){try{if(version<10)throw Error('Fishery schema required');validateCrabPotLedger(state.crabPots,state.calendar);}catch(cause){throw new FarmCalendarError('CORRUPT_SAVE','鱼笼存档异常。',cause);}}
  if(Object.hasOwn(state,'worldSigns')){try{validateWorldSignLedger(state.worldSigns);}catch(cause){throw new FarmCalendarError('CORRUPT_SAVE','World sign save is invalid.',cause);}}
  if(Object.hasOwn(state,'storageChests')){try{validateStorageChestLedger(state.storageChests);}catch(cause){throw new FarmCalendarError('CORRUPT_SAVE','储物箱存档异常。',cause);}}
  if(Object.hasOwn(state,'itemInstances')){try{validateItemInstanceBank(state.itemInstances);}catch(cause){throw new FarmCalendarError('CORRUPT_SAVE','实例背包存档异常。',cause);}}
  if(Object.hasOwn(state,'foodBuffs')){try{validateFoodBuffLedger(state.foodBuffs,state.calendar);}catch(cause){throw new FarmCalendarError('CORRUPT_SAVE','料理效果存档异常。',cause);}}
  if(Object.hasOwn(state,'questDeliveryBasket')){try{validateQuestDeliveryBasket(state.questDeliveryBasket,state.questJournal);}catch(cause){throw new FarmCalendarError('CORRUPT_SAVE','补给篮存档异常。',cause);}}
  if(Object.hasOwn(state,'islandOrders')){try{validateIslandOrders(state.islandOrders);}catch(cause){throw new FarmCalendarError('CORRUPT_SAVE','小岛订单存档异常。',cause);}}
  if(Object.hasOwn(state,'questJournal')){try{state.questJournal=upgradeQuestJournal(state.questJournal);}catch(cause){throw new FarmCalendarError('CORRUPT_SAVE','委托手记存档异常。',cause);}}
  if(Object.hasOwn(state,'sourceTools')){if(version<5)fail('CORRUPT_SAVE','工具水量需要统一土地存档。');try{validateSourceSoilTools(state.sourceTools);}catch(cause){throw new FarmCalendarError('CORRUPT_SAVE','工具水量存档异常。',cause);}}
  if(version>=5){try{validateUnifiedSoil(state.soil,state.plots);}catch(cause){throw new FarmCalendarError('CORRUPT_SAVE','土地与作物水态存档异常，原内容已保留。',cause);}}
  if(version>=6){try{if(!state.indoorPots||typeof state.indoorPots!=='object'||Array.isArray(state.indoorPots)||Object.keys(state.indoorPots).length>32)throw Error('Invalid pot homes');for(const [homeId,ledger]of Object.entries(state.indoorPots)){validateIndoorPotLedger(ledger);if(homeId!==ledger.homeId||!validId(homeId))throw Error('Invalid pot home');}}catch(cause){throw new FarmCalendarError('CORRUPT_SAVE','室内种植存档异常，原内容已保留。',cause);}}
  if(version>=10){try{validateFarmFishery(state.fishery,state.calendar);}catch(cause){throw new FarmCalendarError('CORRUPT_SAVE','统一水产存档异常。',cause);}}
  if(version>=9){try{validateGiantCropFarm(state.giantCrops,state);}catch(cause){throw new FarmCalendarError('CORRUPT_SAVE','巨型作物存档异常。',cause);}}
  if(version>=8){try{validateGrassFarm(state.grass,state.animalCare);}catch(cause){throw new FarmCalendarError('CORRUPT_SAVE','草场与饲草库存异常。',cause);}}
  if (version >= 3 && !Object.hasOwn(state,'eventMemories')) state.eventMemories=[];
  if (version >= 3) { try { validateEventMemories(state.eventMemories); } catch (cause) { throw new FarmCalendarError('CORRUPT_SAVE','活动纪念存档格式异常，原内容已保留。',cause); } }
  if (version >= 3 && !Object.hasOwn(state,'coins')) state.coins=0;
  // Leave older snapshots untouched until a tool upgrade is actually requested.
  if (version >= 3 && Object.hasOwn(state,'tools')) { try { validateTools(state.tools); } catch (cause) { throw new FarmCalendarError('CORRUPT_SAVE','工具存档格式异常，原内容已保留。',cause); } }
  if (version >= 3 && Object.hasOwn(state,'kitchen')) { try { validateCooperativeKitchen(state.kitchen); } catch(cause) {throw new FarmCalendarError('CORRUPT_SAVE','合作厨房存档格式异常，原内容已保留。',cause);} }
  if (version >= 3 && !Object.hasOwn(state,'workshop')) state.workshop=initialWorkshop();
  if (version >= 3 && !Object.hasOwn(state,'exploration')) state.exploration={state:createExploration(),inventory:{}};
  if (version >= 3 && !Object.hasOwn(state,'animalCare')) state.animalCare={state:createAnimalCare(),inventory:{}};
  if (version >= 3) { try {
    if (!exact(state.animalCare,['state','inventory']) || !state.animalCare.inventory || typeof state.animalCare.inventory!=='object' || Array.isArray(state.animalCare.inventory) || !Object.entries(state.animalCare.inventory).every(([key,n])=>['hay','egg','milk','wool'].includes(key)&&integer(n))) throw Error('Invalid animal inventory');
    validateAnimalCare(state.animalCare.state);
    if(state.animalCare.state.schemaVersion>=2)assertAnimalProduceTotals(state.animalCare.state,state.animalCare.inventory);
  } catch (cause) { throw new FarmCalendarError('CORRUPT_SAVE','动物照护存档格式异常，原内容已保留。',cause); } }
  if (version >= 3) { try { if (!exact(state.exploration,['state','inventory']) || !state.exploration.inventory || typeof state.exploration.inventory!=='object' || Array.isArray(state.exploration.inventory) || !Object.entries(state.exploration.inventory).every(([id,n])=>Object.hasOwn(EXPLORATION_ITEMS,id)&&integer(n))) throw Error('Invalid inventory'); validateExploration(state.exploration.state); } catch (cause) { throw new FarmCalendarError('CORRUPT_SAVE','探索存档格式异常，原内容已保留。',cause); } }
  if (version >= 3) { try { state.workshop=upgradeWorkshop(state.workshop); validateWorkshop(state.workshop); } catch (cause) { throw new FarmCalendarError('CORRUPT_SAVE','工坊存档格式异常，原内容已保留。',cause); } }
  return state;
}
export function createFarmCalendarStore({storage,supportsCooperativeKitchen=false,supportsCropLifecycle=false,supportsUnifiedSoil=false,supportsIndoorPots=false,supportsGrass=false,supportsGiantCrops=false,supportsFarmAnimalLifecycle=false,supportsAnimalHarvestTools=false,supportsAnimalBreeding=false,supportsFishery=false,supportsSourceSoilTools=false,supportsItemInstances=false,supportsQuestJournal=false,supportsIslandOrders=false,supportsQuestDeliveryBasket=false,supportsFoodBuffs=false,supportsStorageChests=false,supportsWorldSigns=false,supportsCrabPots=false} = {}) {
  if (storage === undefined) { try { storage=globalThis.localStorage; } catch (cause) { throw new FarmCalendarError('STORAGE_UNAVAILABLE','本机存档不可用。',cause); } }
  if (!storage || typeof storage.getItem !== 'function' || typeof storage.setItem !== 'function') fail('STORAGE_UNAVAILABLE','本机存档不可用。');
  const read = key => { try { return storage.getItem(key); } catch (cause) { throw new FarmCalendarError('STORAGE_READ','读取存档失败。',cause); } };
  function readFarmState() {
    const raw = read(FARM_CALENDAR_SAVE_KEY);
    if (raw !== null) {
      let state; try { state = JSON.parse(raw); } catch(cause) { throw new FarmCalendarError('CORRUPT_SAVE','农场日历存档无法解析，原内容已保留。',cause); }
      validate(state);
      if(Object.hasOwn(state,'itemInstances')&&!supportsItemInstances)fail('ITEM_INSTANCES_NOT_READY','此版本暂不支持实例背包。');
      if(Object.hasOwn(state,'crabPots')&&!supportsCrabPots)fail('CRAB_POTS_NOT_READY','此版本不支持鱼笼，请更新游戏。');
      if(Object.hasOwn(state,'worldSigns')&&!supportsWorldSigns)fail('WORLD_SIGNS_NOT_READY','This version cannot write world signs.');
      if(Object.hasOwn(state,'storageChests')&&!supportsStorageChests)fail('STORAGE_CHESTS_NOT_READY','此版本暂不支持储物箱，请更新游戏。');
      if(Object.hasOwn(state,'foodBuffs')&&!supportsFoodBuffs)fail('FOOD_BUFFS_NOT_READY','此版本暂不支持料理效果，请更新游戏。');
      if(Object.hasOwn(state,'questDeliveryBasket')&&!supportsQuestDeliveryBasket)fail('QUEST_BASKET_NOT_READY','此版本暂不支持补给篮，请更新游戏。');
      if(Object.hasOwn(state,'islandOrders')&&!supportsIslandOrders)fail('ISLAND_ORDERS_NOT_READY','此版本暂不支持小岛订单，请更新游戏。');
      if(Object.hasOwn(state,'questJournal')&&!supportsQuestJournal)fail('QUEST_JOURNAL_NOT_READY','此版本暂不支持委托手记，请使用新版游戏。');
      if(Object.hasOwn(state,'sourceTools')&&!supportsSourceSoilTools)fail('SOURCE_SOIL_TOOLS_NOT_READY','此版本暂不支持工具水量和源农具流程。');
      if(state.schemaVersion>=10){if(!supportsFishery)fail('FISHERY_NOT_READY','此版本暂不支持统一水产存档。');assertFisheryLegacy(state.fishery,storage);}
      if(state.animalCare?.state.schemaVersion>=4&&!supportsAnimalBreeding)fail('ANIMAL_BREEDING_CAPABILITY_REQUIRED','此版本暂不支持孵化与繁育。');
      if(state.animalCare?.state.schemaVersion>=3&&!supportsAnimalHarvestTools)fail('ANIMAL_HARVEST_CAPABILITY_REQUIRED','此版本暂不支持家畜采收工具。');
      if(state.animalCare?.state.schemaVersion>=2&&!supportsFarmAnimalLifecycle)fail('ANIMAL_LIFECYCLE_CAPABILITY_REQUIRED','此版本暂不支持动物品质账本。');
      if(state.schemaVersion>=4&&supportsCropLifecycle!==true)fail('CROP_LIFECYCLE_NOT_READY','此版本暂不支持作物阶段存档，原内容已保留。');
      if(state.schemaVersion>=5&&supportsUnifiedSoil!==true)fail('UNIFIED_SOIL_NOT_READY','此版本暂不支持统一土壤存档。');
      if(state.schemaVersion>=9&&supportsGiantCrops!==true)fail('GIANT_CROPS_NOT_READY','此版本暂不支持巨型作物存档。');
      if(state.schemaVersion>=8&&supportsGrass!==true)fail('GRASS_NOT_READY','此版本暂不支持草场存档。');
      if(state.schemaVersion>=6&&supportsIndoorPots!==true)fail('INDOOR_POTS_NOT_READY','此版本暂不支持室内花盆存档。');
      if(Object.hasOwn(state,'kitchen')&&supportsCooperativeKitchen!==true)fail('COOPERATIVE_KITCHEN_NOT_READY','此版本暂不支持合作厨房，原存档已保留。');
      if (read(LEGACY_FARM_CALENDAR_SAVE_KEY)!==state.legacy.farm || read(OVERWORLD_SAVE_KEY)!==state.legacy.world || read(CALENDAR_SAVE_KEY)!==state.legacy.calendar)
        fail('LEGACY_CONFLICT','旧版本存档发生变化，请先备份并处理冲突，原内容已保留。');
      return {raw, state};
    }
    const oldFarm = read(LEGACY_FARM_CALENDAR_SAVE_KEY);
    const oldWorld = read(OVERWORLD_SAVE_KEY), oldCalendar = read(CALENDAR_SAVE_KEY);
    const legacy={farm:oldFarm,world:oldWorld,calendar:oldCalendar};
    if (oldFarm !== null) {
      let old; try { old = JSON.parse(oldFarm); } catch(cause) { throw new FarmCalendarError('CORRUPT_SAVE','旧农场存档无法解析，原内容已保留。',cause); }
      validate(old, 2);
      return {raw, oldFarm, oldWorld, oldCalendar, state:validate({...old,schemaVersion:3,dishes:{strawberry_jam:0,carrot_soup:0},legacy})};
    }
    const oldStorage = {getItem:key => key === OVERWORLD_SAVE_KEY ? oldWorld : key === CALENDAR_SAVE_KEY ? oldCalendar : null, setItem(){throw Error('read only');}};
    let world, calendar;
    try { world=createOverworldStore({storage:oldStorage}).load(); calendar=createCalendarStore({storage:oldStorage}).load(); }
    catch(cause) { throw new FarmCalendarError(cause.code || 'CORRUPT_SAVE','旧存档无法迁移，原内容已保留。',cause); }
    const plots = Object.fromEntries(Object.entries(world.plots).map(([id,plot]) => [id,{...plot,wateredToday:false}]));
    const state = validate({schemaVersion:3,revision:world.revision,inventory:world.inventory,plots,pet:world.pet,calendar:{year:calendar.year,season:calendar.season,day:calendar.day},dishes:{strawberry_jam:0,carrot_soup:0},legacy});
    return {raw, state, oldFarm, oldWorld, oldCalendar};
  }
  function readState(){
    const snapshot=readFarmState();
    if(!supportsUnifiedSoil)return snapshot;
    const terrainRaw=read(FARM_TERRAIN_SAVE_KEY),soilRaw=read(LEGACY_SOIL_SAVE_KEY);
    if(snapshot.state.schemaVersion>=5){
      if(snapshot.state.soil.legacy.terrain!==terrainRaw||snapshot.state.soil.legacy.soil!==soilRaw)fail('LEGACY_SOIL_CONFLICT','旧土地已变化，请刷新处理，原内容已保留。');
      return {...snapshot,soilCandidate:snapshot.state.soil,terrainRaw,soilRaw};
    }
    const input={getItem:key=>key===FARM_TERRAIN_SAVE_KEY?terrainRaw:key===LEGACY_SOIL_SAVE_KEY?soilRaw:null,setItem(){throw Error('read only')}};
    const terrain=createFarmTerrainStore({storage:input}).load(),legacy=createLegacySoilStore({storage:input}).load();
    const soilCandidate=createUnifiedSoil({tiles:terrain.tiles,legacyPlots:legacy.plots,plots:snapshot.state.plots,terrainRaw,soilRaw});
    return {...snapshot,soilCandidate,terrainRaw,soilRaw,sourceRevisions:{terrain:terrain.revision,legacy:legacy.revision}};
  }
  if(supportsCrabPots&&!supportsFishery)fail('INVALID_OPTIONS','鱼笼需要统一水产账本。');
  if(supportsWorldSigns&&(!supportsItemInstances||!supportsUnifiedSoil))fail('INVALID_OPTIONS','World signs require unified soil and instance bank.');
  if(supportsStorageChests&&(!supportsItemInstances||!supportsUnifiedSoil))fail('INVALID_OPTIONS','储物箱需要统一土地与实例背包支持。');
  if(supportsUnifiedSoil&&!supportsCropLifecycle)fail('INVALID_OPTIONS','统一土壤需要启用作物阶段。');
  if(supportsIndoorPots&&(!supportsUnifiedSoil||!supportsCropLifecycle))fail('INVALID_OPTIONS','室内种植需要统一土壤和作物阶段。');
  return Object.freeze({
    load(){ return clone(readState().state); },
    soilView(){if(!supportsUnifiedSoil)fail('UNIFIED_SOIL_NOT_READY','未启用统一土壤。');const snapshot=readState();return {schemaVersion:snapshot.state.schemaVersion,revision:snapshot.state.revision,sourceRevisions:snapshot.sourceRevisions??null,soil:clone(snapshot.soilCandidate)};},
    commit(command,{expectedRevision,expectedKitchenRevision,kitchenContext,expectedSoilSources,expectedPotRevision,indoorPotContext,indoorPotRooms,grassContext,fisheryContext,sourceToolContext,storageChestContext,workbenchContext,worldSignContext,crabPotContext}={}) {
      const snapshot=readState(), state=snapshot.state,questEvents=[];
      if (expectedRevision !== undefined && (!integer(expectedRevision) || expectedRevision !== state.revision)) fail('REVISION_CONFLICT','存档已更新，请重新读取。');
      if (!command || typeof command !== 'object' || Array.isArray(command)) fail('INVALID_COMMAND','未知操作。');
      if(state.storageChests||state.worldSigns){const reserved=new Set([...(state.storageChests?.chests??[]),...(state.worldSigns?.signs??[])].map(c=>c.tileId)),targets=[command.plotId,...(Array.isArray(command.plotIds)?command.plotIds:[]),command.command?.tileId].filter(Boolean);if(['tillSoil','plant','plantPlots','water','waterPlots','sourceSoilTool','grassAction'].includes(command.type)&&targets.some(id=>reserved.has(id)))fail('CHEST_OCCUPIED','这里有储物箱或标牌，请先收回。');}
      if(expectedSoilSources!==undefined&&(!supportsUnifiedSoil||!exact(expectedSoilSources,['terrain','soil'])||expectedSoilSources.terrain!==snapshot.terrainRaw||expectedSoilSources.soil!==snapshot.soilRaw))fail('REVISION_CONFLICT','土地已变化，请重新读取。');
      if(supportsCropLifecycle===true&&state.schemaVersion===3&&['plant','plantPlots','water','waterPlots','harvest','harvestPlots','advanceDay','clearCrop','tillSoil','reclaimSoil','indoorPotAction','grassAction','sourceSoilTool'].includes(command.type)){
        for(const plot of Object.values(state.plots))plot.lifecycle=createCropLifecycle(currentCropData(plot.crop),{completedDays:plot.watered});
        state.schemaVersion=4;
      }
      if(supportsUnifiedSoil&&state.schemaVersion===4&&['plant','plantPlots','water','waterPlots','harvest','harvestPlots','advanceDay','clearCrop','tillSoil','reclaimSoil','indoorPotAction','grassAction','sourceSoilTool'].includes(command.type)){
        state.soil=clone(snapshot.soilCandidate);state.schemaVersion=5;
      }
      if(command.type==='grassAction'){
        if(!supportsGrass||!supportsIndoorPots||!supportsUnifiedSoil||!supportsCropLifecycle)fail('GRASS_NOT_READY','请使用支持完整草场的版本。');
        state.inventory={teaSapling:0,teaLeaf:0,...state.inventory};state.indoorPots??={};state.grass??=createGrassFarm(state.calendar);state.schemaVersion=Math.max(8,state.schemaVersion);
      }
      if(command.type==='fisheryAction'||command.type==='crabPotAction'){
        if(!supportsFishery||!supportsGiantCrops||!supportsGrass||!supportsIndoorPots||!supportsUnifiedSoil||!supportsCropLifecycle)fail('FISHERY_NOT_READY','请使用支持统一水产的完整农场版本。');
        if(state.schemaVersion<4)for(const plot of Object.values(state.plots))plot.lifecycle=createCropLifecycle(currentCropData(plot.crop),{completedDays:plot.watered});
        if(state.schemaVersion<5)state.soil=clone(snapshot.soilCandidate);
        state.inventory={teaSapling:0,teaLeaf:0,...state.inventory};state.indoorPots??={};state.grass??=createGrassFarm(state.calendar);state.giantCrops??=createGiantCropLedger();
        state.fishery=readFarmFishery(state,storage);state.schemaVersion=10;
      }
      let roomRaw,grassBuildingRaw,grassPathsRaw,fisheryBuildingRaw;
      function checkedFisheryBuildings(context=fisheryContext??grassContext){
        if(!context||!integer(context.buildingRevision))fail('INVALID_FISHERY_CONTEXT','请在农场锁内重新读取水产设施。');
        const raw=read('couplefit-building-v1'),storageView={getItem:key=>read(key),setItem(){throw Error('read only')}};
        const building=createBuildingStore({storage:storageView,supportsCottageLayout:true,supportsInteriorLayout:true,supportsInteriorDecorations:true,supportsKitchenStations:true,supportsHouseDesign:true,supportsGarden:true,supportsResourceClumps:true,supportsFences:true,supportsTreeLifecycle:true,supportsFruitTrees:true,supportsGrassFacilities:true,supportsFishFacilities:true,supportsWorkbench:true}).load();
        if(building.revision!==context.buildingRevision||fisheryBuildingRaw!==undefined&&fisheryBuildingRaw!==raw)fail('FACILITY_REVISION_CONFLICT','水产设施已经变化。');fisheryBuildingRaw=raw;return building;
      }
      function checkedGrassContext(context=grassContext){
        if(!context||!integer(context.buildingRevision)||!integer(context.pathRevision))fail('INVALID_GRASS_CONTEXT','请在农场锁内重新读取建筑和道路。');
        const raw=read('couplefit-building-v1'),pathRaw=read(PLAYER_PATHS_SAVE_KEY),storageView={getItem:key=>read(key),setItem(){throw Error('read only');}};
        const buildings=createBuildingStore({storage:storageView,supportsCottageLayout:true,supportsInteriorLayout:true,supportsInteriorDecorations:true,supportsKitchenStations:true,supportsHouseDesign:true,supportsGarden:true,supportsResourceClumps:true,supportsFences:true,supportsTreeLifecycle:true,supportsFruitTrees:true,supportsGrassFacilities:true,supportsFishFacilities:true,supportsWorkbench:true}).load();
        const paths=createPlayerPathStore({storage:storageView}).load();if(buildings.revision!==context.buildingRevision||paths.revision!==context.pathRevision)fail('REVISION_CONFLICT','农场建筑或道路已变化。');
        if(grassBuildingRaw!==undefined&&grassBuildingRaw!==raw||grassPathsRaw!==undefined&&grassPathsRaw!==pathRaw)fail('REVISION_CONFLICT','农场布局已变化。');grassBuildingRaw=raw;grassPathsRaw=pathRaw;return {...context,supportsFarmAnimalLifecycle,supportsAnimalHarvestTools,supportsAnimalBreeding,buildings,roadTiles:paths.tiles.map(t=>t.tileId)};
      }

      function checkedRoom(context,{actor=false}={}){
        if(!context||!validateInteriorLayout(context.room).ok||context.expectedRoomRevision!==context.room.revision)fail('ROOM_REVISION_CONFLICT','住宅布局已经变化，请重新读取。');
        const raw=read('couplefit-building-v1');let building;try{building=JSON.parse(raw);}catch{fail('INVALID_POT_CONTEXT','无法确认真实住宅。');}
        if(!building?.interiors?.[context.room.homeId]||JSON.stringify(building.interiors[context.room.homeId])!==JSON.stringify(context.room))fail('ROOM_REVISION_CONFLICT','住宅布局已变化。');
        if(roomRaw!==undefined&&roomRaw!==raw)fail('ROOM_REVISION_CONFLICT','住宅布局已变化。');roomRaw=raw;
        if(!Array.isArray(context.flowerOccupiedFurnitureIds)||context.flowerOccupiedFurnitureIds.some(id=>typeof id!=='string'))fail('INVALID_POT_CONTEXT','无法确认花盆中的花株。');
        const flowers=new Set([...context.flowerOccupiedFurnitureIds,...(building.garden?.plants??[]).map(p=>p.planterId).filter(Boolean)]);
        const ledger=state.indoorPots?.[context.room.homeId];
        if(ledger&&Object.keys(ledger.pots).some(id=>flowers.has(id)))fail('POT_OCCUPIED','花盆已经有花株，不能同时种植作物。');
        if(actor){if(!validateInteriorActors(context.room,context.actors).ok||typeof context.actorId!=='string'||!context.actors.some(a=>a.id===context.actorId))fail('INVALID_ACTORS','无法确认室内角色位置。');return{flowers,actorPosition:context.actors.find(a=>a.id===context.actorId)};}
        return{flowers};
      }
      if(state.sourceTools&&['tillSoil','water','waterPlots'].includes(command.type))fail('SOURCE_TOOL_COMMAND_REQUIRED','请使用当前持有的农具完成操作。');
      if(command.type==='sourceSoilTool'){
        if(!supportsSourceSoilTools||!supportsUnifiedSoil||!supportsCropLifecycle)fail('SOURCE_SOIL_TOOLS_NOT_READY','请更新到支持源农具流程的客户端。');
        if(!exact(command,['type','tool','tile','toolPower','facing'])||!integer(expectedRevision)||expectedRevision!==state.revision)fail('INVALID_COMMAND','农具操作参数无效。');
        const context=checkedGrassContext(sourceToolContext);
        state.tools??=createTools();state.sourceTools??=initialSourceSoilTools();
        const world=createSourceSoilWorld(state,{buildings:context.buildings,roadTiles:context.roadTiles,playerPosition:context.playerPosition});
        world.assertTarget(command.tile);
        const result=planSourceSoilTool(state,command,{world,wateringCanState:state.sourceTools.wateringCan});
        state.sourceTools.wateringCan=result.wateringCanState;
        if(result.command)command=result.command;
      }
      switch(command.type) {
        case 'consumeDish':{
          if(!supportsFoodBuffs)fail('FOOD_BUFFS_NOT_READY','请使用支持料理效果的客户端。');
          if(!integer(expectedRevision)||!exact(command,['type','recipe']))fail('INVALID_COMMAND','料理使用参数无效。');
          const result=consumeFarmDish(state.foodBuffs??createFoodBuffLedger(),state.dishes,command.recipe,state.calendar);state.foodBuffs=result.ledger;state.dishes=result.dishes;break;
        }
        case 'questBasketAction':{
          if(!supportsQuestDeliveryBasket||!supportsQuestJournal)fail('QUEST_BASKET_NOT_READY','请使用支持补给篮的客户端。');
          if(!integer(expectedRevision))fail('INVALID_COMMAND','补给篮操作缺少版本。');
          const result=applyQuestBasketAction(state.questDeliveryBasket??createQuestDeliveryBasket(),state.questJournal??createQuestJournal(),state.inventory,command);state.questDeliveryBasket=result.basket;state.questJournal=result.journal;state.inventory=result.inventory;break;
        }
        case 'islandOrderAction':{
          if(!supportsIslandOrders)fail('ISLAND_ORDERS_NOT_READY','请使用支持小岛订单的客户端。');
          if(!integer(expectedRevision)||!exact(command,['type','action','id'])||command.id!=='weekend_table')fail('INVALID_COMMAND','订单参数无效。');
          const result=applyIslandOrderAction(state.islandOrders??createIslandOrders(),command.action,state.calendar,state.coins);state.islandOrders=result.ledger;state.coins=result.coins;break;
        }
        case 'questAction': {
          if(!supportsQuestJournal)fail('QUEST_JOURNAL_NOT_READY','请使用支持委托的游戏版本。');
          if(!integer(expectedRevision)||!exact(command,['type','action','id']))fail('INVALID_COMMAND','委托操作参数无效。');
          if(command.action==='deliver'){if(state.questDeliveryBasket&&questBasketCount(state.questDeliveryBasket)>0)fail('QUEST_BASKET_PENDING','请在补给篮中确认交付，或先取回物品。');const result=applyQuestJournalDelivery(state.questJournal??createQuestJournal(),command.id,state.inventory);state.questJournal=result.journal;state.inventory=result.inventory;}
          else{const result=applyQuestJournalAction(state.questJournal??createQuestJournal(),command,state.coins);state.questJournal=result.journal;state.coins=result.coins;}break;
        }
        case 'sourceSoilTool':break; // validated empty swing or refill, water state still saved
        case 'crabPotAction':{
          if(!supportsCrabPots)fail('CRAB_POTS_NOT_READY','此版本不支持鱼笼。');
          if(!exact(command,['type','command'])||!integer(expectedRevision)||command.command?.type==='day')fail('INVALID_COMMAND','鱼笼操作参数无效。');
          const context=checkedGrassContext(crabPotContext),result=applyCrabPotAction(state,command.command,{...context,clockTicks:()=>String(BigInt(Date.now())*10000n+621355968000000000n)});
          state.crabPots=result.ledger;state.exploration.inventory=result.materials;state.fishery=result.fishery;if(result.bank)state.itemInstances=result.bank;
          if(result.outcome.type==='collect'&&Object.hasOwn(state.fishery.inventory,result.outcome.itemId))questEvents.push({activity:'fishing',itemId:result.outcome.itemId,quantity:result.outcome.quantity});break;
        }
        case 'fisheryAction':{
          if(!exact(command,['type','command']))fail('INVALID_COMMAND','水产操作参数无效。');
          const buildings=command.command?.type==='fishing'?undefined:checkedFisheryBuildings();
          const caught=command.command?.type==='fishing'&&command.command.command?.type==='reel'?state.fishery.pending?.fish:null;
          state.fishery=applyFarmFisheryCommand(state,state.fishery,command.command,{buildings,context:fisheryContext});if(caught)questEvents.push({activity:'fishing',itemId:caught,quantity:1});break;
        }
        case 'giantCropAction':{
          if(!supportsGiantCrops||state.schemaVersion<9)fail('GIANT_CROPS_NOT_READY','农场尚无巨型作物。');
          if(!exact(command,['type','command']))fail('INVALID_COMMAND','巨型作物操作参数无效。');
          const context=checkedGrassContext();strikeGiantCrop(state,command.command,context);break;
        }
        case 'grassAction':{
          if(!exact(command,['type','command'])||!command.command||typeof command.command.type!=='string'||!['buy','plant','cut','graze','withdrawHay'].includes(command.command.type))fail('INVALID_COMMAND','草场操作参数无效。');
          applyGrassFarmCommand(state,command.command,checkedGrassContext());break;
        }
        case 'indoorPotAction':{
          if(!supportsIndoorPots)fail('INDOOR_POTS_NOT_READY','未启用室内种植。');
          if(!integer(expectedRevision)||!integer(expectedPotRevision)||!exact(command,['type','command'])||!command.command||!['register','plant','water','harvest','inspect','tool','buyTeaSapling'].includes(command.command.type))fail('INVALID_COMMAND','花盆操作参数无效。');
          const context=indoorPotContext,{flowers,actorPosition}=checkedRoom(context,{actor:true});
          if(flowers.has(command.command.furnitureId))fail('POT_OCCUPIED','花盆已有花株，不能同时种植作物。');
          const teaRelated=command.command.type==='buyTeaSapling'||command.command.type==='plant'&&command.command.seedItemId==='teaSapling';
          if(teaRelated&&state.schemaVersion<7){state.inventory={...state.inventory,teaSapling:0,teaLeaf:0};state.indoorPots??={};state.schemaVersion=7;}
          if(command.command.type==='buyTeaSapling'){
            const pot=state.indoorPots?.[context.room.homeId]?.pots?.[command.command.furnitureId];
            if(!pot)fail('POT_NOT_REGISTERED','先整理盆土，再购入茶苗。');
            if(state.indoorPots[context.room.homeId].revision!==expectedPotRevision)fail('REVISION_CONFLICT','花盆已更新。');
            const target=context.room.furniture.find(f=>f.id===command.command.furnitureId&&f.kind==='planter');
            if(!target||Math.abs(actorPosition.x-target.x)+Math.abs(actorPosition.y-target.y)>2)fail('TOO_FAR','请先走近花盆。');
            if(state.coins<25)fail('INSUFFICIENT_COINS','茶苗需要25经营币，请先出售农场物品。');
            if(state.inventory.teaSapling===Number.MAX_SAFE_INTEGER)fail('INVENTORY_LIMIT','茶苗数量已达上限。');
            state.coins-=25;state.inventory.teaSapling++;break;
          }
          const result=applyIndoorPotHostCommand(state.indoorPots?.[context.room.homeId],state.inventory,command.command,{room:context.room,expectedRevision:expectedPotRevision,calendar:state.calendar,actorPosition});
          if(command.command.type==='inspect')return clone(state);
          if(!result.handled)fail('POT_ACTION_UNAVAILABLE',result.reason||'当前花盆无法进行这项操作。');
          state.schemaVersion=Math.max(6,state.schemaVersion);state.indoorPots??={};state.indoorPots[context.room.homeId]=result.ledger;state.inventory=result.inventory;break;
        }

        case 'tillSoil': {
          if(state.schemaVersion<5||!exact(command,['type','plotIds'])||!Array.isArray(command.plotIds)||command.plotIds.length<1||!command.plotIds.every(soilTile)||new Set(command.plotIds).size!==command.plotIds.length)fail('INVALID_COMMAND','开垦参数无效。');
          if(command.plotIds.some(id=>soilIds(state.soil).includes(id)))fail('ALREADY_TILLED','所选土地已经开垦。');
          if(state.soil.tiles.length+command.plotIds.length>1000)fail('TILE_LIMIT','开垦土地已满。');
          if(state.giantCrops&&giantCropOccupiedPlots(state.giantCrops).some(p=>command.plotIds.includes(p.id)))fail('GIANT_CROP_OCCUPIED','先用斧头收获巨型作物，再开垦。');
          if(state.grass&&grassOccupiedPlots(state.grass.ledger).some(p=>command.plotIds.includes(`tile-${Math.floor(p.x/48)}-${Math.floor(p.y/48)}`)))fail('GRASS_OCCUPIED','先用镰刀清理草簇，再开垦。');
          state.soil.tiles.push(...command.plotIds);
          if(weatherForDay(state.calendar)==='rain')state.soil.watered.push(...command.plotIds);
          break;
        }
        case 'reclaimSoil': {
          if(state.giantCrops&&giantCropOccupiedPlots(state.giantCrops).some(p=>p.id===command.plotId))fail('GIANT_CROP_OCCUPIED','巨型作物仍占用这块土地。');
          if(state.schemaVersion<5||!exact(command,['type','plotId'])||!soilId(command.plotId))fail('INVALID_COMMAND','恢复土地参数无效。');
          if(Object.hasOwn(state.plots,command.plotId))fail('PLOT_OCCUPIED','土地还有作物。');
          const group=state.soil.tiles.includes(command.plotId)?state.soil.tiles:state.soil.legacyPlots,index=group.indexOf(command.plotId);
          if(index<0)fail('NOT_TILLED','土地尚未开垦。');
          group.splice(index,1);state.soil.watered=state.soil.watered.filter(id=>id!==command.plotId);break;
        }
        case 'kitchenAction':case 'kitchenTick':{
          if(supportsCooperativeKitchen!==true)fail('COOPERATIVE_KITCHEN_NOT_READY','此版本暂不支持合作厨房，原存档已保留。');
          if(!integer(expectedRevision)||expectedRevision!==state.revision)fail('REVISION_CONFLICT','请重新读取农场厨房存档。');
          const next=applyCooperativeKitchen(state.kitchen,state.inventory,state.dishes,command,{expectedRevision:expectedKitchenRevision,context:kitchenContext});
          state.kitchen=next.kitchen;state.inventory=next.inventory;state.dishes=next.dishes;break;
        }
        case 'upgradeTool': {
          if (!exact(command,['type','tool'])) fail('INVALID_COMMAND','工具升级参数无效。');
          // Never charge until each upgrade has an observable gameplay effect.
          fail('FEATURE_UNAVAILABLE','工具升级尚未开放。');
        }
        case 'participateEvent': {
          if (!exact(command,['type','eventId','choice'])) fail('INVALID_COMMAND','活动参数无效。');
          state.eventMemories=participateInIslandEvent(state.eventMemories,state.calendar,command.eventId,command.choice); break;
        }
        case 'animalCommand': {
          if (!exact(command,['type','command']) || !command.command || typeof command.command!=='object' || Array.isArray(command.command) || !['addHome','removeHome','adopt','rename','move','feed','care','collect','feedAll','careAll','collectAll','buyHarvestTool','buildIncubator','loadEgg','nameHatch','setReproduction','nameBirth'].includes(command.command.type)) fail('INVALID_COMMAND','动物照护参数无效。');
          const result=applyAnimalCareCommand(state.animalCare.state,state.animalCare.inventory,command.command,{supportsFarmAnimalLifecycle,supportsAnimalHarvestTools,supportsAnimalBreeding,toolEconomy:{coins:state.coins,materials:state.exploration.inventory}});
          // Validate the animal operation first, then charge the same snapshot.
          // Neither failed validation nor a failed write consumes any resources.
          const action=command.command;
          const cost=action.type==='addHome' ? ANIMAL_HOME_COSTS[action.homeType] :
            action.type==='adopt' ? {coins:ANIMAL_ADOPTION_COSTS[action.species],materials:{}} : null;
          if (cost) {
            if (state.coins<cost.coins) fail('INSUFFICIENT_COINS','经营币不足，请先出售农场物品。');
            for (const [item,quantity] of Object.entries(cost.materials))
              if ((state.exploration.inventory[item] || 0)<quantity) fail('INSUFFICIENT_MATERIALS',`${EXPLORATION_ITEMS[item].name}不足，请先采集材料。`);
            state.coins-=cost.coins;
            for (const [item,quantity] of Object.entries(cost.materials)) state.exploration.inventory[item]-=quantity;
          }
          state.animalCare={state:result.animalCare,inventory:result.farmInventory};
          if(result.toolEconomy){state.coins=result.toolEconomy.coins;state.exploration.inventory=result.toolEconomy.materials;} break;
        }
        case 'animalMakeFeed': {
          if (!exact(command,['type','quantity']) || !Number.isSafeInteger(command.quantity) || command.quantity<1) fail('INVALID_COMMAND','饲料制作数量无效。');
          const fiber=state.exploration.inventory.wildFiber || 0, hay=state.animalCare.inventory.hay || 0;
          if (fiber<command.quantity) fail('INSUFFICIENT_INGREDIENTS','野草纤维不足。');
          if (hay>Number.MAX_SAFE_INTEGER-command.quantity) fail('INVENTORY_LIMIT','饲料数量已达上限。');
          state.exploration.inventory.wildFiber=fiber-command.quantity;
          state.animalCare.inventory.hay=hay+command.quantity; break;
        }
        case 'animalSell': {
          if (!exact(command,['type','product','quantity']) || !Object.hasOwn(ANIMAL_PRODUCT_PRICES,command.product) || !Number.isSafeInteger(command.quantity) || command.quantity<1) fail('INVALID_COMMAND','动物产物交易参数无效。');
          const count=state.animalCare.inventory[command.product] || 0, total=ANIMAL_PRODUCT_PRICES[command.product]*command.quantity;
          if (count<command.quantity) fail('INSUFFICIENT_ITEMS','动物产物不足。');
          if (!Number.isSafeInteger(total) || state.coins>Number.MAX_SAFE_INTEGER-total) fail('COIN_LIMIT','经营币数量已达上限。');
          state.animalCare.inventory[command.product]=count-command.quantity; state.coins+=total; break;
        }
        case 'explorationGather': {
          if (!exact(command,['type','node'])) fail('INVALID_COMMAND','采集参数无效。');
          const result=applyExplorationCommand(state.exploration.state,state.exploration.inventory,{type:'gather',node:command.node});
          state.exploration={state:result.state,inventory:result.inventory};questEvents.push({activity:'resource',itemId:result.result.item,quantity:result.result.quantity});break;
        }
        case 'marketTrade': {
          if (!exact(command,['type','side','item','quantity']) || !['buy','sell'].includes(command.side)) fail('INVALID_COMMAND','交易参数无效。');
          const result=trade({coins:state.coins,inventory:state.inventory},{type:command.side,item:command.item,quantity:command.quantity});
          state.coins=result.coins;state.inventory=result.inventory;break;
        }
        case 'storageChestAction': {
          if(!supportsStorageChests||!supportsItemInstances)fail('STORAGE_CHESTS_NOT_READY','储物箱暂不可用。');
          if(!exact(command,['type','command'])||!integer(expectedRevision))fail('INVALID_COMMAND','请重新选择储物箱。');
          const context=checkedGrassContext(storageChestContext),ledger=state.storageChests??createStorageChestLedger(),chestWorld=storageChestWorld(state,{...context,soil:snapshot.soilCandidate??state.soil});
          if(command.command?.type!=='create'){const chest=ledger.chests.find(c=>c.id===command.command?.chestId);if(!chest||!chestWorld.near(chest.tileId))fail('CHEST_TOO_FAR','请先走到储物箱旁。');}
          const materialRegistry=createProjectItemRegistry();
          const result=applyStorageChestAction({ledger,bank:state.itemInstances??createItemInstanceBank(24),materials:state.exploration.inventory},command.command,{canPlace:chestWorld.canPlace,createMaterialItem:(id,count)=>materialRegistry.createItem('(O)'+id,count),clockTicks:()=>String(BigInt(Date.now())*10000n+621355968000000000n)});
          state.storageChests=result.ledger;state.itemInstances=result.bank;state.exploration.inventory=result.materials;break;
        }
        case 'worldSignAction': {
          if(!supportsWorldSigns)fail('WORLD_SIGNS_NOT_READY','World signs are not enabled.');
          if(!exact(command,['type','command'])||!integer(expectedRevision))fail('INVALID_COMMAND','Reopen the sign to continue.');
          const context=checkedGrassContext(worldSignContext),ledger=state.worldSigns??createWorldSignLedger(),world=worldSignWorld({...state,worldSigns:ledger},{...context,soil:snapshot.soilCandidate??state.soil}),registry=createProjectItemRegistry();
          const result=applyWorldSignAction({ledger,bank:state.itemInstances??createItemInstanceBank(24),materials:state.exploration.inventory},command.command,{near:world.near,canPlace:world.canPlace,createSignBaseObject:(tile,id)=>{if(id!=='world_sign')throw Error('WORLD_SIGN_UNKNOWN_TEMPLATE');return{...registry.createItem('(BC)world_sign'),tileLocation:tile};},createMaterialItem:(id,count)=>registry.createItem('(O)'+id,count),clockTicks:()=>String(BigInt(Date.now())*10000n+621355968000000000n)});
          state.worldSigns=result.ledger;state.itemInstances=result.bank;state.exploration.inventory=result.materials;break;
        }
        case 'workbenchCraft': {
          if(!supportsStorageChests||!supportsItemInstances)fail('WORKBENCH_NOT_READY','制作工作台暂不可用。');
          if(!exact(command,['type','command'])||!integer(expectedRevision))fail('INVALID_COMMAND','请重新打开制作工作台。');
          const context=checkedGrassContext(workbenchContext);
          const result=applyWorkbenchCraft({ledger:state.storageChests??createStorageChestLedger(),bank:state.itemInstances??createItemInstanceBank(24)},command.command,{buildingSnapshot:context.buildings,actorPosition:context.player,lockHeld:context.lockHeld===true,recipeCatalog:WORKBENCH_RECIPE_CATALOG,registry:createProjectItemRegistry(),clockTicks:()=>String(BigInt(Date.now())*10000n+621355968000000000n)});
          state.storageChests=result.ledger;state.itemInstances=result.bank;break;
        }
        case 'instanceOrganize': {
          if(!supportsItemInstances||!state.itemInstances)fail('ITEM_INSTANCES_NOT_READY','实例背包不可用。');
          if(!exact(command,['type','bankRevision'])||!integer(expectedRevision)||!integer(command.bankRevision)||command.bankRevision!==state.itemInstances.revision)fail('REVISION_CONFLICT','背包已变化，请重新打开后整理。');
          state.itemInstances=organizeInstanceSlots(state.itemInstances,{clockTicks:()=>String(BigInt(Date.now())*10000n+621355968000000000n)});break;
        }
        case 'instanceMove': {
          if(!supportsItemInstances||!state.itemInstances)fail('ITEM_INSTANCES_NOT_READY','实例背包不可用。');
          if(!exact(command,['type','from','to','mode','bankRevision'])||!integer(command.bankRevision)||command.bankRevision!==state.itemInstances.revision)fail('REVISION_CONFLICT','背包已变化，请重新选择。');
          state.itemInstances=moveInstanceSlots(state.itemInstances,command,{clockTicks:()=>String(BigInt(Date.now())*10000n+621355968000000000n)});break;
        }
        case 'instanceSell': {
          if(!supportsItemInstances||!state.itemInstances)fail('ITEM_INSTANCES_NOT_READY','实例背包不可用。');
          if(!exact(command,['type','slot','quantity','bankRevision'])||!integer(command.bankRevision)||command.bankRevision!==state.itemInstances.revision)fail('REVISION_CONFLICT','背包已变化，请重新选择。');
          const result=applyInstanceBankCommand(state.itemInstances,{type:'take',slot:command.slot,count:command.quantity},{itemRules:itemInstanceRules,clockTicks:()=>String(BigInt(Date.now())*10000n+621355968000000000n)}),item=result.taken;
          if(!Object.hasOwn(WORKSHOP_RECIPES,item.itemId)||item.quality!==0||!integer(item.price))fail('INSTANCE_SALE_UNAVAILABLE','这件物品尚不能按实例价格出售。');
          const amount=item.price*item.count;if(!integer(amount)||!integer(state.coins+amount))fail('COIN_LIMIT','经营币数量已达上限。');
          state.coins+=amount;state.itemInstances=result.bank;break;
        }
        case 'workshopSell': {
          if (!exact(command,['type','product','quantity'])) fail('INVALID_COMMAND','加工品交易参数无效。');
          const result=useWorkshopProduct(state.workshop,state.coins,{type:'sell',product:command.product,quantity:command.quantity});
          state.workshop=result.workshop;state.coins=result.coins;break;
        }
        case 'workshopStart': case 'workshopCollect': {
          const start=command.type==='workshopStart';
          if (!(start ? exact(command,['type','id','recipe']) : exact(command,['type','id']))) fail('INVALID_COMMAND','工坊操作无效。');
          const source=start && Object.hasOwn(WORKSHOP_RECIPES,command.recipe) ? WORKSHOP_RECIPES[command.recipe].source : undefined;
          const collectedItem=!start&&state.workshop.stations[command.id]?.type==='craft_bench'?state.workshop.stations[command.id].machine.job?.item:null;
          const inventory=source==='exploration'?state.exploration.inventory:source==='animal'?state.animalCare.inventory:source==='fishery'?(state.fishery?.produce??{}):state.inventory;
          const result=applyWorkshopCommand(state.workshop,inventory,start?{type:'start',id:command.id,recipe:command.recipe}:{type:'collect',id:command.id},{supportsItemInstances,itemInstances:state.itemInstances,clockTicks:()=>String(BigInt(Date.now())*10000n+621355968000000000n),season:state.calendar.season,isOutdoors:false,raining:weatherForDay(state.calendar)==='rain',location:{id:'cottage-workshop'},player:{id:'self'}});
          state.workshop=result.workshop;if(result.itemInstances)state.itemInstances=result.itemInstances;
          if(collectedItem)questEvents.push({activity:'crafting',itemId:collectedItem.itemId,quantity:collectedItem.count});
          if(source==='exploration') state.exploration.inventory=result.farmInventory;
          else if(source==='animal') state.animalCare.inventory=result.farmInventory;
          else if(source==='fishery'){if(!state.fishery)fail('FISHERY_NOT_READY','尚无已领取鱼卵。');state.fishery.produce=result.farmInventory;state.fishery.revision++;}
          else state.inventory=result.farmInventory;
          break;
        }
        case 'plant': case 'plantPlots': {
          // The caller must verify each tile is tilled and reachable; this store
          // owns crop and inventory state, not the map's geometry or soil layer.
          const batch=command.type==='plantPlots';
          if (!(batch ? exact(command,['type','plotIds','crop']) : exact(command,['type','plotId','crop'])) || !Object.hasOwn(CROPS,command.crop))
            fail('INVALID_COMMAND','种植参数无效。');
          const ids=batch ? command.plotIds : [command.plotId];
          if (!Array.isArray(ids)||ids.length<1||ids.length>1000||!ids.every(validId)||new Set(ids).size!==ids.length)
            fail('INVALID_COMMAND','种植参数无效。');
          if (ids.some(id=>Object.hasOwn(state.plots,id))) fail('PLOT_OCCUPIED','所选地块中已有作物。');
          if (Object.keys(state.plots).length+ids.length>1000) fail('PLOT_LIMIT','当前种植地块已满。');
          if(state.giantCrops&&giantCropOccupiedPlots(state.giantCrops).some(p=>ids.includes(p.id)))fail('GIANT_CROP_OCCUPIED','先收获这片巨型作物，再播种。');
          if(state.schemaVersion>=4&&!cropIsInSeason(currentCropData(command.crop),{season:state.calendar.season}))fail('WRONG_SEASON','这个季节不适合播种这种作物。');
          const def=CROPS[command.crop]; if (state.inventory[def.seed]<ids.length) fail('INSUFFICIENT_SEEDS','种子不足。');
          if(state.schemaVersion>=5&&ids.some(id=>!soilIds(state.soil).includes(id)))fail('NOT_TILLED','先开垦土地，再播种。');
          const wateredToday=weatherForDay(state.calendar)==='rain';
          state.inventory[def.seed]-=ids.length;
          for (const id of ids) state.plots[id]={crop:command.crop,watered:0,wateredToday:state.schemaVersion>=5?state.soil.watered.includes(id):wateredToday,...(state.schemaVersion>=4?{lifecycle:createCropLifecycle(currentCropData(command.crop))}:{})};
          break;
        }
        case 'water': case 'harvest': case 'waterPlots': case 'harvestPlots': {
          // Batch operations are all-or-nothing: validate every plot and inventory
          // change on this in-memory snapshot before writing the single save.
          const batch=command.type.endsWith('Plots');
          const watering=command.type==='water'||command.type==='waterPlots';
          if (!(batch ? exact(command,['type','plotIds']) : exact(command,['type','plotId']))) fail('INVALID_COMMAND','地块参数无效。');
          const ids=batch ? command.plotIds : [command.plotId];
          if (!Array.isArray(ids) || ids.length<1 || ids.length>1000 || !ids.every(validId) || new Set(ids).size!==ids.length)
            fail('INVALID_COMMAND','地块参数无效。');
          for (const id of ids) {
            if(state.schemaVersion>=5&&watering&&!Object.hasOwn(state.plots,id)){if(!soilIds(state.soil).includes(id))fail('NOT_TILLED','土地尚未开垦。');if(state.soil.watered.includes(id))fail('ALREADY_WATERED','这块土地已经湿润。');state.soil.watered.push(id);continue;}
            if (!Object.hasOwn(state.plots,id)) fail('EMPTY_PLOT','所选地块中有空地。');
            const plot=state.plots[id], def=CROPS[plot.crop];
            if (watering) {
              if (state.schemaVersion<5&&plot.watered>=def.waters) fail('CROP_READY','所选作物中有已成熟的作物。');
              if (plot.wateredToday) fail('ALREADY_WATERED','所选作物中有今天已浇过水的作物。');
              plot.wateredToday=true;
              if(state.schemaVersion>=5)state.soil.watered.push(id);
            } else {
              if (plot.watered<def.waters||state.schemaVersion>=4&&!cropLifecycleReady(plot.lifecycle,currentCropData(plot.crop))) fail('CROP_NOT_READY','所选作物中有尚未成熟的作物。');
              const data=currentCropData(plot.crop),lifecycle=state.schemaVersion>=4?regrowCropAfterHarvest(plot.lifecycle,data):null;
              const amount=harvestYield(plot.crop,state.calendar.season),regrowth=state.schemaVersion>=4?{retain:lifecycle!==null,completedDays:lifecycle?cropLifecycleProgress(lifecycle,data):null,wateredToday:lifecycle!==null&&(state.schemaVersion>=5?state.soil.watered.includes(id):weatherForDay(state.calendar)==='rain')}:cropRegrowth(data,def.waters,{rainToday:weatherForDay(state.calendar)==='rain'});
              if (state.inventory[def.produce]>Number.MAX_SAFE_INTEGER-amount || (!regrowth.retain && state.inventory[def.seed]===Number.MAX_SAFE_INTEGER))
                fail('INVENTORY_LIMIT','库存已达到上限，暂时无法收获。');
              state.inventory[def.produce]+=amount;
              questEvents.push({activity:'harvest',itemId:def.produce,quantity:amount});
              if (regrowth.retain) {
                if(state.schemaVersion>=4)plot.lifecycle=lifecycle;
                plot.watered=regrowth.completedDays;
                plot.wateredToday=regrowth.wateredToday;
              } else { state.inventory[def.seed]++; delete state.plots[id]; }
            }
          }
          break;
        }
        case 'clearCrop': {
          if (!exact(command,['type','plotId']) || !validId(command.plotId)) fail('INVALID_COMMAND','地块参数无效。');
          if (!Object.hasOwn(state.plots,command.plotId)) fail('EMPTY_PLOT','这块地还没有作物。');
          delete state.plots[command.plotId]; break;
        }
        case 'advanceDay': {
          if (!exact(command,['type'])) fail('INVALID_COMMAND','日历操作无效。');
          const cal=state.calendar,previousCalendar={...state.calendar};
          if (cal.day === DAYS_PER_SEASON && cal.season === 'winter' && cal.year === Number.MAX_SAFE_INTEGER) fail('CALENDAR_LIMIT','游戏日历已达到年份上限。');
          Object.assign(cal,advanceGameDate(cal));
          const exploration=state.exploration;
          const advanced=applyExplorationCommand(exploration.state,exploration.inventory,{type:'advanceDay',day:exploration.state.day+1});
          state.exploration={state:advanced.state,inventory:advanced.inventory};
          state.workshop=applyWorkshopCommand(state.workshop,state.inventory,{type:'advanceDay'},{season:cal.season,isOutdoors:false,raining:weatherForDay(cal)==='rain',location:{id:'cottage-workshop'},player:{id:'self'}}).workshop;
          const animals=applyAnimalCareCommand(state.animalCare.state,state.animalCare.inventory,{type:'advanceDay'},{supportsFarmAnimalLifecycle,supportsAnimalHarvestTools,supportsAnimalBreeding,grazing:state.grass?.ledger.grazing??{}});
          state.animalCare={state:animals.animalCare,inventory:animals.farmInventory};
          if(state.schemaVersion>=5){
            const wet=new Set(state.soil.watered);
            for(const [id,plot]of Object.entries(state.plots)){
              if(!state.plots[id])continue;const data=currentCropData(plot.crop),watered=plot.wateredToday;
              plot.lifecycle=advanceCropLifecycle(plot.lifecycle,data,{watered,inSeason:cropIsInSeason(data,{season:cal.season})});
              plot.watered=cropLifecycleProgress(plot.lifecycle,data);
              if(supportsGiantCrops&&plot.crop==='pumpkin'&&growGiantCropAtAnchor(state,id,{...checkedGrassContext(),watered})){
                state.inventory={teaSapling:0,teaLeaf:0,...state.inventory};state.indoorPots??={};state.grass??=createGrassFarm(previousCalendar);state.schemaVersion=Math.max(9,state.schemaVersion);
              }
            }
            state.soil.watered=soilIds(state.soil).filter(id=>weatherForDay(cal)==='rain'||overnightSoilWater(wet.has(id)?1:0)===1);
            for(const [id,plot]of Object.entries(state.plots))plot.wateredToday=state.soil.watered.includes(id);
          }
          for (const plot of state.schemaVersion>=5?[]:Object.values(state.plots)) {
            const data=currentCropData(plot.crop);
            if(state.schemaVersion>=4){
              plot.lifecycle=advanceCropLifecycle(plot.lifecycle,data,{watered:plot.wateredToday,inSeason:cropIsInSeason(data,{season:cal.season})});
              plot.watered=cropLifecycleProgress(plot.lifecycle,data);
              plot.wateredToday=weatherForDay(cal)==='rain'&&!cropLifecycleReady(plot.lifecycle,data)&&!plot.lifecycle.dead;
              continue;
            }
            const next=advanceCropProgress({completedDays:plot.watered,wateredToday:plot.wateredToday},{requiredDays:CROPS[plot.crop].waters,needsWatering:data.NeedsWatering,rainTomorrow:weatherForDay(cal)==='rain'});
            plot.watered=next.completedDays;plot.wateredToday=next.wateredToday;
          }
          if(state.schemaVersion>=10)state.fishery=advanceFarmFishery(state.fishery,previousCalendar,state.calendar,checkedFisheryBuildings());
          if(state.crabPots){const result=applyCrabPotAction(state,{type:'day'});state.crabPots=result.ledger;state.exploration.inventory=result.materials;state.fishery=result.fishery;}
          if(state.schemaVersion>=8)applyGrassFarmCommand(state,{type:'day'},checkedGrassContext());
          if(state.schemaVersion>=6){
            if(!Array.isArray(indoorPotRooms)||new Set(indoorPotRooms.map(c=>c?.room?.homeId)).size!==indoorPotRooms.length)fail('INVALID_POT_CONTEXT','过日需要所有已登记住宅的最新布局。');
            for(const [homeId,ledger]of Object.entries(state.indoorPots)){
              const context=indoorPotRooms.find(c=>c?.room?.homeId===homeId);checkedRoom(context);
              const result=applyIndoorPotHostCommand(ledger,state.inventory,{type:'advanceDay'},{room:context.room,expectedRevision:ledger.revision,calendar:state.calendar});state.indoorPots[homeId]=result.ledger;state.inventory=result.inventory;
            }
          }
          break;
        }
        case 'cook': {
          if (!exact(command,['type','recipe']) || !Object.hasOwn(COOKING_RECIPES,command.recipe)) fail('INVALID_COMMAND','食谱无效。');
          const recipe=COOKING_RECIPES[command.recipe];
          if (state.inventory[recipe.ingredient]<recipe.amount) fail('INSUFFICIENT_INGREDIENTS','食材不足。');
          if (state.dishes[command.recipe]===Number.MAX_SAFE_INTEGER) fail('INVENTORY_LIMIT','料理数量已达上限。');
          state.inventory[recipe.ingredient]-=recipe.amount; state.dishes[command.recipe]++; break;
        }
        case 'starterSeeds': {
          if (!exact(command,['type'])) fail('INVALID_COMMAND','补给参数无效。');
          if (Object.keys(state.plots).length || Object.values(state.indoorPots??{}).some(l=>Object.values(l.pots).some(p=>p.soil?.crop||p.bush||p.heldObject)) || Object.values(CROPS).some(({seed,produce}) => state.inventory[seed] > 0 || state.inventory[produce] > 0))
            fail('SUPPLY_NOT_NEEDED','农场还有种子、作物或收获，暂时不需要补给。');
          state.inventory.carrotSeed=3; break;
        }
        case 'exchangeSeeds': {
          if (!exact(command,['type','source','target']) || !Object.hasOwn(CROPS,command.source) || !Object.hasOwn(CROPS,command.target) || command.source===command.target) fail('INVALID_COMMAND','种子交换参数无效。');
          const produce=CROPS[command.source].produce,seed=CROPS[command.target].seed;
          if(state.inventory[produce]<2)fail('INSUFFICIENT_INGREDIENTS','交换需要 2 个对应收获。');
          if(state.inventory[seed]===Number.MAX_SAFE_INTEGER)fail('INVENTORY_LIMIT','种子数量已达上限。');
          state.inventory[produce]-=2;state.inventory[seed]++;break;
        }
        case 'saveSeeds': {
          if (!exact(command,['type','crop']) || !Object.hasOwn(CROPS,command.crop)) fail('INVALID_COMMAND','留种作物无效。');
          const {produce,seed}=CROPS[command.crop];
          if (state.inventory[produce]<1) fail('INSUFFICIENT_INGREDIENTS','收获不足，无法留种。');
          if (state.inventory[seed]>Number.MAX_SAFE_INTEGER-2) fail('INVENTORY_LIMIT','种子数量已达上限。');
          state.inventory[produce]--; state.inventory[seed]+=2; break;
        }
        case 'gift': {
          if (!exact(command,['type'])&&!exact(command,['type','item'])) fail('INVALID_COMMAND','照护参数无效。');
          if (Object.hasOwn(command,'item')&&!Object.values(CROPS).some(c=>c.produce===command.item)&&!Object.hasOwn(COOKING_RECIPES,command.item)) fail('INVALID_COMMAND','礼物无效。');
          const item=command.item??['strawberry','carrot','pumpkin'].find(key=>state.inventory[key]>0);
          const source=item&&Object.hasOwn(COOKING_RECIPES,item)?state.dishes:state.inventory;
          if (!item||source[item]<1) fail('NO_HARVEST','所选收获或料理不足，请重新选择礼物。');
          if (state.pet.interactions === Number.MAX_SAFE_INTEGER) fail('INTERACTION_LIMIT','陪伴记录已达到上限。');
          source[item]--; state.pet.affection=Math.min(100,state.pet.affection+2); state.pet.interactions++; state.pet.lastAction='gift'; break;
        }
        case 'pet': case 'feed': case 'play': {
          if (!exact(command,['type'])) fail('INVALID_COMMAND','照护参数无效。');
          if (state.pet.interactions === Number.MAX_SAFE_INTEGER) fail('INTERACTION_LIMIT','陪伴记录已达到上限。');
          state.pet.affection=Math.min(100,state.pet.affection+1); state.pet.interactions++; state.pet.lastAction=command.type; break;
        }
        default: fail('INVALID_COMMAND','未知操作。');
      }
      if(supportsFoodBuffs&&state.foodBuffs)state.foodBuffs=clearFoodBuffsOnNewDay(state.foodBuffs,state.calendar);
      if(supportsIslandOrders&&state.islandOrders)state.islandOrders=applyIslandOrderEvents(state.islandOrders,questEvents,state.calendar);
      if(supportsQuestJournal&&state.questJournal&&questEvents.length)state.questJournal=applyQuestJournalEvents(state.questJournal,questEvents);
      if (state.revision === Number.MAX_SAFE_INTEGER) fail('REVISION_LIMIT','存档已达到版本上限。');
      if(state.animalCare.state.schemaVersion>=2)state.animalCare.state=reconcileAnimalProduceTotals(state.animalCare.state,state.animalCare.inventory);
      state.revision++; validate(state);
      if (read(FARM_CALENDAR_SAVE_KEY)!==snapshot.raw || (read(LEGACY_FARM_CALENDAR_SAVE_KEY)!==state.legacy.farm || read(OVERWORLD_SAVE_KEY)!==state.legacy.world || read(CALENDAR_SAVE_KEY)!==state.legacy.calendar))
        fail('REVISION_CONFLICT','存档已更新，请重新读取。');
      if(supportsUnifiedSoil&&(read(FARM_TERRAIN_SAVE_KEY)!==snapshot.terrainRaw||read(LEGACY_SOIL_SAVE_KEY)!==snapshot.soilRaw))fail('REVISION_CONFLICT','土地已变化，请重试。');
      if(grassBuildingRaw!==undefined&&(read('couplefit-building-v1')!==grassBuildingRaw||read(PLAYER_PATHS_SAVE_KEY)!==grassPathsRaw))fail('REVISION_CONFLICT','草场设施或道路已变化，未保存。');
      if(roomRaw!==undefined&&read('couplefit-building-v1')!==roomRaw)fail('ROOM_REVISION_CONFLICT','住宅布局已变化，操作未保存。');
      if(state.schemaVersion>=10)assertFisheryLegacy(state.fishery,storage);
      if(fisheryBuildingRaw!==undefined&&read('couplefit-building-v1')!==fisheryBuildingRaw)fail('FACILITY_REVISION_CONFLICT','水产设施已变化，未保存。');
      try { storage.setItem(FARM_CALENDAR_SAVE_KEY,JSON.stringify(state)); } catch(cause) { throw new FarmCalendarError('STORAGE_WRITE','保存失败，操作未保存。',cause); }
      return clone(state);
    }
  });
}
