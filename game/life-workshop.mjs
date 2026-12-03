/**
 * Island workshop rules. This module only transforms caller-provided snapshots.
 * It performs no I/O: persist the returned farm inventory and workshop state in
 * the SAME transaction, under the farm write lock. Never use it as a health
 * rewards ledger or as a cross-device authority.
 *
 * An occupied station stores its output until collected. Time advances only
 * when the game explicitly advances a day; closing the game is never a penalty.
 */
export const WORKSHOP_RECIPES = Object.freeze({
  strawberry_preserve: Object.freeze({name:'草莓蜜饯', station:'preserving_jar', ingredient:'strawberry', amount:2, product:'strawberry_preserve', output:1, days:2}),
  carrot_pickle: Object.freeze({name:'香脆胡萝卜', station:'preserving_jar', ingredient:'carrot', amount:2, product:'carrot_pickle', output:1, days:2}),
  pumpkin_flour: Object.freeze({name:'南瓜粉', station:'mill', ingredient:'pumpkin', amount:1, product:'pumpkin_flour', output:2, days:1}),
  wild_berry_preserve: Object.freeze({name:'野莓蜜饯', station:'preserving_jar', ingredient:'wildBerry', source:'exploration', amount:2, product:'wild_berry_preserve', output:1, days:2}),
  egg_sauce: Object.freeze({name:'香浓蛋酱', station:'preserving_jar', ingredient:'egg', source:'animal', amount:1, product:'egg_sauce', output:1, days:1}),
  fresh_cheese: Object.freeze({name:'鲜奶软酪', station:'preserving_jar', ingredient:'milk', source:'animal', amount:1, product:'fresh_cheese', output:1, days:1}),
  wooden_charm: Object.freeze({name:'木雕小挂饰', station:'craft_bench', ingredient:'driftwood', source:'exploration', amount:4, product:'wooden_charm', output:1, days:1}),
  woven_coaster: Object.freeze({name:'编织杯垫', station:'craft_bench', ingredient:'wildFiber', source:'exploration', amount:4, product:'woven_coaster', output:1, days:1}),
  pebble_ornament: Object.freeze({name:'彩石摆件', station:'craft_bench', ingredient:'pebble', source:'exploration', amount:4, product:'pebble_ornament', output:1, days:1})
});
export const WORKSHOP_STATIONS = Object.freeze({
  preserving_jar:Object.freeze({name:'腌制罐'}),
  mill:Object.freeze({name:'小石磨'}),
  craft_bench:Object.freeze({name:'手作台'})
});
// Prices are island operating coins, never health points. Processed foods are
// picnic provisions for the couple; they are not food for the cat.
export const WORKSHOP_PRODUCTS = Object.freeze({
  strawberry_preserve:Object.freeze({name:'草莓蜜饯',sell:40,picnic:true}),
  carrot_pickle:Object.freeze({name:'香脆胡萝卜',sell:28,picnic:true}),
  pumpkin_flour:Object.freeze({name:'南瓜粉',sell:16,picnic:false}),
  wild_berry_preserve:Object.freeze({name:'野莓蜜饯',sell:36,picnic:true}),
  egg_sauce:Object.freeze({name:'香浓蛋酱',sell:32,picnic:true}),
  fresh_cheese:Object.freeze({name:'鲜奶软酪',sell:48,picnic:true}),
  wooden_charm:Object.freeze({name:'木雕小挂饰',sell:32,picnic:false}),
  woven_coaster:Object.freeze({name:'编织杯垫',sell:30,picnic:false}),
  pebble_ornament:Object.freeze({name:'彩石摆件',sell:28,picnic:false})
});
const MAX_STATIONS=100;
const validId = value => typeof value === 'string' && /^[a-zA-Z0-9_-]{1,40}$/.test(value) && !['__proto__','constructor','prototype'].includes(value);
const integer = value => Number.isSafeInteger(value) && value>=0;
const exact = (value,keys) => value && typeof value==='object' && !Array.isArray(value) && Object.keys(value).sort().join(',') === [...keys].sort().join(',');
const copy = value => JSON.parse(JSON.stringify(value));
const fail = (code,message) => { const error=new Error(message); error.code=code; throw error; };
const products=[...new Set(Object.values(WORKSHOP_RECIPES).map(recipe=>recipe.product))];

export function createWorkshop() {
  return {schemaVersion:1, stations:{}, products:Object.fromEntries(products.map(product=>[product,0]))};
}

/** Upgrade only the exact previous product set; reject unknown future fields. */
export function upgradeWorkshop(state) {
  const legacy=['strawberry_preserve','carrot_pickle','pumpkin_flour'];
  const withBerry=[...legacy,'wild_berry_preserve'];
  const beforeAnimal=[...withBerry,'wooden_charm','woven_coaster','pebble_ornament'];
  if (!state || !(exact(state.products,legacy)||exact(state.products,withBerry)||exact(state.products,beforeAnimal)||exact(state.products,products))) return state;
  const upgraded={...state,products:{...Object.fromEntries(products.map(id=>[id,0])),...state.products}};
  if (state.stations && typeof state.stations==='object' && !Array.isArray(state.stations) && !Object.hasOwn(state.stations,'craft'))
    upgraded.stations={...state.stations,craft:{type:'craft_bench',job:null}};
  return upgraded;
}

