import {FISH} from '../../fishing-store.mjs';
import {TANK_CAPACITY} from './fish-tank-rules.mjs';

const TANK_CATEGORIES = ['fish', 'bottom', 'decoration'];
const isId = value => typeof value === 'string' && value.trim().length > 0;
const isCount = value => Number.isSafeInteger(value) && value >= 0;
const isFish = value => typeof value === 'string' && Object.hasOwn(FISH, value);
const blocked = code => ({ok: false, code});

function checkPond({pond, production}, {pondId}, expectedRevision, expectedProductionRevision) {
  if (!pond || !production) return blocked('OCCUPANCY_UNKNOWN');
  if (pond.id !== pondId || production.pondId !== pondId) return blocked('TARGET_CHANGED');
  if (!isCount(pond.revision) || !isCount(production.revision) || !isCount(expectedProductionRevision)) {
    return blocked('OCCUPANCY_UNKNOWN');
  }
  if (pond.revision !== expectedRevision || production.revision !== expectedProductionRevision) {
    return blocked('REVISION_CONFLICT');
  }
  if (!isCount(pond.adults)) return blocked('OCCUPANCY_UNKNOWN');
  const hasReadyFry = isFish(pond.readyFish) && pond.readyFish === pond.species;
  const occupied = pond.adults + Number(hasReadyFry);
  if ((!hasReadyFry && pond.readyFish !== null)
      || pond.usedSlots !== occupied || (occupied > 0 ? !isFish(pond.species) : pond.species !== null)
      || production.schemaVersion !== 1
      || production.pending === undefined) {
    return blocked('OCCUPANCY_UNKNOWN');
  }
  if (pond.adults > 0 || hasReadyFry) return blocked('POND_OCCUPIED');
  if (production.pending !== null) return blocked('POND_PRODUCE_PENDING');
  return {ok: true};
}

function checkTank({tank, tankOccupancy}, target, expectedRevision) {
  if (!tank || !tankOccupancy) return blocked('OCCUPANCY_UNKNOWN');
  if (tank.homeId !== target.homeId || tank.furnitureId !== target.furnitureId) {
    return blocked('TARGET_CHANGED');
  }
  if (!isCount(tank.revision)) return blocked('OCCUPANCY_UNKNOWN');
  if (tank.revision !== expectedRevision) return blocked('REVISION_CONFLICT');

  const {slots} = tank;
  const {categories} = tankOccupancy;
  if (!Array.isArray(slots) || slots.length !== TANK_CAPACITY
      || !Array.from(slots).every(fish => fish === null || isFish(fish))
      || !Array.isArray(categories) || categories.length !== TANK_CATEGORIES.length) {
    return blocked('OCCUPANCY_UNKNOWN');
  }
  const occupied = TANK_CATEGORIES.map(category => categories.find(row => row?.category === category)?.occupied);
  const fishCount = slots.filter(isFish).length;
  if (!occupied.every(isCount) || occupied[0] !== fishCount || tank.occupiedSlots !== fishCount) {
    return blocked('OCCUPANCY_UNKNOWN');
  }
  return occupied.some(count => count > 0) ? blocked('TANK_OCCUPIED') : {ok: true};
}

/**
 * The host checks removal permissions and reads these projections from the real saved facility
 * under the same write lock as removal. Missing or incomplete reads must stay missing here.
 * A pond requires its own production state, even when its pending slot is empty.
 * A tank requires its complete fish/bottom/decoration occupancy projection for the same revision.
 */
export function checkAquacultureRemoval({
  target, snapshot, expectedFacilityRevision, expectedRevision, expectedProductionRevision,
} = {}) {
  const isPond = target?.kind === 'pond' && isId(target.pondId);
  const isTank = target?.kind === 'tank' && isId(target.homeId) && isId(target.furnitureId);
  if (!isPond && !isTank) return blocked('INVALID_TARGET');
  if (!isCount(snapshot?.facilityRevision) || !isCount(expectedFacilityRevision) || !isCount(expectedRevision)) {
    return blocked('OCCUPANCY_UNKNOWN');
  }
  if (snapshot.facilityRevision !== expectedFacilityRevision) return blocked('REVISION_CONFLICT');
  return isPond
    ? checkPond(snapshot, target, expectedRevision, expectedProductionRevision)
    : checkTank(snapshot, target, expectedRevision);
}
