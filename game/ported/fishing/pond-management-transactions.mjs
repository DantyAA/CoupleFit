import {withFarmWriteLock} from '../../farm-write-lock.mjs';
import {AquacultureCommandError} from './aquaculture-commands.mjs';
import {applyPondHabitatUpgrade} from './pond-habitat.mjs';
import {applyPondProductionCommand} from './pond-production.mjs';

function fail(code, message, cause) {
  throw new AquacultureCommandError(code, message, cause);
}

function matchesRecord(actual, proposed) {
  if (Object.is(actual, proposed)) return true;
  if (!actual || !proposed || typeof actual !== 'object' || typeof proposed !== 'object') return false;
  const keys = Object.keys(proposed);
  return Object.keys(actual).length === keys.length
    && keys.every(key => Object.hasOwn(actual, key) && matchesRecord(actual[key], proposed[key]));
}

function planUpgrade(before, command, options) {
  const {pond, habitat, habitatConfig, materials} = before;
  const next = applyPondHabitatUpgrade({
    pond, habitat, config: habitatConfig, catalog: materials.catalog,
    inventory: materials.counts, inventoryRevision: materials.revision,
  }, command, options);
  return {
    pond: Object.freeze(next.pond), habitat: Object.freeze(next.habitat),
    counts: Object.freeze(next.inventory), inventoryRevision: materials.revision + 1,
  };
}

function planCollection(before, command, options) {
  const {pond, production, products} = before;
  const next = applyPondProductionCommand({
    state: production, pond, catalog: products.catalog,
    inventory: Object.freeze({...products.counts}), inventoryRevision: products.revision, canAdd: products.canAdd,
  }, command, options);
  return {
    pond: Object.freeze({...pond}), production: Object.freeze(next.state),
    counts: Object.freeze(next.inventory), inventoryRevision: products.revision + 1,
  };
}

/** The host provides a single persistence authority for each command and synchronous reads.
 * commit receives the plan, writes once, and returns true only on success. The adapter returns
 * the verified full snapshot for the host to render. No command stores data on its own.
 */
export function createPondManagementTransactions({read, commit, authorize, isCurrent, withWriteLock = withFarmWriteLock} = {}) {
  if (![read, commit, authorize, isCurrent, withWriteLock].every(callback => typeof callback === 'function')) {
    throw new TypeError('Pond management requires a synchronous host and a write lock');
  }

  return Object.freeze({
    async execute({pondId, lifecycle, signal, command, ...options} = {}) {
      if (typeof pondId !== 'string' || pondId.trim().length === 0) fail('INVALID_TARGET', '请选择当前鱼塘。');
      const upgrade = command?.type === 'confirmUpgrade';
      if (!upgrade && command?.type !== 'collect') fail('INVALID_COMMAND', '请选择确认扩容或领取产物。');
      const requested = upgrade ? {...command, request: {...command.request}} : {...command};
      const stockKey = upgrade ? 'materials' : 'products';
      const stateKey = upgrade ? 'habitat' : 'production';
      const ensureCurrent = () => {
        if (signal?.aborted || isCurrent(pondId, lifecycle) !== true) fail('OPERATION_CANCELLED', '鱼塘操作已取消。');
      };

      ensureCurrent();
      return withWriteLock(() => {
        ensureCurrent();
        const before = read(pondId);
        if (before?.pond?.id !== pondId) fail('TARGET_CHANGED', '鱼塘已变化，请重新打开。');
        if (authorize(pondId, before) !== true) fail('NOT_AUTHORIZED', '当前无法操作这座鱼塘。');
        if (!Number.isSafeInteger(before.facilityRevision) || before.facilityRevision < 0
            || before.facilityRevision !== options.expectedFacilityRevision) {
          fail('FACILITY_REVISION_CONFLICT', '鱼塘设施已更新，请重新打开。');
        }
        if (!before[stockKey]) fail('INVENTORY_UNAVAILABLE', '鱼塘对应库存不可用。');
        const planner = upgrade ? planUpgrade : planCollection;
        const next = Object.freeze(planner(before, requested, {...options, calendar: before.calendar}));

        ensureCurrent();
        try {
          if (commit({pondId, type: requested.type, before, next,command:requested}) !== true) fail('WRITE_UNCONFIRMED', '无法确认操作已保存。');
        } catch (cause) {
          if (cause instanceof AquacultureCommandError) throw cause;
          fail('WRITE_UNCONFIRMED', '无法确认操作已保存，请重新打开鱼塘核对。', cause);
        }

        let saved;
        try { saved = read(pondId); }
        catch (cause) { fail('WRITE_UNCONFIRMED', '无法读取保存后的鱼塘。', cause); }
        if (saved?.facilityRevision !== before.facilityRevision
            || saved?.[stockKey]?.revision !== next.inventoryRevision
            || !matchesRecord(saved[stockKey].counts, next.counts)
            || !matchesRecord(saved.pond, next.pond) || !matchesRecord(saved[stateKey], next[stateKey])) {
          fail('WRITE_UNCONFIRMED', '保存结果与本次操作不一致，请重新打开鱼塘核对。');
        }
        ensureCurrent();
        return saved;
      });
    },
  });
}
