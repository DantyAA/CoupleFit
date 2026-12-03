import {withFarmWriteLock} from '../../farm-write-lock.mjs';
import {applyFishPondCommand, fishPondView, POND_CAPACITY} from './pond-rules.mjs';
import {applyFishTankCommand, fishTankView} from './fish-tank-rules.mjs';

export class AquacultureCommandError extends Error {
  constructor(code, message, cause) {
    super(message, {cause});
    this.name = 'AquacultureCommandError';
    this.code = code;
  }
}

function fail(code, message, cause) {
  throw new AquacultureCommandError(code, message, cause);
}

const isRevision = value => Number.isSafeInteger(value) && value >= 0;
const isId = value => typeof value === 'string' && value.trim().length > 0;

function targetFrom(target) {
  if (target?.kind === 'pond' && isId(target.pondId)) {
    return Object.freeze({kind: 'pond', pondId: target.pondId});
  }
  if (target?.kind === 'tank' && isId(target.homeId) && isId(target.furnitureId)) {
    return Object.freeze({kind: 'tank', homeId: target.homeId, furnitureId: target.furnitureId});
  }
  fail('INVALID_TARGET', '无法确认当前鱼塘或展示缸。');
}

function matchesTarget(snapshot, target) {
  if (target.kind === 'pond') return snapshot.pond?.id === target.pondId;
  return snapshot.tank?.homeId === target.homeId && snapshot.tank?.furnitureId === target.furnitureId;
}

function readPondAccess(snapshot) {
  const {pondCapacity: capacity = POND_CAPACITY, habitatRevision} = snapshot;
  if (!Number.isSafeInteger(capacity) || capacity < POND_CAPACITY
      || ((capacity > POND_CAPACITY || habitatRevision !== undefined) && !isRevision(habitatRevision))) {
    fail('INVALID_SNAPSHOT', '鱼塘容量或栖息地修订无效。');
  }
  return {capacity, habitatRevision};
}

// The existing rule snapshots contain only scalar fields and, for a tank, a fixed slot array.
function matchesSavedRecord(saved, expected) {
  if (!saved || Object.keys(saved).length !== Object.keys(expected).length) return false;
  return Object.entries(expected).every(([key, value]) => {
    if (!Object.hasOwn(saved, key)) return false;
    if (!Array.isArray(value)) return saved[key] === value;
    return Array.isArray(saved[key]) && saved[key].length === value.length
      && value.every((entry, index) => saved[key][index] === entry);
  });
}

/**
 * The host provides synchronous reads, authorization and one atomic write.
 * A pond read can provide its verified pondCapacity and habitatRevision.
 * commit returns true only after writing the combined snapshot and advancing the rack revision.
 */
