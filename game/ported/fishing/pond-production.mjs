import {FISH} from '../../fishing-store.mjs';
import {totalDays} from '../world-date.mjs';

export class PondProductionError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'PondProductionError';
    this.code = code;
  }
}

function fail(code, message) {
  throw new PondProductionError(code, message);
}

const isCount = value => Number.isSafeInteger(value) && value >= 0;
const isId = value => typeof value === 'string' && value.trim().length > 0;
const isRecord = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const isFish = value => isId(value) && Object.hasOwn(FISH, value);

export function createPondProduction({pondId} = {}) {
  if (!isId(pondId)) fail('INVALID_POND', '需要有效的鱼塘编号。');
  return {schemaVersion:1, pondId, revision:0, lastDay:null, pending:null};
}

function requireItem(catalog, itemId) {
  if (!isRecord(catalog) || !isId(itemId) || !Object.hasOwn(catalog, itemId))
    fail('UNKNOWN_ITEM', '鱼塘产物不在当前物品目录中。');
}

function checkContext({state, pond}, {calendar, expectedRevision, expectedPondRevision}) {
  if (!isId(pond?.id) || !isCount(pond.revision) || !isCount(pond.adults) ||
      (pond.species === null ? pond.adults !== 0 : !isFish(pond.species)))
    fail('INVALID_POND', '鱼塘状态无效。');
  if (state?.schemaVersion !== 1 || !isId(state.pondId) || !isCount(state.revision) ||
      (state.revision === 0 ? state.lastDay !== null || state.pending !== null : !isCount(state.lastDay)))
    fail('INVALID_PRODUCTION', '产物待领记录无效。');
  if (state.pondId !== pond.id) fail('POND_SCOPE_MISMATCH', '产物记录属于另一座鱼塘。');
  if (state.pending !== null &&
      (!isId(state.pending?.itemId) || !isCount(state.pending.quantity) || state.pending.quantity === 0 ||
       !isCount(state.pending.producedDay) || state.pending.producedDay > state.lastDay))
    fail('INVALID_PRODUCTION', '产物待领记录无效。');
  if (expectedPondRevision !== pond.revision || expectedRevision !== state.revision)
    fail('REVISION_CONFLICT', '鱼塘或产物记录已更新，请重新查看。');

  let day;
  try {
    day = totalDays(calendar);
  } catch {
    fail('INVALID_DAY', '鱼塘日期无效。');
  }
  if (state.lastDay !== null && day < state.lastDay) fail('INVALID_DAY', '鱼塘的游戏日期不能倒退。');
  return day;
}

function countItem(inventory, itemId) {
  const owned = Object.hasOwn(inventory, itemId) ? inventory[itemId] : 0;
  if (!isCount(owned)) fail('INVALID_INVENTORY', '鱼塘产物的库存数量无效。');
  return owned;
}

/** Project actual saved produce for the facility panel without processing a day or collecting. */
export function pondProductionView({state, pond, catalog, inventory, inventoryRevision, canAdd} = {}, {calendar} = {}) {
  checkContext({state, pond}, {calendar, expectedRevision: state?.revision, expectedPondRevision: pond?.revision});
  if (!isRecord(inventory) || !isCount(inventoryRevision)) fail('INVALID_INVENTORY', '物品库存或校验修订无效。');
  const {pending} = state;
  const view = {pondId:state.pondId, revision:state.revision, inventoryRevision, pending:null, canCollect:false};
  if (!pending) return view;

  const {itemId, quantity} = pending;
  const entry = isRecord(catalog) && Object.hasOwn(catalog, itemId) ? catalog[itemId] : null;
  const itemName = isId(entry?.name) ? entry.name : itemId;
  const owned = countItem(inventory, itemId);
  return {...view, pending:{itemId,itemName,quantity}, canCollect: Boolean(entry && typeof canAdd === 'function'
    && isCount(owned + quantity) && state.revision < Number.MAX_SAFE_INTEGER && inventoryRevision < Number.MAX_SAFE_INTEGER
    && canAdd(itemId, quantity, Object.freeze({...inventory})) === true)};
}

