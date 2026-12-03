import {DAYS_PER_SEASON, SEASONS} from '../../calendar.mjs';
import {FISH} from '../../fishing-store.mjs';

export const POND_CAPACITY = 4;
const BREEDING_ADULTS = 2;
const GROWTH_REQUIRED = 6;
const SEASON_GROWTH = Object.freeze({spring: 2, summer: 3, autumn: 2, winter: 1});
const DAYS_PER_YEAR = SEASONS.length * DAYS_PER_SEASON;
const FISH_IDS = Object.keys(FISH);
const POND_FIELDS = [
  'schemaVersion', 'id', 'revision', 'species', 'adults', 'cycleStartedDay', 'pendingFry', 'lastCommandDay',
];

export class FishPondError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'FishPondError';
    this.code = code;
  }
}

function fail(code, message) {
  throw new FishPondError(code, message);
}

const isCount = value => Number.isSafeInteger(value) && value >= 0;
const isId = value => typeof value === 'string' && value.trim().length > 0;
const isFish = value => typeof value === 'string' && Object.hasOwn(FISH, value);
const canBreed = (adults, capacity) => adults >= BREEDING_ADULTS && adults < capacity;

function hasFields(record, fields) {
  return record !== null && typeof record === 'object' && !Array.isArray(record)
    && Object.keys(record).length === fields.length && fields.every(field => Object.hasOwn(record, field));
}

function validatePond(pond, capacity) {
  if (!hasFields(pond, POND_FIELDS) || ![1,2].includes(pond.schemaVersion) || !isId(pond.id)
      || !isCount(pond.revision) || !isCount(pond.adults) || typeof pond.pendingFry !== 'boolean') {
    fail('INVALID_POND', '鱼塘记录无效。');
  }
  const occupied = pond.adults + Number(pond.pendingFry);
  const source = pond.schemaVersion === 2;
  const hasCycle = !source && !pond.pendingFry && canBreed(pond.adults, capacity);
  const invalidCycle = hasCycle
    ? !isCount(pond.cycleStartedDay) || pond.cycleStartedDay > pond.lastCommandDay
    : pond.cycleStartedDay !== null;
  if ((source && pond.pendingFry) || occupied > capacity || (occupied ? !isFish(pond.species) : source ? pond.species !== null && !isFish(pond.species) : pond.species !== null)
      || (pond.revision === 0 ? occupied !== 0 || pond.lastCommandDay !== null : !isCount(pond.lastCommandDay))
      || invalidCycle) {
    fail('INVALID_POND', '鱼塘记录无效。');
  }
}

function absoluteDay(calendar) {
  const season = SEASONS.indexOf(calendar?.season);
  if (!Number.isSafeInteger(calendar?.year) || calendar.year < 1 || season < 0
      || !Number.isSafeInteger(calendar.day) || calendar.day < 1 || calendar.day > DAYS_PER_SEASON) {
    fail('INVALID_DAY', '无法确认鱼塘的游戏日期。');
  }
  const result = (calendar.year - 1) * DAYS_PER_YEAR + season * DAYS_PER_SEASON + calendar.day - 1;
  if (!isCount(result)) fail('INVALID_DAY', '鱼塘的游戏日期超出范围。');
  return result;
}

function progressAt(pond, day) {
  if (pond.schemaVersion === 2) return 0;
  if (pond.pendingFry) return GROWTH_REQUIRED;
  if (pond.cycleStartedDay === null) return 0;
  let progress = 0;
  // The minimum seasonal rate is one point. At most six days need inspection
  // even if the player returns years later.
  for (let date = pond.cycleStartedDay + 1; date <= day && progress < GROWTH_REQUIRED; date++) {
    const season = SEASONS[Math.floor((date % DAYS_PER_YEAR) / DAYS_PER_SEASON)];
    progress += SEASON_GROWTH[season];
  }
  return Math.min(progress, GROWTH_REQUIRED);
}

function readPond(pond, calendar, capacity) {
  if (!Number.isSafeInteger(capacity) || capacity < POND_CAPACITY) {
    fail('INVALID_CAPACITY', '鱼塘容量无效。');
  }
  validatePond(pond, capacity);
  const day = absoluteDay(calendar);
  if (pond.lastCommandDay !== null && day < pond.lastCommandDay) fail('INVALID_DAY', '鱼塘的游戏日期不能倒退。');
  const growthPoints = progressAt(pond, day);
  const ready = growthPoints === GROWTH_REQUIRED;
  const usedSlots = pond.adults + Number(ready);
  return {day, growthPoints, ready, usedSlots};
}

