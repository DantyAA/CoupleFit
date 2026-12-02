'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');

// A minimal queued Web Locks substitute lets the test pause the first writer
// inside its critical section while a second writer attempts to enter it.
function queuedLocks() {
  let tail = Promise.resolve();
  const requests = [];
  return {
    requests,
    request(name, options, callback) {
      requests.push({name, ...options});
      const run = tail.then(() => callback({name, mode: options.mode}));
      tail = run.catch(() => {});
      return run;
    }
  };
}
function deferred() {
  let resolve;
  const promise = new Promise(r => { resolve = r; });
  return {promise, resolve};
}

test('cooperating farm writers load the latest revision inside the shared lock', async () => {
  const {createFarmCalendarStore} = await import('../game/farm-calendar-store.mjs');
  const {withFarmWriteLock, FARM_WRITE_LOCK_NAME} = await import('../game/farm-write-lock.mjs');
  const data = new Map();
  const storage = {
    getItem: key => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value)
  };
  const first = createFarmCalendarStore({storage});
  const second = createFarmCalendarStore({storage});
  const initial = first.load();
  const locks = queuedLocks();
  const entered = deferred();
  const release = deferred();
  let secondEntered = false;

  const a = withFarmWriteLock(async () => {
    const state = first.load();
    entered.resolve();
    await release.promise;
    return first.commit({type:'pet'}, {expectedRevision:state.revision});
  }, {locks});
  await entered.promise;
  const b = withFarmWriteLock(() => {
    secondEntered = true;
    const state = second.load();
    return second.commit({type:'play'}, {expectedRevision:state.revision});
  }, {locks});
  await Promise.resolve();
  assert.equal(secondEntered, false, 'second writer must wait for the first');
  release.resolve();
  const [resultA, resultB] = await Promise.all([a, b]);
  const final = first.load();

  assert.deepEqual(locks.requests, [
    {name:FARM_WRITE_LOCK_NAME, mode:'exclusive'},
    {name:FARM_WRITE_LOCK_NAME, mode:'exclusive'}
  ]);
  assert.equal(resultA.revision, initial.revision + 1);
  assert.equal(resultB.revision, initial.revision + 2);
  assert.equal(final.revision, initial.revision + 2);
  assert.equal(final.pet.interactions, initial.pet.interactions + 2);
  assert.equal(final.pet.affection, Math.min(100, initial.pet.affection + 2));
  assert.equal(final.pet.lastAction, 'play');
});
