import {FISH} from '../../fishing-store.mjs';
import {expandFishPondCapacity, POND_CAPACITY} from './pond-rules.mjs';

const HABITAT_FIELDS = ['schemaVersion', 'pondId', 'revision', 'stage', 'capacity'];
const UPGRADE_FIELDS = ['capacity', 'minAdults', 'itemId', 'quantity'];
const REQUEST_FIELDS = ['pondId', 'stage', ...UPGRADE_FIELDS];

export class PondHabitatError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'PondHabitatError';
    this.code = code;
  }
}

function fail(code, message) {
  throw new PondHabitatError(code, message);
}

const isCount = value => Number.isSafeInteger(value) && value >= 0;
const isId = value => typeof value === 'string' && value.trim().length > 0;
const isRecord = value => value !== null && typeof value === 'object' && !Array.isArray(value);

function hasFields(record, fields) {
  return isRecord(record) && Object.keys(record).length === fields.length
    && fields.every(field => Object.hasOwn(record, field));
}

export function createPondHabitat({pondId} = {}) {
  if (!isId(pondId)) fail('INVALID_HABITAT', '需要有效的鱼塘编号。');
  return {schemaVersion: 1, pondId, revision: 0, stage: 0, capacity: POND_CAPACITY};
}

function habitatFor(pond, habitat) {
  if (!isId(pond?.id) || !isCount(pond.revision) || !isCount(pond.adults)
      || (pond.species === null ? pond.adults !== 0 : typeof pond.species !== 'string' || !Object.hasOwn(FISH, pond.species))) {
    fail('INVALID_POND', '鱼塘记录无效。');
  }
  const current = habitat ?? createPondHabitat({pondId: pond.id});
  if (!hasFields(current, HABITAT_FIELDS) || current.schemaVersion !== 1
      || !isCount(current.revision) || !isCount(current.stage) || current.stage > current.revision
      || !isCount(current.capacity)
      || (current.stage === 0 ? current.capacity !== POND_CAPACITY : current.capacity <= POND_CAPACITY)
      || pond.adults > current.capacity) {
    fail('INVALID_HABITAT', '鱼塘扩容记录无效。');
  }
  if (current.pondId !== pond.id) fail('HABITAT_SCOPE_MISMATCH', '扩容记录属于另一座鱼塘。');
  return current;
}

function requestFor(habitat, config) {
  if (config == null) return null;
  if (!hasFields(config, ['upgrades']) || !Array.isArray(config.upgrades)) {
    fail('INVALID_CONFIG', '鱼塘扩容配置无效。');
  }
  let capacity = POND_CAPACITY;
  for (const upgrade of config.upgrades) {
    if (!hasFields(upgrade, UPGRADE_FIELDS)
        || !isCount(upgrade.capacity) || upgrade.capacity <= capacity
        || !isCount(upgrade.minAdults) || upgrade.minAdults === 0 || upgrade.minAdults > capacity
        || !isId(upgrade.itemId) || !isCount(upgrade.quantity) || upgrade.quantity === 0) {
      fail('INVALID_CONFIG', '鱼塘扩容阶段无效。');
    }
    capacity = upgrade.capacity;
  }
  const next = config.upgrades[habitat.stage];
  if (!next) return null;
  if (next.capacity <= habitat.capacity || next.minAdults > habitat.capacity) {
    fail('INVALID_CONFIG', '下一阶段扩容条件与现有鱼塘容量不一致。');
  }
  return {pondId: habitat.pondId, stage: habitat.stage + 1, ...next};
}

function ownedFor(request, catalog, inventory) {
  if (!isRecord(catalog) || !Object.hasOwn(catalog, request.itemId)) {
    fail('UNKNOWN_ITEM', '扩容所需物品不在现有目录中。');
  }
  if (!isRecord(inventory)) fail('INVALID_INVENTORY', '物品库存无效。');
  const owned = Object.hasOwn(inventory, request.itemId) ? inventory[request.itemId] : 0;
  if (!isCount(owned)) fail('INVALID_INVENTORY', '扩容所需物品的库存无效。');
  return owned;
}

export function pondHabitatView({pond, habitat, config, catalog, inventory} = {}) {
  const current = habitatFor(pond, habitat);
  const request = requestFor(current, config);
  let nextRequest = null;
  if (request) {
    const owned = ownedFor(request, catalog, inventory);
    nextRequest = {
      request,
      adults: pond.adults,
      owned,
      canConfirm: pond.adults >= request.minAdults && owned >= request.quantity,
    };
  }
  return {
    pondId: current.pondId,
    pondRevision: pond.revision,
    revision: current.revision,
    stage: current.stage,
    capacity: current.capacity,
    nextRequest,
  };
}

/** The host owns permission checks and commits the pond, habitat and item count together. */
export function applyPondHabitatUpgrade(
  {pond, habitat, config, catalog, inventory, inventoryRevision} = {},
  command,
  {calendar, expectedPondRevision, expectedRevision, expectedInventoryRevision} = {},
) {
  if (!hasFields(command, ['type', 'request']) || command.type !== 'confirmUpgrade'
      || !hasFields(command.request, REQUEST_FIELDS)) {
    fail('INVALID_COMMAND', '请明确确认当前鱼塘的扩容请求。');
  }
  const current = habitatFor(pond, habitat);
  if (expectedPondRevision !== pond.revision) fail('POND_REVISION_CONFLICT', '鱼塘已更新，请重新查看扩容条件。');
  if (expectedRevision !== current.revision) fail('REVISION_CONFLICT', '扩容记录已更新，请重新查看。');
  if (!isCount(inventoryRevision)) fail('INVALID_INVENTORY', '物品库存修订无效。');
  if (expectedInventoryRevision !== inventoryRevision) fail('INVENTORY_REVISION_CONFLICT', '库存已更新，请重新查看。');
  if (current.revision === Number.MAX_SAFE_INTEGER || inventoryRevision === Number.MAX_SAFE_INTEGER) {
    fail('REVISION_LIMIT', '鱼塘扩容或物品库存已达版本上限。');
  }

  const request = requestFor(current, config);
  if (!request) fail('NO_UPGRADE', '当前鱼塘没有可确认的扩容阶段。');
  if (!REQUEST_FIELDS.every(field => command.request[field] === request[field])) {
    fail('REQUEST_CHANGED', '扩容条件已变化，请重新确认。');
  }
  if (pond.adults < request.minAdults) fail('POPULATION_REQUIRED', '当前成鱼数量未达到扩容条件。');
  const owned = ownedFor(request, catalog, inventory);
  if (owned < request.quantity) fail('INSUFFICIENT_ITEMS', '扩容所需物品数量不足。');

  return {
    pond: expandFishPondCapacity(pond, {calendar, capacity: current.capacity, nextCapacity: request.capacity}),
    habitat: {...current, revision: current.revision + 1, stage: request.stage, capacity: request.capacity},
    inventory: {...inventory, [request.itemId]: owned - request.quantity},
  };
}
