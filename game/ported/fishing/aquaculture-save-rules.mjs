import {FishingError} from '../../fishing-store.mjs';
import {dateFromTotalDays} from '../world-date.mjs';
import {applyFishPondCommand, createFishPond, fishPondView} from './pond-rules.mjs';
import {applyFishTankCommand, createFishTank, fishTankView} from './fish-tank-rules.mjs';

const tankKey = ({homeId, furnitureId}) => JSON.stringify([homeId, furnitureId]);

function validateRecords(records, validate, key) {
  if (!Array.isArray(records)) throw new TypeError('Invalid aquaculture record list');
  const seen = new Set();
  for (const record of records) {
    validate(record);
    const id = key(record);
    if (seen.has(id)) throw new TypeError('Duplicate aquaculture record');
    seen.add(id);
  }
}

function validate({ponds, tanks, habitats=[]}) {
  try {
    // Validate a stored pond on its own most recent action day, without loading the farm calendar.
    validateRecords(ponds, pond => fishPondView(pond, {
      calendar: dateFromTotalDays(pond.lastCommandDay ?? 0), capacity:habitats.find(h=>h.pondId===pond.id)?.capacity,
    }), pond => pond.id);
    validateRecords(tanks, fishTankView, tankKey);
  } catch (cause) {
    throw new FishingError('CORRUPT_SAVE', '水产存档格式异常，原内容已保留。', cause);
  }
}

function read(state, target) {
  if (target?.kind === 'pond') {
    const empty = createFishPond({id: target.pondId});
    return (state.ponds ?? []).find(pond => pond.id === empty.id) ?? empty;
  }
  if (target?.kind === 'tank') {
    const empty = createFishTank(target);
    return (state.tanks ?? []).find(tank => tank.homeId === empty.homeId && tank.furnitureId === empty.furnitureId)
      ?? empty;
  }
  throw new FishingError('INVALID_TARGET', '无法确认当前鱼塘或展示缸。');
}

function replaceRecord(records, record, key) {
  const id = key(record);
  const index = records.findIndex(entry => key(entry) === id);
  const next = [...records];
  next[index === -1 ? next.length : index] = record;
  return next;
}

// The main host first authorizes the real facility and supplies the locked date.
// Only the allowed command is accepted. Inventory and facility changes are recalculated here.
function apply(state, {target, command, calendar, expectedRevision, expectedInventoryRevision, pondCapacity}) {
  if (state.revision !== expectedInventoryRevision) {
    throw new FishingError('REVISION_CONFLICT', '钓鱼存档已更新，请重新读取。');
  }
  const current = read(state, target);
  const {inventory, revision: inventoryRevision} = state;
  const ponds = state.ponds ?? [];
  const tanks = state.tanks ?? [];
  if (target.kind === 'pond') {
    const next = applyFishPondCommand({pond: current, inventory}, command, {calendar, expectedRevision,capacity:pondCapacity});
    return {inventory: next.inventory, ponds: replaceRecord(ponds, next.pond, pond => pond.id), tanks};
  }
  const next = applyFishTankCommand({tank: current, inventory, inventoryRevision}, command, {
    ...target, expectedRevision, expectedInventoryRevision,
  });
  return {inventory: next.inventory, ponds, tanks: replaceRecord(tanks, next.tank, tankKey)};
}

export const aquacultureSaveRules = Object.freeze({validate, read, apply});
