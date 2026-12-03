import {totalDays} from '../world-date.mjs';
import {checkAquacultureRemoval} from './aquaculture-removal.mjs';
import {aquacultureSaveRules} from './aquaculture-save-rules.mjs';
import {createFishTankOccupancy} from './fish-tank-occupancy.mjs';
import {fishTankView} from './fish-tank-rules.mjs';
import {createPondProduction} from './pond-production.mjs';
import {fishPondView} from './pond-rules.mjs';

const isId = value => typeof value === 'string' && value.trim().length > 0;
const isCount = value => Number.isSafeInteger(value) && value >= 0;
const deny = code => ({ok: false, code});

function productionFor(options, target, calendar) {
  if (typeof options?.enabled !== 'boolean') return null;
  if (!options.enabled && options.state == null) return createPondProduction(target);
  const state = options.state;
  if (state?.schemaVersion !== 1 || !isCount(state.revision)) return null;
  if (state.revision === 0) return state.lastDay === null && state.pending === null ? state : null;
  if (!isCount(state.lastDay) || state.lastDay > totalDays(calendar)) return null;
  const pending = state.pending;
  if (pending === null || (isId(pending?.itemId) && isCount(pending.quantity) && pending.quantity > 0
      && isCount(pending.producedDay) && pending.producedDay <= state.lastDay)) return state;
  return null;
}

function tankOccupancyFor(options, tank) {
  if (options?.enabled === false) {
    if (options.contents !== undefined && (!Array.isArray(options.contents) || options.contents.length > 0)) return null;
    return createFishTankOccupancy({contents: tank.slots});
  }
  if (options?.enabled !== true || options.homeId !== tank.homeId || options.furnitureId !== tank.furnitureId
      || options.revision !== tank.revision || !Array.isArray(options.contents)
      || !options.capacity || !options.catalog) return null;
  return createFishTankOccupancy({
    contents: [...tank.slots, ...options.contents], capacity: options.capacity, catalog: options.catalog,
  });
}

/**
 * Call from the already locked host after checking permission and loading the real facility.
 * The facility carries the current building/room revision and identity, independent of target.
 * Disabled flags are authoritative assertions: the host has confirmed no hidden accessory
 * or production records. If production still has a saved state, always pass it.
 * Enabled accessories carry the same tank identity/revision and only bottom/decoration slots.
 */
export function checkFirstFacilityRemoval({
  target, facility, fishingSnapshot, calendar, expectedFacilityRevision, expectedRevision, expectedProductionRevision,
  pondProduction, tankAccessories,
} = {}) {
  const isPond = target?.kind === 'pond' && isId(target.pondId);
  const isTank = target?.kind === 'tank' && isId(target.homeId) && isId(target.furnitureId);
  if (!isPond && !isTank) return deny('INVALID_TARGET');
  if (!facility || !isCount(facility.revision) || !isCount(expectedFacilityRevision)) return deny('OCCUPANCY_UNKNOWN');
  if (facility.kind !== target.kind || (isPond
    ? facility.pondId !== target.pondId
    : facility.homeId !== target.homeId || facility.furnitureId !== target.furnitureId)) return deny('TARGET_CHANGED');
  if (facility.revision !== expectedFacilityRevision) return deny('REVISION_CONFLICT');
  if (![1, 2, 3].includes(fishingSnapshot?.schemaVersion) || !isCount(fishingSnapshot.revision)
      || !fishingSnapshot.inventory) return deny('OCCUPANCY_UNKNOWN');

  const options = {target, expectedFacilityRevision, expectedRevision, expectedProductionRevision};
  const snapshot = {facilityRevision: facility.revision};
  try {
    if (fishingSnapshot.schemaVersion === 3) aquacultureSaveRules.validate(fishingSnapshot);
    const stored = aquacultureSaveRules.read(fishingSnapshot, target);
    if (isPond) {
      snapshot.pond = fishPondView(stored, {calendar,capacity:fishingSnapshot.habitats?.find(h=>h.pondId===stored.id)?.capacity});
      snapshot.production = productionFor(pondProduction, target, calendar);
      if (pondProduction?.enabled === false && pondProduction.state == null) {
        options.expectedProductionRevision ??= 0;
      }
    } else {
      snapshot.tank = fishTankView(stored);
      snapshot.tankOccupancy = tankOccupancyFor(tankAccessories, snapshot.tank);
    }
    return checkAquacultureRemoval({...options, snapshot});
  } catch {
    return deny('OCCUPANCY_UNKNOWN');
  }
}
