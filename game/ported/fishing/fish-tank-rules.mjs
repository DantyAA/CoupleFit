import {FISH} from '../../fishing-store.mjs';

export const TANK_CAPACITY = 3;
const FISH_IDS = Object.keys(FISH);
const TANK_FIELDS = ['schemaVersion', 'homeId', 'furnitureId', 'revision', 'slots'];
const SLOT_NUMBERS = Array.from({length: TANK_CAPACITY}, (_, slot) => slot);

export class FishTankError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'FishTankError';
    this.code = code;
  }
}

function fail(code, message) {
  throw new FishTankError(code, message);
}

const isCount = value => Number.isSafeInteger(value) && value >= 0;
const isId = value => typeof value === 'string' && value.trim().length > 0;
const isFish = value => typeof value === 'string' && Object.hasOwn(FISH, value);

function hasFields(record, fields) {
  return record !== null && typeof record === 'object' && !Array.isArray(record)
    && Object.keys(record).length === fields.length && fields.every(field => Object.hasOwn(record, field));
}

function validateTank(tank) {
  if (!hasFields(tank, TANK_FIELDS) || tank.schemaVersion !== 1
      || !isId(tank.homeId) || !isId(tank.furnitureId) || !isCount(tank.revision)
      || !Array.isArray(tank.slots) || tank.slots.length !== TANK_CAPACITY
      || !SLOT_NUMBERS.every(slot => Object.hasOwn(tank.slots, slot)
        && (tank.slots[slot] === null || (tank.revision > 0 && isFish(tank.slots[slot]))))) {
    fail('INVALID_TANK', '展示缸记录无效。');
  }
}

export function createFishTank({homeId, furnitureId} = {}) {
  if (!isId(homeId) || !isId(furnitureId)) fail('INVALID_TANK', '需要有效的住所与展示缸编号。');
  return {
    schemaVersion: 1,
    homeId,
    furnitureId,
    revision: 0,
    slots: SLOT_NUMBERS.map(() => null),
  };
}

export function fishTankView(tank) {
  validateTank(tank);
  const {homeId, furnitureId, revision, slots} = tank;
  const occupiedSlots = slots.filter(fish => fish !== null).length;
  return {
    homeId,
    furnitureId,
    revision,
    slots: [...slots],
    capacity: TANK_CAPACITY,
    occupiedSlots,
    availableSlots: TANK_CAPACITY - occupiedSlots,
  };
}

/** Calculates a transfer; the host authorizes both sides and persists them together. */
export function applyFishTankCommand(
  {tank, inventory, inventoryRevision} = {},
  command,
  {homeId, furnitureId, expectedRevision, expectedInventoryRevision} = {},
) {
  validateTank(tank);
  if (homeId !== tank.homeId || furnitureId !== tank.furnitureId) {
    fail('TANK_SCOPE_MISMATCH', '当前住所或展示缸已变化，请重新打开。');
  }
  if (expectedRevision !== tank.revision) fail('REVISION_CONFLICT', '展示缸已更新，请重新打开。');
  if (!isCount(inventoryRevision) || !hasFields(inventory, FISH_IDS)
      || !FISH_IDS.every(fish => isCount(inventory[fish]))) {
    fail('INVALID_INVENTORY', '鱼篓记录无效。');
  }
  if (expectedInventoryRevision !== inventoryRevision) {
    fail('INVENTORY_REVISION_CONFLICT', '鱼篓已更新，请重新打开。');
  }
  if (tank.revision === Number.MAX_SAFE_INTEGER || inventoryRevision === Number.MAX_SAFE_INTEGER) {
    fail('REVISION_LIMIT', '展示缸或鱼篓的存档版本已达上限。');
  }

  const place = hasFields(command, ['type', 'slot', 'fish']) && command.type === 'place' && isFish(command.fish);
  const take = hasFields(command, ['type', 'slot']) && command.type === 'take';
  if ((!place && !take) || !SLOT_NUMBERS.includes(command.slot)) fail('INVALID_COMMAND', '未知展示缸操作。');

  const {slot} = command;
  const occupyingFish = tank.slots[slot];
  const species = place ? command.fish : occupyingFish;
  if (place && occupyingFish !== null) fail('SLOT_OCCUPIED', '这个位置已经有鱼。');
  if (place && inventory[species] < 1) fail('NO_FISH', '鱼篓中没有这条鱼。');
  if (take && occupyingFish === null) fail('EMPTY_SLOT', '这个位置没有鱼。');
  if (take && inventory[species] === Number.MAX_SAFE_INTEGER) fail('INVENTORY_LIMIT', '鱼篓已达到上限。');

  const slots = [...tank.slots];
  slots[slot] = place ? species : null;
  return {
    tank: {...tank, slots, revision: tank.revision + 1},
    inventory: {...inventory, [species]: inventory[species] + (place ? -1 : 1)},
  };
}