/** Reject unknown or malformed data instead of overwriting a future save. */
export function validateWorkshop(state) {
  if (!exact(state,['schemaVersion','stations','products']) || state.schemaVersion!==1 ||
      !state.stations || typeof state.stations!=='object' || Array.isArray(state.stations) ||
      Object.keys(state.stations).length>MAX_STATIONS || !exact(state.products,products) ||
      !Object.values(state.products).every(integer)) fail('INVALID_WORKSHOP','工坊状态无效。');
  for (const [id,station] of Object.entries(state.stations)) {
    if (!validId(id) || !exact(station,['type','job']) || !Object.hasOwn(WORKSHOP_STATIONS,station.type))
      fail('INVALID_WORKSHOP','工坊设施无效。');
    if (station.job!==null) {
      if (!exact(station.job,['recipe','remainingDays']) || !Object.hasOwn(WORKSHOP_RECIPES,station.job.recipe))
        fail('INVALID_WORKSHOP','加工任务无效。');
      const recipe=WORKSHOP_RECIPES[station.job.recipe];
      if (recipe.station!==station.type || !integer(station.job.remainingDays) || station.job.remainingDays>recipe.days)
        fail('INVALID_WORKSHOP','加工任务无效。');
    }
  }
  return state;
}

/**
 * Commands: addStation {id,stationType}; removeStation {id}; start {id,recipe};
 * advanceDay; collect {id}. addStation/removeStation do not charge/refund
 * construction materials: callers must handle those in the same transaction.
 * Returned farmInventory is a new snapshot, never mutate the caller's input.
 */
export function applyWorkshopCommand(workshop, farmInventory, command) {
  validateWorkshop(workshop);
  if (!farmInventory || typeof farmInventory!=='object' || Array.isArray(farmInventory) ||
      !Object.values(farmInventory).every(integer)) fail('INVALID_INVENTORY','农场库存无效。');
  if (!command || typeof command!=='object' || Array.isArray(command)) fail('INVALID_COMMAND','工坊操作无效。');
  const state=copy(workshop), inventory={...farmInventory};
  switch(command.type) {
    case 'addStation': {
      if (!exact(command,['type','id','stationType']) || !validId(command.id) || !Object.hasOwn(WORKSHOP_STATIONS,command.stationType)) fail('INVALID_COMMAND','设施参数无效。');
      if (Object.hasOwn(state.stations,command.id)) fail('STATION_EXISTS','这个位置已有设施。');
      if (Object.keys(state.stations).length>=MAX_STATIONS) fail('STATION_LIMIT','工坊设施已满。');
      state.stations[command.id]={type:command.stationType,job:null}; break;
    }
    case 'removeStation': {
      if (!exact(command,['type','id']) || !validId(command.id)) fail('INVALID_COMMAND','设施参数无效。');
      const station=Object.hasOwn(state.stations,command.id) && state.stations[command.id];
      if (!station) fail('STATION_NOT_FOUND','找不到这个设施。');
      if (station.job!==null) fail('STATION_BUSY','请先收取加工完成的物品。');
      delete state.stations[command.id]; break;
    }
    case 'start': {
      if (!exact(command,['type','id','recipe']) || !validId(command.id) || !Object.hasOwn(WORKSHOP_RECIPES,command.recipe)) fail('INVALID_COMMAND','加工参数无效。');
      const station=Object.hasOwn(state.stations,command.id) && state.stations[command.id];
      if (!station) fail('STATION_NOT_FOUND','找不到这个设施。');
      const recipe=WORKSHOP_RECIPES[command.recipe];
      if (station.type!==recipe.station) fail('WRONG_STATION','此设施无法加工这份配方。');
      if (station.job!==null) fail('STATION_BUSY','这个设施正在使用。');
      if (!integer(inventory[recipe.ingredient]) || inventory[recipe.ingredient]<recipe.amount) fail('INSUFFICIENT_INGREDIENTS','加工材料不足。');
      inventory[recipe.ingredient]-=recipe.amount;
      station.job={recipe:command.recipe,remainingDays:recipe.days}; break;
    }
    case 'advanceDay': {
      if (!exact(command,['type'])) fail('INVALID_COMMAND','时间参数无效。');
      for (const station of Object.values(state.stations)) if (station.job && station.job.remainingDays>0) station.job.remainingDays--;
      break;
    }
    case 'collect': {
      if (!exact(command,['type','id']) || !validId(command.id)) fail('INVALID_COMMAND','设施参数无效。');
      const station=Object.hasOwn(state.stations,command.id) && state.stations[command.id];
      if (!station) fail('STATION_NOT_FOUND','找不到这个设施。');
      if (!station.job) fail('NO_JOB','设施里没有加工物品。');
      if (station.job.remainingDays>0) fail('NOT_READY','物品还在加工中。');
      const recipe=WORKSHOP_RECIPES[station.job.recipe];
      if (state.products[recipe.product]>Number.MAX_SAFE_INTEGER-recipe.output) fail('INVENTORY_LIMIT','工坊库存已满。');
      state.products[recipe.product]+=recipe.output; station.job=null; break;
    }
    default: fail('INVALID_COMMAND','未知工坊操作。');
  }
  return {workshop:state,farmInventory:inventory};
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
  validateWorkshop(workshop);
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
