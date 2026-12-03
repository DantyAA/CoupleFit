import {withFarmWriteLock} from '../../farm-write-lock.mjs';
import {createFishingSession} from './reel-session.mjs';

const actionTypes = new Set(['tick', 'hook', 'reel-start', 'reel-stop']);
const activePhases = new Set(['waiting', 'bite', 'reeling']);
const catchWriteWindow = 1500;
const samePending = (a, b) => a?.fish === b?.fish && a?.castAt === b?.castAt && a?.readyAt === b?.readyAt;

/** One pond visit. Host lifecycle checks must be synchronous, including inside the write lock.
 * For the saved catch, read committedFish. The local session cannot issue a store command.
 */
export function createFarmFishingAdapter({store, isCurrent, getConditions = () => ({}),
  withWriteLock = withFarmWriteLock, monotonicNow = () => performance.now(), wallNow = Date.now} = {}) {
  if (typeof store?.load !== 'function' || typeof store?.commit !== 'function' ||
      ![isCurrent, getConditions, withWriteLock, monotonicNow, wallNow].every(fn => typeof fn === 'function'))
    throw new TypeError('Invalid farm fishing host');

  const session = createFishingSession();
  let saved = store.load();
  let attempt = null;
  let job = null;
  let status = 'idle';
  let error = null;
  let committedFish = null;
  let closed = false;

  function state() {
    const {phase, reason, progress, tension, reeling} = session.state();
    // Only show the caught phase when the corresponding fish is already in the saved inventory.
    const visiblePhase = phase === 'caught' && !committedFish ? (status === 'settling' ? 'reeling' : 'cancelled') : phase;
    return Object.freeze({
      phase:visiblePhase, reason, progress, tension, reeling, status, error, committedFish,
      hasPending:saved.pending !== null, revision:saved.revision,
      inventory:Object.freeze({...saved.inventory}), released:Object.freeze({...saved.released})
    });
  }

  function fail(cause) {
    status = 'error';
    error = cause;
    if (!attempt?.pending) attempt = null;
    else attempt.abandoned = true;
  }

  function write(nextStatus, operation) {
    status = nextStatus;
    error = null;
    job = Promise.resolve()
      .then(() => withWriteLock(operation))
      .catch(fail)
      .then(() => {
        job = null;
        return state();
      });
    return job;
  }

  const canPlay = () => !closed && isCurrent() === true;

  function cast() {
    if (job || attempt || !canPlay() || session.state().phase !== 'ready') return state();
    try {
      saved = store.load();
    } catch (cause) {
      fail(cause);
      return state();
    }
    if (saved.pending) { status = 'existing-pending'; return state(); }
    const expectedRevision = saved.revision;
    const current = {abandoned:false};
    attempt = current;
    return write('casting', () => {
      if (current.abandoned || !canPlay()) {
        attempt = null;
        status = 'cancelled';
        return;
      }
      saved = store.load();
      if (saved.revision !== expectedRevision || saved.pending !== null) {
        attempt = null;
        status = 'conflict';
        return;
      }
      const {weather, season} = getConditions();
      current.monoAt = monotonicNow();
      saved = store.commit({type:'cast'}, {expectedRevision, now:wallNow(), weather, season});
      current.pending = saved.pending;
      current.revision = saved.revision;
      session.dispatch({type:'cast', now:current.monoAt, biteDelayMs:current.pending.readyAt - current.pending.castAt});
      status = 'playing';
    });
  }

  function settle(current, caughtAt) {
    if (job) return job;
    return write('settling', () => {
      saved = store.load();
      if (saved.revision !== current.revision || !samePending(saved.pending, current.pending)) {
        attempt = null;
        status = 'conflict';
        return;
      }
      const now = monotonicNow();
      const awarding = caughtAt !== undefined && !current.abandoned && canPlay() &&
        now >= caughtAt && now - caughtAt <= catchWriteWindow;
      saved = awarding
        ? store.commit({type:'reel'}, {expectedRevision:current.revision, now:current.pending.castAt + Math.floor(now - current.monoAt)})
        : store.commit({type:'cancel'}, {expectedRevision:current.revision});
      committedFish = awarding ? current.pending.fish : null;
      attempt = null;
      status = awarding ? 'committed' : 'cancelled';
    });
  }

  function cancel() {
    const current = attempt;
    if (!current) return state();
    current.abandoned = true;
    if (activePhases.has(session.state().phase)) session.dispatch({type:'cancel', now:monotonicNow()});
    if (job) return job.then(() => current === attempt ? settle(current) : state());
    return settle(current);
  }

  async function dispatch({type} = {}) {
    if (type === 'cast') return cast();
    if (type === 'cancel') return cancel();
    if (type === 'reset') {
      if (!job && !attempt && canPlay()) {
        session.dispatch({type:'reset', now:monotonicNow()});
        status = 'idle';
        error = null;
        committedFish = null;
      }
      return state();
    }
    if (!actionTypes.has(type)) throw new TypeError('Invalid farm fishing command');
    if (!canPlay()) return cancel();
    if (job || !attempt || !activePhases.has(session.state().phase)) return state();

    const now = monotonicNow();
    const frame = session.dispatch({type, now});
    if (frame.phase === 'caught') return settle(attempt, now);
    if (frame.phase === 'escaped') return settle(attempt);
    return state();
  }

  function close() {
    closed = true;
    return Promise.resolve(cancel());
  }

  return Object.freeze({state, dispatch, close});
}
