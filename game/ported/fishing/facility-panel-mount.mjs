import {FISH} from '../../fishing-store.mjs';
import {AquacultureCommandError} from './aquaculture-commands.mjs';
import {fishPondView,POND_CAPACITY} from './pond-rules.mjs';
import {fishTankView} from './fish-tank-rules.mjs';
import {createFishPondPanel} from './pond-view.mjs';
import {createFishTankPanel} from './tank-view.mjs';

const fishIds = Object.keys(FISH);
const isId = value => typeof value === 'string' && value.trim().length > 0;
const isRevision = value => Number.isSafeInteger(value) && value >= 0;

function fail(code,message) {
  throw new AquacultureCommandError(code,message);
}

function targetFrom(target) {
  if (target?.kind === 'pond' && isId(target.pondId)) return Object.freeze({kind:'pond',pondId:target.pondId});
  if (target?.kind === 'tank' && isId(target.homeId) && isId(target.furnitureId)) {
    return Object.freeze({kind:'tank',homeId:target.homeId,furnitureId:target.furnitureId});
  }
  fail('INVALID_TARGET','无法确认当前鱼塘或展示缸。');
}

function matchesTarget(target,pondId,homeId,furnitureId) {
  return target.kind === 'pond' ? target.pondId === pondId : target.homeId === homeId && target.furnitureId === furnitureId;
}

function panelView(target,raw,project) {
  const {kind} = target;
  const facility = raw?.[kind];
  if (!matchesTarget(target,facility?.id,facility?.homeId,facility?.furnitureId)) {
    fail('TARGET_CHANGED','设施已变化，请重新打开。');
  }
  const {inventory,inventoryRevision,facilityRevision,habitatRevision} = raw;
  if (![facility.revision,inventoryRevision,facilityRevision].every(isRevision) ||
      (habitatRevision !== undefined && !isRevision(habitatRevision)) || !inventory ||
      !fishIds.every(id => Object.hasOwn(inventory,id) && isRevision(inventory[id]))) {
    fail('INVALID_SNAPSHOT','设施或鱼篓记录无效。');
  }
  const view = project ? (kind === 'pond'
    ? fishPondView(facility,{calendar:raw.calendar,capacity:raw.pondCapacity})
    : fishTankView(facility)) : {...facility};
  if (kind === 'pond' && view.capacity > POND_CAPACITY && !isRevision(habitatRevision)) {
    fail('INVALID_SNAPSHOT','鱼塘栖息地修订无效。');
  }
  if (kind === 'tank') view.slots = Object.freeze([...view.slots]);
  return Object.freeze({[kind]:Object.freeze(view),inventory:Object.freeze({...inventory}),
    inventoryRevision,facilityRevision,habitatRevision});
}

function isCurrentOrNewer(next,current,kind) {
  return next.facilityRevision >= current.facilityRevision && next.inventoryRevision >= current.inventoryRevision &&
    next[kind].revision >= current[kind].revision && (next.habitatRevision ?? -1) >= (current.habitatRevision ?? -1);
}

function sameProjection(next,current,kind) {
  return isCurrentOrNewer(current,next,kind) &&
    (kind === 'tank' || (next.pond.growthPoints === current.pond.growthPoints && next.pond.readyFish === current.pond.readyFish));
}

/** Use the same target reader and lifecycle token as the existing command instance.
 * Append element to the official host. close() or the owner's AbortSignal ends the mount.
 * onSaved(view,{target,lifecycle}) synchronously refreshes the world using the returned view.
 */
export function mountFishFacilityPanel({target:input,lifecycle,commands,read,signal,onSaved} = {}) {
  const target = targetFrom(input);
  const {kind} = target;
  if (lifecycle == null || typeof commands?.execute !== 'function' || typeof read !== 'function') {
    throw new TypeError('A current aquaculture host and reader are required');
  }
  if (signal?.aborted) fail('OPERATION_CANCELLED','当前设施已关闭。');
  const lifetime = new AbortController();
  let current = panelView(target,read(target),true);
  let acting = false;
  let queued;

  function close() {
    if (lifetime.signal.aborted) return;
    lifetime.abort();
    queued = undefined;
    signal?.removeEventListener('abort',close);
    panel.close();
  }

  function refresh() {
    if (lifetime.signal.aborted) return false;
    let next;
    try { next = panelView(target,read(target),true); }
    catch (error) { close(); throw error; }
    const previous = queued ?? current;
    if (!isCurrentOrNewer(next,previous,kind) || sameProjection(next,previous,kind)) return false;
    if (acting) queued = next;
    else {
      current = next;
      panel.render(current);
    }
    return true;
  }

  async function onAction({pondId,homeId,furnitureId,expectedRevision,expectedInventoryRevision,command}) {
    if (lifetime.signal.aborted) fail('OPERATION_CANCELLED','当前设施已关闭。');
    if (!matchesTarget(target,pondId,homeId,furnitureId)) fail('TARGET_CHANGED','设施已变化，请重新打开。');
    if (acting || expectedRevision !== current[kind].revision ||
        (expectedInventoryRevision !== undefined && expectedInventoryRevision !== current.inventoryRevision)) {
      fail('REVISION_CONFLICT','设施内容已更新，请重新操作。');
    }
    acting = true;
    try {
      const result = await commands.execute({target,lifecycle,signal:lifetime.signal,command,
        expectedFacilityRevision:current.facilityRevision,expectedInventoryRevision:current.inventoryRevision,
        expectedRevision,expectedHabitatRevision:current.habitatRevision});
      if (lifetime.signal.aborted) fail('OPERATION_CANCELLED','当前设施已关闭。');
      const saved = panelView(target,result);
      current = queued && isCurrentOrNewer(queued,saved,kind) ? queued : saved;
      queued = undefined;
      try { onSaved?.(current,{target,lifecycle}); }
      catch (error) { console.error('Saved aquaculture state but failed to refresh the scene',error); }
      return current;
    } finally {
      acting = false;
      if (!lifetime.signal.aborted && queued && isCurrentOrNewer(queued,current,kind)) {
        current = queued;
        panel.render(current);
      }
      queued = undefined;
    }
  }

  const panel = kind === 'pond' ? createFishPondPanel({onAction}) : createFishTankPanel({onAction});
  panel.render(current);
  signal?.addEventListener('abort',close,{once:true});
  if (signal?.aborted) {
    close();
    fail('OPERATION_CANCELLED','当前设施已关闭。');
  }
  return Object.freeze({element:panel.element,refresh,close});
}
