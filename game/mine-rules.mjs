/**
 * 原创矿洞规则原型：纯函数，不读取玩家健康信息、实时时间或随机数。
 * 调用方必须将 state 与 inventory 作为一个整体原子保存，并以 revision 做
 * compare-and-swap；单靠本模块不能解决跨标签页或多人并发。
 * 玩家行动消耗的是游戏角色体力，退出和体力耗尽均保留已采集物品。
 */
export const MINE_MAX_FLOOR = 30;
export const MINE_MAX_ENERGY = 24;
export const MINE_ITEMS = Object.freeze({
  mineStone: Object.freeze({name:'矿石碎岩'}),
  copperOre: Object.freeze({name:'赤铜矿'}),
  ironOre: Object.freeze({name:'青铁矿'}),
  moonCrystal: Object.freeze({name:'月辉晶'}),
  trailSnack: Object.freeze({name:'旅行点心'})
});
const nodeTypes = Object.freeze({
  stone: Object.freeze({name:'岩石', hits:2, item:'mineStone', amount:2}),
  copper: Object.freeze({name:'赤铜矿脉', hits:3, item:'copperOre', amount:2}),
  iron: Object.freeze({name:'青铁矿脉', hits:3, item:'ironOre', amount:2}),
  crystal: Object.freeze({name:'晶石', hits:4, item:'moonCrystal', amount:1})
});
export const MINE_NODE_TYPES = nodeTypes;
const isInt = n => Number.isSafeInteger(n) && n >= 0;
const record = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const exact = (v, keys) => record(v) && Object.keys(v).sort().join(',') === [...keys].sort().join(',');
const fail = (code, message) => { const error = new Error(message); error.code = code; throw error; };
const clone = v => JSON.parse(JSON.stringify(v));

/** 固定但逐层变化的矿脉；ID 仅在当前探险、当前楼层内有效。 */
export function mineFloorNodes(floor) {
  if (!isInt(floor) || floor < 1 || floor > MINE_MAX_FLOOR) fail('INVALID_FLOOR', '矿层无效。');
  const kinds = ['stone', floor >= 5 ? 'iron' : 'copper', floor >= 12 && floor % 3 === 0 ? 'crystal' : floor >= 8 ? 'iron' : 'copper'];
  return kinds.map((kind, index) => ({id:`node-${index+1}`, kind, hitsRemaining:nodeTypes[kind].hits}));
}

export function createMine() {
  return {schemaVersion:1, revision:0, active:false, floor:0, checkpoint:1, energy:MINE_MAX_ENERGY, nodes:[]};
}

export function validateMine(state) {
  if (state?.schemaVersion !== 1) fail('UNSUPPORTED_SCHEMA', '矿洞存档版本不支持。');
  if (!exact(state, ['schemaVersion','revision','active','floor','checkpoint','energy','nodes']) ||
      !isInt(state.revision) || typeof state.active !== 'boolean' || !isInt(state.floor) ||
      !isInt(state.checkpoint) || state.checkpoint < 1 || state.checkpoint > MINE_MAX_FLOOR ||
      (state.checkpoint !== 1 && state.checkpoint % 5 !== 0) || !isInt(state.energy) || state.energy > MINE_MAX_ENERGY ||
      !Array.isArray(state.nodes)) fail('INVALID_MINE', '矿洞存档格式无效。');
  if (!state.active) {
    if (state.floor !== 0 || state.nodes.length !== 0) fail('INVALID_MINE', '矿洞出口状态无效。');
    return state;
  }
  if (state.floor < 1 || state.floor > MINE_MAX_FLOOR || state.energy < 1) fail('INVALID_MINE', '当前矿层状态无效。');
  const expected = mineFloorNodes(state.floor);
  if (state.nodes.length !== expected.length || state.nodes.some((node, i) =>
    !exact(node, ['id','kind','hitsRemaining']) || node.id !== expected[i].id || node.kind !== expected[i].kind ||
    !isInt(node.hitsRemaining) || node.hitsRemaining > nodeTypes[node.kind].hits))
    fail('INVALID_MINE', '矿脉状态无效。');
  return state;
}

/**
 * Commands all require expectedRevision, taken from the displayed snapshot.
 * enter {floor}, strike {node}, descend, eat, leave.
 * Every successful strike immediately puts its yield in inventory; already
 * depleted nodes cannot yield again. Failed commands leave inputs unchanged.
 * The save layer must persist both returned values together and reject stale
 * writes. It must also check the character's physical location/proximity.
 */
