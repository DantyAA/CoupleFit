/**
 * Farm tool progression and footprint rules, independent of rendering and storage.
 * Costs and ranges are CoupleFit design values, not data copied from another game.
 * Callers must authorize, persist and serialize commands; this module never writes
 * to the farm save, shared state, health records, or the map.
 */
const freeze = Object.freeze;
const level = (name, coins, materials, reach) => freeze({name, coins, materials:freeze(materials), reach});
export const TOOL_LEVELS = freeze([
  level('基础', 0, {}, 1),
  level('精工', 180, {driftwood:8, pebble:6}, 2),
  level('匠造', 480, {driftwood:15, pebble:14, wildFiber:6}, 3),
  level('大师', 1000, {driftwood:25, pebble:24, wildFiber:12}, 4),
]);
export const TOOL_TYPES = freeze(['hoe', 'wateringCan', 'axe', 'pickaxe']);
const DIRECTIONS = freeze({north:freeze({x:0,y:-1}), south:freeze({x:0,y:1}), east:freeze({x:1,y:0}), west:freeze({x:-1,y:0})});
const whole = value => Number.isSafeInteger(value) && value >= 0;
const record = value => value !== null && typeof value === 'object' && !Array.isArray(value);
function fail(code, message) { const error = new Error(message); error.code = code; throw error; }
function validTool(tool) { return typeof tool === 'string' && TOOL_TYPES.includes(tool); }
function validLevel(value) { return whole(value) && value < TOOL_LEVELS.length; }

/** Fresh state for new profiles; integration must explicitly opt in. */
export function createTools() {
  return Object.fromEntries(TOOL_TYPES.map(tool => [tool, 0]));
}

/** Reject unknown fields rather than silently discarding future save data. */
export function validateTools(tools) {
  if (!record(tools) || Object.keys(tools).length !== TOOL_TYPES.length
      || !TOOL_TYPES.every(tool => Object.hasOwn(tools, tool) && validLevel(tools[tool])))
    fail('INVALID_STATE', '工具等级无效。');
  return tools;
}

/**
 * Validate the entire requested command before returning a new state. Inventory
 * keys absent from materials count as zero. No object passed in is changed.
 * Upgrades are sequential, and each cost is charged once per successful call;
 * transactionality and duplicate-command protection are a caller responsibility.
 */
export function upgradeTool(state, tool) {
  if (!record(state) || !record(state.tools) || !record(state.materials) || !whole(state.coins))
    fail('INVALID_STATE', '工具状态无效。');
  if (!validTool(tool)) fail('INVALID_TOOL', '工具不存在。');
  validateTools(state.tools);
  for (const [key, amount] of Object.entries(state.materials)) {
    if (!key || !whole(amount)) fail('INVALID_STATE', '材料数量无效。');
  }
  const next = state.tools[tool] + 1;
  if (!validLevel(next)) fail('MAX_LEVEL', '工具已达到最高等级。');
  const price = TOOL_LEVELS[next];
  if (state.coins < price.coins) fail('INSUFFICIENT_COINS', '经营币不足。');
  for (const [item, amount] of Object.entries(price.materials)) {
    if (!Object.hasOwn(state.materials, item) || state.materials[item] < amount)
      fail('INSUFFICIENT_MATERIALS', '升级材料不足。');
  }
  const materials = {...state.materials};
  for (const [item, amount] of Object.entries(price.materials)) materials[item] -= amount;
  return {...state, coins:state.coins - price.coins, materials, tools:{...state.tools, [tool]:next}};
}

/**
 * Tile coordinates start one cell in front of origin, and follow facing.
 * Hoe and watering can affect a line up to their reach. Axe and pickaxe always
 * target one cell; their level is available for future obstacle strength rules.
 * Returned cells are candidates only: map bounds, reachability, path/water,
 * occupancy and per-tile eligibility must be checked by the game before use.
 */
export function toolFootprint({tool, level:toolLevel, origin, facing} = {}) {
  if (!validTool(tool)) fail('INVALID_TOOL', '工具不存在。');
  if (!validLevel(toolLevel)) fail('INVALID_LEVEL', '工具等级无效。');
  if (!record(origin) || !Number.isSafeInteger(origin.x) || !Number.isSafeInteger(origin.y)
      || typeof facing !== 'string' || !Object.hasOwn(DIRECTIONS, facing))
    fail('INVALID_TARGET', '工具位置或朝向无效。');
  const direction = DIRECTIONS[facing];
  const reach = tool === 'hoe' || tool === 'wateringCan' ? TOOL_LEVELS[toolLevel].reach : 1;
  const cells = [];
  for (let distance = 1; distance <= reach; distance++) {
    const x = origin.x + direction.x * distance, y = origin.y + direction.y * distance;
    if (!Number.isSafeInteger(x) || !Number.isSafeInteger(y)) fail('INVALID_TARGET', '工具位置超出范围。');
    cells.push({x, y});
  }
  return cells;
}
