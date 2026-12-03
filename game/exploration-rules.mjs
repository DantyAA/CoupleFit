/**
 * Island exploration rules; no I/O, clocks, randomness, or copyrighted content.
 * The caller must persist the returned state and inventory atomically and must
 * validate map proximity before dispatching a command. This local prototype is
 * neither a multiplayer authority nor a health-reward ledger.
 *
 * `day` is the island's monotonically increasing game-day index, not wall time.
 * Nodes regenerate when a subsequent explicit game day reaches readyDay.
 */
export const EXPLORATION_AREAS = Object.freeze({
  meadow: Object.freeze({name:'花野', requires:null, cost:Object.freeze({})}),
  grove: Object.freeze({name:'林间小径', requires:'meadow', cost:Object.freeze({driftwood:4, pebble:3})}),
  coast: Object.freeze({name:'潮汐海岸', requires:'grove', cost:Object.freeze({driftwood:8, wildFiber:5})}),
  woodland: Object.freeze({name:'深林', requires:'grove', cost:Object.freeze({driftwood:10, wildFiber:8, mushroom:3})}),
  highland: Object.freeze({name:'云岚山径', requires:'woodland', cost:Object.freeze({driftwood:12, pebble:12, pineCone:4})}),
  wetland: Object.freeze({name:'萤火湿地', requires:'coast', cost:Object.freeze({driftwood:10, wildFiber:10, shell:4})}),
  cove: Object.freeze({name:'月湾', requires:'coast', cost:Object.freeze({driftwood:12, pebble:8, seaGlass:3})})
});

export const EXPLORATION_ITEMS = Object.freeze({
  driftwood:Object.freeze({name:'枯木'}), pebble:Object.freeze({name:'圆石'}),
  wildFiber:Object.freeze({name:'野草纤维'}), wildBerry:Object.freeze({name:'野莓'}),
  mushroom:Object.freeze({name:'林菇'}), shell:Object.freeze({name:'贝壳'}),
  seaGlass:Object.freeze({name:'海玻璃'}), pineCone:Object.freeze({name:'松果'}),
  fern:Object.freeze({name:'蕨叶'}), chestnut:Object.freeze({name:'栗子'}),
  crystal:Object.freeze({name:'山晶石'}), herb:Object.freeze({name:'山野香草'}),
  reed:Object.freeze({name:'芦苇'}), lotusSeed:Object.freeze({name:'莲子'}),
  coralFragment:Object.freeze({name:'珊瑚碎片'}), pearlShell:Object.freeze({name:'珍珠贝壳'})
});

// IDs are stable save keys, not positions or claims that maps/art already exist.
export const EXPLORATION_NODES = Object.freeze({
  meadow_wood:Object.freeze({area:'meadow', item:'driftwood', quantity:2, respawnDays:1}),
  meadow_stones:Object.freeze({area:'meadow', item:'pebble', quantity:2, respawnDays:1}),
  meadow_fiber:Object.freeze({area:'meadow', item:'wildFiber', quantity:2, respawnDays:1}),
  meadow_berries:Object.freeze({area:'meadow', item:'wildBerry', quantity:2, respawnDays:2}),
  grove_wood:Object.freeze({area:'grove', item:'driftwood', quantity:3, respawnDays:2}),
  grove_fiber:Object.freeze({area:'grove', item:'wildFiber', quantity:3, respawnDays:2}),
  grove_mushroom:Object.freeze({area:'grove', item:'mushroom', quantity:2, respawnDays:2}),
  coast_shell:Object.freeze({area:'coast', item:'shell', quantity:2, respawnDays:2}),
  coast_glass:Object.freeze({area:'coast', item:'seaGlass', quantity:1, respawnDays:3}),
  coast_stones:Object.freeze({area:'coast', item:'pebble', quantity:3, respawnDays:2}),
  grove_pinecone:Object.freeze({area:'grove', item:'pineCone', quantity:2, respawnDays:2}),
  woodland_fern:Object.freeze({area:'woodland', item:'fern', quantity:2, respawnDays:2}),
  woodland_chestnut:Object.freeze({area:'woodland', item:'chestnut', quantity:2, respawnDays:3}),
  woodland_mushroom:Object.freeze({area:'woodland', item:'mushroom', quantity:3, respawnDays:2}),
  highland_crystal:Object.freeze({area:'highland', item:'crystal', quantity:1, respawnDays:3}),
  highland_herb:Object.freeze({area:'highland', item:'herb', quantity:2, respawnDays:2}),
  highland_stones:Object.freeze({area:'highland', item:'pebble', quantity:4, respawnDays:2}),
  wetland_reed:Object.freeze({area:'wetland', item:'reed', quantity:3, respawnDays:2}),
  wetland_lotus:Object.freeze({area:'wetland', item:'lotusSeed', quantity:2, respawnDays:3}),
  wetland_fiber:Object.freeze({area:'wetland', item:'wildFiber', quantity:3, respawnDays:2}),
  cove_coral:Object.freeze({area:'cove', item:'coralFragment', quantity:2, respawnDays:3}),
  cove_pearl:Object.freeze({area:'cove', item:'pearlShell', quantity:1, respawnDays:4}),
  cove_glass:Object.freeze({area:'cove', item:'seaGlass', quantity:2, respawnDays:3})
});

const areaIds=Object.keys(EXPLORATION_AREAS), nodeIds=Object.keys(EXPLORATION_NODES);
// These keys existed in the first schema-1 saves; subsequent content additions
// are optional on read and materialised on the next successful command.
const originalAreaIds=['meadow','grove','coast'];
const originalNodeIds=['meadow_wood','meadow_stones','meadow_fiber','meadow_berries','grove_wood','grove_fiber','grove_mushroom','coast_shell','coast_glass','coast_stones'];
const integer=n=>Number.isSafeInteger(n) && n>=0;
const record=v=>v!==null && typeof v==='object' && !Array.isArray(v);
const exact=(v,keys)=>record(v) && Object.keys(v).sort().join(',')===[...keys].sort().join(',');
const fail=(code,message)=>{const error=new Error(message);error.code=code;throw error;};
const copy=v=>JSON.parse(JSON.stringify(v));