export function createAquacultureCommands({
  read, commit, isCurrent, authorize, withWriteLock = withFarmWriteLock,
} = {}) {
  if (![read, commit, isCurrent, authorize, withWriteLock].every(fn => typeof fn === 'function')) {
    throw new TypeError('A complete aquaculture host is required');
  }

  function readTarget(target) {
    const snapshot = read(target);
    if (!snapshot || !matchesTarget(snapshot, target)) {
      fail('TARGET_CHANGED', '设施已变化，请重新打开。');
    }
    if (!isRevision(snapshot.facilityRevision) || !isRevision(snapshot.inventoryRevision)) {
      fail('INVALID_SNAPSHOT', '设施或鱼篓修订无效。');
    }
    return snapshot;
  }

  function ensureCurrent(target, lifecycle, signal) {
    if (signal?.aborted === true || isCurrent(target, lifecycle) !== true) {
      fail('OPERATION_CANCELLED', '当前操作已取消，请重新打开设施核对。');
    }
  }

  function ensureAuthorized(target, snapshot) {
    if (authorize(target, snapshot) !== true) fail('NOT_AUTHORIZED', '当前无法操作这座设施。');
  }

  return Object.freeze({
    async execute({
      target: requestedTarget, lifecycle, signal, command,
      expectedFacilityRevision, expectedInventoryRevision, expectedRevision, expectedHabitatRevision,
    } = {}) {
      const target = targetFrom(requestedTarget);
      const requestedCommand = Object.freeze({...command});
      if (![expectedFacilityRevision, expectedInventoryRevision, expectedRevision].every(isRevision)) {
        fail('INVALID_REVISION', '请先重新读取设施和鱼篓。');
      }
      if (signal?.aborted === true) fail('OPERATION_CANCELLED', '当前操作已取消。');

      return withWriteLock(() => {
        ensureCurrent(target, lifecycle, signal);
        const before = readTarget(target);
        ensureAuthorized(target, before);
        const pondAccess = target.kind === 'pond' ? readPondAccess(before) : undefined;
        if (pondAccess && pondAccess.habitatRevision !== expectedHabitatRevision) {
          fail('HABITAT_REVISION_CONFLICT', '鱼塘栖息地已更新，请重新打开。');
        }
        if (before.facilityRevision !== expectedFacilityRevision) {
          fail('FACILITY_REVISION_CONFLICT', '设施已更新，请重新打开。');
        }
        if (before.inventoryRevision !== expectedInventoryRevision) {
          fail('INVENTORY_REVISION_CONFLICT', '鱼篓已更新，请重新打开。');
        }
        if (before[target.kind].revision !== expectedRevision) {
          fail('REVISION_CONFLICT', '设施内容已更新，请重新打开。');
        }
        if (expectedInventoryRevision === Number.MAX_SAFE_INTEGER) {
          fail('REVISION_LIMIT', '鱼篓存档版本已达上限。');
        }

        const next = target.kind === 'pond'
          ? applyFishPondCommand(before, requestedCommand, {
            calendar: before.calendar, expectedRevision, capacity: pondAccess.capacity,
          })
          : applyFishTankCommand(before, requestedCommand, {...target, expectedRevision, expectedInventoryRevision});
        const planned = next[target.kind];
        if (target.kind === 'tank') Object.freeze(planned.slots);
        Object.freeze(planned);
        Object.freeze(next.inventory);
        Object.freeze(next);
        ensureCurrent(target, lifecycle, signal);
        if (commit({target, before, next, command: requestedCommand}) !== true) {
          fail('WRITE_UNCONFIRMED', '无法确认本次操作已保存，请重新打开设施核对。');
        }

        // Re-read under the lock. A failed acknowledgement never awards from the predicted result.
        let after, savedPondAccess;
        try {
          after = readTarget(target);
          if (pondAccess) savedPondAccess = readPondAccess(after);
        } catch (cause) {
          fail('WRITE_UNCONFIRMED', '无法确认本次操作已保存，请重新打开设施核对。', cause);
        }
        if (after.facilityRevision < expectedFacilityRevision
            || after.inventoryRevision !== expectedInventoryRevision + 1
            || savedPondAccess?.capacity !== pondAccess?.capacity
            || savedPondAccess?.habitatRevision !== pondAccess?.habitatRevision
            || !matchesSavedRecord(after.inventory, next.inventory)
            || !matchesSavedRecord(after[target.kind], planned)) {
          fail('WRITE_UNCONFIRMED', '保存结果与本次操作不一致，请重新打开设施核对。');
        }
        ensureAuthorized(target, after);
        ensureCurrent(target, lifecycle, signal);

        const view = target.kind === 'pond'
          ? fishPondView(after.pond, {calendar: after.calendar, capacity: pondAccess.capacity})
          : fishTankView(after.tank);
        return {
          [target.kind]: view,
          inventory: {...after.inventory},
          inventoryRevision: after.inventoryRevision,
          facilityRevision: after.facilityRevision,
          ...(pondAccess?.habitatRevision === undefined ? {} : {habitatRevision: pondAccess.habitatRevision}),
        };
      });
    },
  });
}
