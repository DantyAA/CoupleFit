const {test} = require('node:test');
const assert = require('node:assert/strict');
const modulePromise = import('../game/farm-write-lock.mjs');

// A synthetic lock manager models queued exclusive requests, including release
// when the callback throws or rejects. No real game or health data is used.
function lockManager() {
  const queues = new Map(), calls = [];
  return {calls, request(name, options, callback) {
    calls.push({name, options});
    const previous = queues.get(name) || Promise.resolve();
    const running = previous.then(() => callback({name, mode: options.mode}));
    queues.set(name, running.catch(() => {}));
    return running;
  }};
}
test('all requests use the same exclusive lock and serialize async operations', async () => {
  const {withFarmWriteLock, FARM_WRITE_LOCK_NAME} = await modulePromise, locks = lockManager();
  const order = []; let release;
  const gate = new Promise(resolve => {release = resolve});
  const first = withFarmWriteLock(async () => {order.push('first-start'); await gate; order.push('first-end'); return 42}, {locks});
  const second = withFarmWriteLock(() => {order.push('second'); return 'done'}, {locks});
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(order, ['first-start']);
  release();
  assert.deepEqual(await Promise.all([first, second]), [42, 'done']);
  assert.deepEqual(order, ['first-start', 'first-end', 'second']);
  assert.deepEqual(locks.calls, [1, 2].map(() => ({name: FARM_WRITE_LOCK_NAME, options: {mode: 'exclusive'}})));
});
test('sync and async failures propagate and release the lock for the next request', async () => {
  const {withFarmWriteLock} = await modulePromise, locks = lockManager();
  for (const operation of [() => {throw Error('sync')}, async () => {throw Error('async')}]) {
    const failed = withFarmWriteLock(operation, {locks});
    const next = withFarmWriteLock(() => 'next', {locks});
    await assert.rejects(failed, /sync|async/);
    assert.equal(await next, 'next');
  }
});
test('missing API or a lock not granted never invokes the operation', async () => {
  const {withFarmWriteLock} = await modulePromise; let called = false;
  const operation = () => {called = true};
  for (const locks of [undefined, null, {}, {request: 1}, {request(_name, _options, cb) {return cb(null)}}]) {
    await assert.rejects(withFarmWriteLock(operation, {locks}), e => e.code === 'LOCK_UNAVAILABLE');
    assert.equal(called, false);
  }
  await assert.rejects(withFarmWriteLock(null, {locks: lockManager()}), TypeError);
});