/** Fresh state is only a snapshot. The integrating save layer owns persistence. */
export function createExploration() {
  return {schemaVersion:1, revision:0, day:0, area:'meadow',
    unlocked:Object.fromEntries(areaIds.map(id=>[id,id==='meadow'])),
    readyDays:Object.fromEntries(nodeIds.map(id=>[id,0]))};
}

/** Reject unknown fields and future schemas instead of silently dropping them. */
export function validateExploration(state) {
  if (state?.schemaVersion!==1) fail('UNSUPPORTED_SCHEMA','探索存档版本不支持。');
  if (!exact(state,['schemaVersion','revision','day','area','unlocked','readyDays']) ||
      !integer(state.revision) || !integer(state.day) ||
      !record(state.unlocked) || !originalAreaIds.every(id=>Object.hasOwn(state.unlocked,id)) ||
      !Object.entries(state.unlocked).every(([id,value])=>areaIds.includes(id) && typeof value==='boolean') ||
      !state.unlocked.meadow || areaIds.some(id=>state.unlocked[id] && EXPLORATION_AREAS[id].requires && !state.unlocked[EXPLORATION_AREAS[id].requires]) ||
      !Object.hasOwn(EXPLORATION_AREAS,state.area) || !state.unlocked[state.area] ||
      !record(state.readyDays) || !originalNodeIds.every(id=>Object.hasOwn(state.readyDays,id)) ||
      !Object.entries(state.readyDays).every(([id,value])=>nodeIds.includes(id) && integer(value)))
    fail('INVALID_EXPLORATION','探索存档格式无效。');
  return state;
}

/**
 * inventory is a caller-owned map of item IDs to non-negative safe integers.
 * Commands: travel {area}; unlock {area}; gather {node}; advanceDay {day}.
 * On success returns {state, inventory, result}, with fresh copies; on failure
 * throws a coded error without mutating either input. Unlocking consumes items.
 * Absent exploration item keys count as zero. A day can advance by more than
 * one to support a legitimate catch-up from the authoritative game calendar.
 */
export function applyExplorationCommand(state, inventory, command) {
  validateExploration(state);
  if (!record(inventory) || !Object.values(inventory).every(integer)) fail('INVALID_INVENTORY','背包数据无效。');
  if (!record(command) || typeof command.type!=='string') fail('INVALID_COMMAND','探索操作无效。');
  if (state.revision===Number.MAX_SAFE_INTEGER) fail('REVISION_LIMIT','探索存档已达到版本上限。');
  const next=copy(state), items={...inventory};
  for (const id of areaIds) if (!Object.hasOwn(next.unlocked,id)) next.unlocked[id]=false;
  for (const id of nodeIds) if (!Object.hasOwn(next.readyDays,id)) next.readyDays[id]=0;
  let result;
  switch (command.type) {
    case 'travel': {
      if (!exact(command,['type','area']) || !Object.hasOwn(EXPLORATION_AREAS,command.area)) fail('INVALID_COMMAND','目的地无效。');
      if (!next.unlocked[command.area]) fail('AREA_LOCKED','这条路还没有修好。');
      next.area=command.area; result={type:'travel',area:command.area}; break;
    }
    case 'unlock': {
      if (!exact(command,['type','area']) || !Object.hasOwn(EXPLORATION_AREAS,command.area)) fail('INVALID_COMMAND','区域无效。');
      const area=EXPLORATION_AREAS[command.area];
      if (next.unlocked[command.area]) fail('ALREADY_UNLOCKED','这条路已经修好。');
      if (next.area!==area.requires) fail('WRONG_AREA','请先前往相邻区域。');
      for (const [id,amount] of Object.entries(area.cost)) if ((items[id]??0)<amount) fail('INSUFFICIENT_ITEMS','修路材料不足。');
      for (const [id,amount] of Object.entries(area.cost)) items[id]-=amount;
      next.unlocked[command.area]=true; result={type:'unlock',area:command.area,cost:{...area.cost}}; break;
    }
    case 'gather': {
      if (!exact(command,['type','node']) || !Object.hasOwn(EXPLORATION_NODES,command.node)) fail('INVALID_COMMAND','采集目标无效。');
      const node=EXPLORATION_NODES[command.node];
      if (node.area!==next.area) fail('WRONG_AREA','采集目标不在当前区域。');
      if (next.day<next.readyDays[command.node]) fail('NOT_READY','这里的资源还在恢复。');
      const count=items[node.item]??0;
      if (!Number.isSafeInteger(count+node.quantity)) fail('INVENTORY_LIMIT','背包中的物品数量已达上限。');
      if (!Number.isSafeInteger(next.day+node.respawnDays)) fail('DAY_LIMIT','游戏日期已达上限。');
      items[node.item]=count+node.quantity; next.readyDays[command.node]=next.day+node.respawnDays;
      result={type:'gather',node:command.node,item:node.item,quantity:node.quantity,readyDay:next.readyDays[command.node]}; break;
    }
    case 'advanceDay': {
      if (!exact(command,['type','day']) || !integer(command.day) || command.day<=next.day) fail('INVALID_DAY','游戏日期必须向前推进。');
      next.day=command.day; result={type:'advanceDay',day:next.day}; break;
    }
    default: fail('INVALID_COMMAND','未知探索操作。');
  }
  next.revision++; validateExploration(next);
  return {state:next,inventory:items,result};
}
