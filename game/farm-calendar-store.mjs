/** Atomic local farm/calendar snapshot. Migration reads but never deletes old keys.
 * All farm, pet and calendar mutations must use this store after cutover. Separate
 * localStorage keys and cross-tab writes cannot provide transactional concurrency.
 */
import {CROPS, OVERWORLD_SAVE_KEY, createOverworldStore} from './overworld-systems.mjs';
import {CALENDAR_SAVE_KEY, createCalendarStore, SEASONS, DAYS_PER_SEASON} from './calendar.mjs';
import {weatherForDay} from './weather.mjs';

export const LEGACY_FARM_CALENDAR_SAVE_KEY = 'couplefit-farm-calendar-v2';
export const FARM_CALENDAR_SAVE_KEY = 'couplefit-farm-calendar-v3';
export const COOKING_RECIPES = Object.freeze({
  strawberry_jam: Object.freeze({name:'草莓果酱', ingredient:'strawberry', amount:2}),
  carrot_soup: Object.freeze({name:'胡萝卜汤', ingredient:'carrot', amount:2})
});
export function harvestYield(crop,season){if(!Object.hasOwn(CROPS,crop)||!SEASONS.includes(season))throw new TypeError('Invalid harvest');const def=CROPS[crop];return def.yield+(def.bonusSeasons.includes(season)?1:0)}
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
function validate(state, version = 3) {
  if (state && Number.isSafeInteger(state.schemaVersion) && state.schemaVersion !== version)
    fail('UNSUPPORTED_SCHEMA', '农场日历存档版本不支持，原内容已保留。');
  if (!exact(state, version === 2 ? ['schemaVersion','revision','inventory','plots','pet','calendar'] : ['schemaVersion','revision','inventory','plots','pet','calendar','dishes','legacy']) || state.schemaVersion !== version
      || (version === 3 && (!exact(state.dishes,Object.keys(COOKING_RECIPES)) || !Object.values(state.dishes).every(integer)
        || !exact(state.legacy,['farm','world','calendar']) || !Object.values(state.legacy).every(v => v === null || typeof v === 'string')))
      || !integer(state.revision) || !state.plots || typeof state.plots !== 'object' || Array.isArray(state.plots)
      || !Object.entries(state.plots).every(([id, plot]) => validId(id) && exact(plot,['crop','watered','wateredToday'])
        && typeof plot.wateredToday === 'boolean')
      || !exact(state.calendar,['year','season','day'])) fail('CORRUPT_SAVE','农场日历存档格式异常，原内容已保留。');
  const plots = Object.fromEntries(Object.entries(state.plots).map(([id, {crop, watered}]) => [id, {crop,watered}]));
  try {
    createOverworldStore({storage:mockStorage(OVERWORLD_SAVE_KEY,{schemaVersion:1,revision:state.revision,inventory:state.inventory,plots,pet:state.pet})}).load();
    createCalendarStore({storage:mockStorage(CALENDAR_SAVE_KEY,{schemaVersion:1,revision:0,...state.calendar})}).load();
  } catch (cause) { throw new FarmCalendarError('CORRUPT_SAVE','农场日历存档格式异常，原内容已保留。',cause); }
  return state;
}
export function createFarmCalendarStore({storage} = {}) {
  if (storage === undefined) { try { storage=globalThis.localStorage; } catch (cause) { throw new FarmCalendarError('STORAGE_UNAVAILABLE','本机存档不可用。',cause); } }
  if (!storage || typeof storage.getItem !== 'function' || typeof storage.setItem !== 'function') fail('STORAGE_UNAVAILABLE','本机存档不可用。');
  const read = key => { try { return storage.getItem(key); } catch (cause) { throw new FarmCalendarError('STORAGE_READ','读取存档失败。',cause); } };
  function readState() {
    const raw = read(FARM_CALENDAR_SAVE_KEY);
    if (raw !== null) {
      let state; try { state = JSON.parse(raw); } catch(cause) { throw new FarmCalendarError('CORRUPT_SAVE','农场日历存档无法解析，原内容已保留。',cause); }
      validate(state);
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
  return Object.freeze({
    load(){ return clone(readState().state); },
    commit(command,{expectedRevision}={}) {
      const snapshot=readState(), state=snapshot.state;
      if (expectedRevision !== undefined && (!integer(expectedRevision) || expectedRevision !== state.revision)) fail('REVISION_CONFLICT','存档已更新，请重新读取。');
      if (!command || typeof command !== 'object' || Array.isArray(command)) fail('INVALID_COMMAND','未知操作。');
      switch(command.type) {
        case 'plant': {
          if (!exact(command,['type','plotId','crop']) || !validId(command.plotId) || !Object.hasOwn(CROPS,command.crop)) fail('INVALID_COMMAND','种植参数无效。');
          if (Object.hasOwn(state.plots,command.plotId)) fail('PLOT_OCCUPIED','这块地已种植。');
          if (Object.keys(state.plots).length >= 1000) fail('PLOT_LIMIT','当前种植地块已满。');
          const def=CROPS[command.crop]; if (state.inventory[def.seed]<1) fail('INSUFFICIENT_SEEDS','种子不足。');
          state.inventory[def.seed]--; state.plots[command.plotId]={crop:command.crop,watered:0,wateredToday:weatherForDay(state.calendar)==='rain'}; break;
        }
        case 'water': case 'harvest': {
          if (!exact(command,['type','plotId']) || !validId(command.plotId)) fail('INVALID_COMMAND','地块参数无效。');
          if (!Object.hasOwn(state.plots,command.plotId)) fail('EMPTY_PLOT','这块地还没有作物。');
          const plot=state.plots[command.plotId], def=CROPS[plot.crop];
          if (command.type === 'water') {
            if (plot.watered >= def.waters) fail('CROP_READY','作物已经成熟，可以收获。');
            if (plot.wateredToday) fail('ALREADY_WATERED','今天已经浇过水了。');
            plot.wateredToday=true;
          } else {
            if (plot.watered < def.waters) fail('CROP_NOT_READY','作物还在生长，需要浇水并等到新的一天。');
            const amount=harvestYield(plot.crop,state.calendar.season);
            if (state.inventory[def.produce] > Number.MAX_SAFE_INTEGER-amount || (!def.regrowDays && state.inventory[def.seed] === Number.MAX_SAFE_INTEGER))
              fail('INVENTORY_LIMIT','库存已达到上限，暂时无法收获。');
            state.inventory[def.produce]+=amount;
            if (def.regrowDays) {
              // Regrowth uses existing fields, so old saves stay readable.
              // Rain waters a newly regrowing plant just as it waters a new seed.
              plot.watered=def.waters-def.regrowDays;
              plot.wateredToday=weatherForDay(state.calendar)==='rain';
            } else { state.inventory[def.seed]++; delete state.plots[command.plotId]; }
          } break;
        }
        case 'clearCrop': {
          if (!exact(command,['type','plotId']) || !validId(command.plotId)) fail('INVALID_COMMAND','地块参数无效。');
          if (!Object.hasOwn(state.plots,command.plotId)) fail('EMPTY_PLOT','这块地还没有作物。');
          delete state.plots[command.plotId]; break;
        }
        case 'advanceDay': {
          if (!exact(command,['type'])) fail('INVALID_COMMAND','日历操作无效。');
          const cal=state.calendar;
          if (cal.day === DAYS_PER_SEASON && cal.season === 'winter' && cal.year === Number.MAX_SAFE_INTEGER) fail('CALENDAR_LIMIT','游戏日历已达到年份上限。');
          if (cal.day < DAYS_PER_SEASON) cal.day++;
          else { const index=SEASONS.indexOf(cal.season); cal.day=1; cal.season=SEASONS[(index+1)%SEASONS.length]; if (index===SEASONS.length-1) cal.year++; }
          for (const plot of Object.values(state.plots)) { if (plot.wateredToday) plot.watered=Math.min(CROPS[plot.crop].waters,plot.watered+1); plot.wateredToday=weatherForDay(cal)==='rain'&&plot.watered<CROPS[plot.crop].waters; }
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
          if (Object.keys(state.plots).length || Object.values(CROPS).some(({seed,produce}) => state.inventory[seed] > 0 || state.inventory[produce] > 0))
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
      if (state.revision === Number.MAX_SAFE_INTEGER) fail('REVISION_LIMIT','存档已达到版本上限。');
      state.revision++; validate(state);
      if (read(FARM_CALENDAR_SAVE_KEY)!==snapshot.raw || (read(LEGACY_FARM_CALENDAR_SAVE_KEY)!==state.legacy.farm || read(OVERWORLD_SAVE_KEY)!==state.legacy.world || read(CALENDAR_SAVE_KEY)!==state.legacy.calendar))
        fail('REVISION_CONFLICT','存档已更新，请重新读取。');
      try { storage.setItem(FARM_CALENDAR_SAVE_KEY,JSON.stringify(state)); } catch(cause) { throw new FarmCalendarError('STORAGE_WRITE','保存失败，操作未保存。',cause); }
      return clone(state);
    }
  });
}