export function applyMineCommand(state, inventory, command) {
  validateMine(state);
  if (!record(inventory) || !Object.values(inventory).every(isInt)) fail('INVALID_INVENTORY', '背包数据无效。');
  if (!record(command) || typeof command.type !== 'string' || !isInt(command.expectedRevision)) fail('INVALID_COMMAND', '矿洞操作无效。');
  if (command.expectedRevision !== state.revision) fail('STALE_REVISION', '矿洞状态已改变，请刷新后重试。');
  if (state.revision === Number.MAX_SAFE_INTEGER) fail('REVISION_LIMIT', '矿洞存档已达到版本上限。');
  const next = clone(state), items = {...inventory};
  const needActive = () => { if (!next.active) fail('NOT_IN_MINE', '请先进入矿洞。'); };
  const exit = () => { next.active = false; next.floor = 0; next.nodes = []; };
  let result;
  switch (command.type) {
    case 'enter': {
      if (!exact(command,['type','expectedRevision','floor']) || !isInt(command.floor) ||
          (command.floor !== 1 && command.floor !== next.checkpoint)) fail('INVALID_FLOOR', '只能从入口或已解锁的最近营地进入。');
      if (next.active) fail('ALREADY_IN_MINE', '已在矿洞中。');
      next.active = true; next.floor = command.floor; next.energy = MINE_MAX_ENERGY; next.nodes = mineFloorNodes(next.floor);
      result = {type:'enter', floor:next.floor}; break;
    }
    case 'strike': {
      if (!exact(command,['type','expectedRevision','node']) || typeof command.node !== 'string') fail('INVALID_COMMAND','矿脉无效。');
      needActive();
      const node = next.nodes.find(n => n.id === command.node);
      if (!node) fail('INVALID_NODE', '矿脉不存在。');
      if (!node.hitsRemaining) fail('NODE_DEPLETED', '这处矿脉已经采完。');
      const def = nodeTypes[node.kind];
      if (node.hitsRemaining === 1 && !Number.isSafeInteger((items[def.item] ?? 0) + def.amount)) fail('INVENTORY_LIMIT', '背包中的物品数量已达上限。');
      node.hitsRemaining--; next.energy--;
      let reward = null;
      if (node.hitsRemaining === 0) { items[def.item] = (items[def.item] ?? 0) + def.amount; reward = {item:def.item, amount:def.amount}; }
      const exhausted = next.energy === 0;
      if (exhausted) exit();
      result = {type:'strike', node:command.node, reward, exhausted}; break;
    }
    case 'descend': {
      if (!exact(command,['type','expectedRevision'])) fail('INVALID_COMMAND','操作无效。');
      needActive();
      if (next.nodes.some(node => node.hitsRemaining > 0)) fail('FLOOR_NOT_CLEARED', '采完本层矿脉后才能继续前进。');
      if (next.floor >= MINE_MAX_FLOOR) fail('LAST_FLOOR', '已到达当前开放的最深处。');
      next.floor++;
      if (next.floor % 5 === 0) next.checkpoint = Math.max(next.checkpoint,next.floor);
      next.nodes = mineFloorNodes(next.floor);
      result = {type:'descend', floor:next.floor, checkpoint:next.checkpoint}; break;
    }
    case 'eat': {
      if (!exact(command,['type','expectedRevision'])) fail('INVALID_COMMAND','操作无效。');
      needActive();
      if (next.energy === MINE_MAX_ENERGY) fail('ENERGY_FULL','角色体力已满。');
      if ((items.trailSnack ?? 0) < 1) fail('INSUFFICIENT_ITEMS','背包中没有旅行点心。');
      items.trailSnack--; const restored = Math.min(8, MINE_MAX_ENERGY-next.energy); next.energy += restored;
      result = {type:'eat', item:'trailSnack', restored}; break;
    }
    case 'leave': {
      if (!exact(command,['type','expectedRevision'])) fail('INVALID_COMMAND','操作无效。');
      needActive(); const floor = next.floor; exit(); result = {type:'leave', floor}; break;
    }
    default: fail('INVALID_COMMAND','未知矿洞操作。');
  }
  next.revision++; validateMine(next);
  return {state:next, inventory:items, result};
}