function ruleFor(pond, rules, catalog) {
  if (!Array.isArray(rules)) fail('INVALID_RULES', '鱼塘产物配置无效。');
  const thresholds = new Set();
  let chosen;
  for (const rule of rules) {
    if (!isFish(rule?.species) || !isCount(rule.minAdults) || rule.minAdults === 0 ||
        !Number.isFinite(rule.chance) || rule.chance < 0 || rule.chance > 1 ||
        !isCount(rule.minQuantity) || rule.minQuantity === 0 ||
        !isCount(rule.maxQuantity) || rule.maxQuantity < rule.minQuantity)
      fail('INVALID_RULES', '鱼塘产物的鱼种、成鱼门槛、概率或数量无效。');
    requireItem(catalog, rule.itemId);
    const threshold = rule.species + ':' + rule.minAdults;
    if (thresholds.has(threshold)) fail('INVALID_RULES', '同一鱼种不能重复配置相同的成鱼门槛。');
    thresholds.add(threshold);
    if (rule.species === pond.species && rule.minAdults <= pond.adults &&
        (!chosen || rule.minAdults > chosen.minAdults)) chosen = rule;
  }
  return chosen;
}

/** Process only the supplied game day, including a no-production outcome.
 * The host supplies a stable roll for (pondId, day ordinal), including after a failed save.
 * Rules select the highest reachable adult threshold for this species.
 */
export function advancePondProduction({state, pond, catalog, rules = [], rollForDay} = {}, options = {}) {
  const day = checkContext({state, pond}, options);
  if (day === state.lastDay) return state;
  if (state.revision === Number.MAX_SAFE_INTEGER) fail('REVISION_LIMIT', '鱼塘产物记录已达到版本上限。');

  let pending = state.pending;
  const rule = pending === null ? ruleFor(pond, rules, catalog) : undefined;
  if (rule && rule.chance > 0) {
    if (typeof rollForDay !== 'function') fail('INVALID_ROLL', '缺少此鱼塘当天的稳定随机值。');
    const roll = rollForDay(pond.id, day);
    if (!Number.isFinite(roll) || roll < 0 || roll >= 1) fail('INVALID_ROLL', '鱼塘产物的随机值无效。');
    if (roll < rule.chance) {
      const extra = rule.maxQuantity - rule.minQuantity;
      const quantity = rule.minQuantity + Math.min(extra, Math.floor((roll / rule.chance) * (extra + 1)));
      pending = {itemId:rule.itemId, quantity, producedDay:day};
    }
  }
  return {...state, revision:state.revision + 1, lastDay:day, pending};
}

/** A successful explicit collection is one proposal for the host to commit atomically.
 * canAdd(itemId, quantity, inventory) is the host's synchronous capacity check.
 */
export function applyPondProductionCommand(
  {state, pond, catalog, inventory, inventoryRevision, canAdd} = {}, command, options = {}
) {
  if (!isRecord(command) || Object.keys(command).length !== 1 || !Object.hasOwn(command, 'type') ||
      (command.type !== 'collect' && command.type !== 'cancel'))
    fail('INVALID_COMMAND', '请选择领取产物或取消。');
  if (command.type === 'cancel') return null;
  const day = checkContext({state, pond}, options);
  if (!isRecord(inventory) || !isCount(inventoryRevision) || typeof canAdd !== 'function')
    fail('INVALID_INVENTORY', '物品库存或容量检查无效。');
  if (options.expectedInventoryRevision !== inventoryRevision)
    fail('INVENTORY_REVISION_CONFLICT', '库存已更新，请重新查看。');
  if (state.revision === Number.MAX_SAFE_INTEGER || inventoryRevision === Number.MAX_SAFE_INTEGER)
    fail('REVISION_LIMIT', '产物或库存记录已达到版本上限。');
  if (state.pending === null) fail('NO_PRODUCE', '鱼塘没有可领取的产物。');
  const {itemId, quantity} = state.pending;
  requireItem(catalog, itemId);
  const owned = countItem(inventory, itemId);
  if (!isCount(owned + quantity) || canAdd(itemId, quantity, inventory) !== true)
    fail('INVENTORY_LIMIT', '库存没有足够空间，产物仍留在鱼塘。');

  // Collecting a retained product before today's update still occupies today's slot.
  return {
    state:{...state, revision:state.revision + 1, lastDay:day, pending:null},
    inventory:{...inventory, [itemId]:owned + quantity},
  };
}