export function createFishPond({id} = {}) {
  if (!isId(id)) fail('INVALID_POND', '需要有效的鱼塘设施编号。');
  return {
    schemaVersion: 1,
    id,
    revision: 0,
    species: null,
    adults: 0,
    cycleStartedDay: null,
    pendingFry: false,
    lastCommandDay: null,
  };
}

export function fishPondView(pond, {calendar, capacity = POND_CAPACITY} = {}) {
  const {growthPoints, ready, usedSlots} = readPond(pond, calendar, capacity);
  return {
    sourceLifecycle: pond.schemaVersion === 2,
    id: pond.id,
    revision: pond.revision,
    species: pond.species,
    adults: pond.adults,
    capacity,
    usedSlots,
    availableSlots: capacity - usedSlots,
    growthPoints,
    growthRequired: GROWTH_REQUIRED,
    readyFish: ready ? pond.species : null,
  };
}

/** Keep a ready fry or a running cycle, and start a cycle when an expansion frees a slot. */
export function expandFishPondCapacity(pond, {calendar, capacity, nextCapacity} = {}) {
  const {day, ready} = readPond(pond, calendar, capacity);
  if (!isCount(nextCapacity) || nextCapacity <= capacity) fail('INVALID_CAPACITY', '鱼塘扩容后的容量无效。');
  if (pond.revision === Number.MAX_SAFE_INTEGER) fail('REVISION_LIMIT', '鱼塘版本已达上限。');
  return {
    ...pond,
    revision: pond.revision + 1,
    pendingFry: ready,
    cycleStartedDay: pond.schemaVersion === 2 || ready || !canBreed(pond.adults, nextCapacity) ? null : (pond.cycleStartedDay ?? day),
    lastCommandDay: day,
  };
}

/** Calculates one change against trusted host snapshots and a host-authorized capacity. */
export function applyFishPondCommand(
  {pond, inventory} = {}, command, {calendar, expectedRevision, capacity = POND_CAPACITY} = {},
) {
  const {day, ready, usedSlots} = readPond(pond, calendar, capacity);
  if (expectedRevision !== pond.revision) fail('REVISION_CONFLICT', '鱼塘已更新，请重新打开。');
  if (pond.revision === Number.MAX_SAFE_INTEGER) fail('REVISION_LIMIT', '鱼塘版本已达上限。');
  if (!hasFields(inventory, FISH_IDS) || !FISH_IDS.every(fish => isCount(inventory[fish]))) {
    fail('INVALID_INVENTORY', '鱼篓记录无效。');
  }

  let species = pond.species;
  let adults = pond.adults;
  let pendingFry = ready;
  let cycleStartedDay = pond.cycleStartedDay;
  let transfer;

  if (hasFields(command, ['type', 'fish']) && command.type === 'stock' && isFish(command.fish)) {
    if (usedSlots >= capacity) fail('POND_FULL', '鱼塘没有空余位置。');
    if (species !== null && species !== command.fish) fail('SPECIES_MISMATCH', '鱼塘只能饲养同种鱼。');
    if (inventory[command.fish] < 1) fail('NO_FISH', '鱼篓中没有这条鱼。');
    species = command.fish;
    adults++;
    transfer = -1;
  } else if (hasFields(command, ['type']) && command.type === 'withdraw') {
    if (adults === 0) fail('NO_ADULT', '鱼塘里没有可以取回的成鱼。');
    adults--;
    transfer = 1;
  } else if (hasFields(command, ['type']) && command.type === 'collect') {
    if (!ready) fail('NOT_READY', '鱼塘还没有可以领取的幼鱼。');
    pendingFry = false;
    cycleStartedDay = null;
    transfer = 1;
  } else {
    fail('INVALID_COMMAND', '未知鱼塘操作。');
  }

  if (transfer === 1 && inventory[species] === Number.MAX_SAFE_INTEGER) {
    fail('INVENTORY_LIMIT', '鱼篓已达到上限。');
  }
  return {
    pond: {
      ...pond,
      revision: pond.revision + 1,
      species: pond.schemaVersion === 2 || adults || pendingFry ? species : null,
      adults,
      cycleStartedDay: pond.schemaVersion === 2 || pendingFry || !canBreed(adults, capacity) ? null : (cycleStartedDay ?? day),
      pendingFry,
      lastCommandDay: day,
    },
    inventory: {...inventory, [species]: inventory[species] + transfer},
  };
}
