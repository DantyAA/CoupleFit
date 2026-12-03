const {test} = require('node:test');
const assert = require('node:assert/strict');

let createFarmFishingAdapter, createFishingStore, createFishingSession;
test.before(async () => {
  ({createFarmFishingAdapter} = await import('../game/ported/fishing/farm-fishing-adapter.mjs'));
  ({createFishingStore} = await import('../game/fishing-store.mjs'));
  ({createFishingSession} = await import('../game/ported/fishing/reel-session.mjs'));
});

function fixture() {
  const values = new Map();
  const writes = [];
  const rolls = [0.35, 0.5];
  const clock = {mono:100, wall:1730000000000};
  let current = true;
  let canSave = true;
  let gate;
  const storage = {
    getItem:key => values.get(key) ?? null,
    setItem(key, value) {
      if (!canSave) throw Error('blocked write');
      values.set(key,value);
    }
  };
  const store = createFishingStore({storage, random:() => rolls.shift() ?? 0});
  const adapter = createFarmFishingAdapter({
    store:{
      load:store.load,
      commit(command, options) {
        writes.push(command.type);
        return store.commit(command,options);
      }
    },
    isCurrent:() => current,
    withWriteLock:async operation => {
      if (gate) await gate;
      return operation();
    },
    monotonicNow:() => clock.mono,
    wallNow:() => clock.wall
  });
  return {
    store, storage, adapter, clock, writes,
    holdLock() {
      let release;
      gate = new Promise(resolve => { release = resolve; });
      return () => { gate = null; release(); };
    },
    invalidate() { current = false; },
    allowWrites(allowed) { canSave = allowed; }
  };
}

async function hook({adapter, clock, store}) {
  assert.equal((await adapter.dispatch({type:'cast'})).phase,'waiting');
  const {pending} = store.load();
  clock.mono += pending.readyAt - pending.castAt;
  assert.equal((await adapter.dispatch({type:'hook'})).phase,'reeling');
  return pending;
}

async function driveCatch({adapter, clock}) {
  for (let i=0;i<300;i++) {
    const state = adapter.state();
    if (state.reeling && state.tension >= 0.65) await adapter.dispatch({type:'reel-stop'});
    if (!state.reeling && state.tension <= 0.24) await adapter.dispatch({type:'reel-start'});
    clock.mono += 50;
    const settlement = adapter.dispatch({type:'tick'});
    if (adapter.state().status === 'settling') return {settlement};
    await settlement;
  }
  assert.fail('fishing attempt did not finish');
}

test('a per-cast bite delay overrides the default and bypasses the preview RNG', () => {
  const fishing = createFishingSession({biteDelayMs:6000, random:() => { throw Error('unexpected random draw'); }});
  for (const biteDelayMs of [-1, Infinity, 60001])
    assert.throws(() => fishing.dispatch({type:'cast',now:0,biteDelayMs}),TypeError);
  assert.equal(fishing.dispatch({type:'cast',now:0,biteDelayMs:3500}).phase,'waiting');
  assert.equal(fishing.dispatch({type:'tick',now:3499}).phase,'waiting');
  assert.equal(fishing.dispatch({type:'tick',now:3500}).phase,'bite');
});

test('an asynchronous lifecycle check cannot accidentally authorize a cast', async () => {
  const {store} = fixture();
  const adapter = createFarmFishingAdapter({
    store, isCurrent:async () => false, withWriteLock:async operation => operation()
  });
  assert.equal((await adapter.dispatch({type:'cast'})).phase,'ready');
  assert.equal(store.load().pending,null);
});

test('one persisted cast sets both bite time and fish despite wall clock changes', async () => {
  const f = fixture();
  const {store, adapter, clock, writes} = f;
  assert.equal((await adapter.dispatch({type:'cast'})).phase,'waiting');
  const {pending} = store.load();
  assert.equal(pending.fish,'goldenCarp');
  assert.equal(pending.readyAt - pending.castAt,3500);
  clock.wall += 86400000;
  clock.mono += 3499;
  assert.equal((await adapter.dispatch({type:'hook'})).phase,'waiting');
  clock.wall = 100;
  clock.mono++;
  assert.equal((await adapter.dispatch({type:'hook'})).phase,'reeling');

  const release = f.holdLock();
  const {settlement} = await driveCatch(f);
  assert.equal(adapter.state().phase,'reeling');
  assert.equal(adapter.state().committedFish,null);
  assert.equal(store.load().inventory.goldenCarp,0);
  release();
  const landed = await settlement;
  assert.equal(landed.phase,'caught');
  assert.equal(landed.committedFish,'goldenCarp');
  assert.equal(landed.inventory.goldenCarp,1);
  await adapter.dispatch({type:'tick'});
  await adapter.dispatch({type:'cancel'});
  assert.deepEqual(writes,['cast','reel']);
  assert.equal(store.load().pending,null);
});

test('a queued local catch is cancelled after close, a lost scene, or a stale lock wait', async () => {
  for (const interruption of ['close', 'scene', 'timeout']) {
    const f = fixture();
    await hook(f);
    const release = f.holdLock();
    const {settlement} = await driveCatch(f);
    let closing;
    if (interruption === 'close') closing = f.adapter.close();
    else if (interruption === 'scene') f.invalidate();
    else f.clock.mono += 1501;
    release();
    const state = await settlement;
    await closing;
    assert.equal(state.status,'cancelled');
    assert.equal(state.committedFish,null);
    assert.equal(f.store.load().inventory.goldenCarp,0);
    assert.equal(f.store.load().pending,null);
    assert.deepEqual(f.writes,['cast','cancel']);
  }
});

test('old pending cannot be resumed, and another writer changing revision or pending cannot be overwritten', async () => {
  for (const change of ['revision', 'identity']) {
    const f = fixture();
    await hook(f);
    const reopened = createFarmFishingAdapter({
      store:f.store, isCurrent:() => true, monotonicNow:() => f.clock.mono, wallNow:() => f.clock.wall,
      withWriteLock:async operation => operation()
    });
    assert.equal((await reopened.dispatch({type:'cast'})).status,'existing-pending');
    assert.equal((await reopened.dispatch({type:'hook'})).phase,'ready');
    await reopened.close();
    assert.ok(f.store.load().pending);

    const release = f.holdLock();
    const {settlement} = await driveCatch(f);
    const before = f.store.load();
    const changed = change === 'revision'
      ? {...before,revision:before.revision + 1}
      : {...before,pending:{...before.pending,fish:'moonGoby'}};
    f.storage.setItem('couplefit-fishing-v1',JSON.stringify(changed));
    release();
    assert.equal((await settlement).status,'conflict');
    assert.deepEqual(f.store.load(),changed);
    assert.deepEqual(f.writes,['cast']);
  }
});

test('a missed bite cancels, and a failed reward write can only be cleaned up', async () => {
  const missed = fixture();
  await missed.adapter.dispatch({type:'cast'});
  missed.clock.mono += 6000;
  assert.equal((await missed.adapter.dispatch({type:'tick'})).phase,'escaped');
  assert.deepEqual(missed.writes,['cast','cancel']);

  const f = fixture();
  await hook(f);
  f.allowWrites(false);
  const {settlement} = await driveCatch(f);
  const failed = await settlement;
  assert.equal(failed.status,'error');
  assert.equal(failed.error.code,'STORAGE_WRITE');
  assert.equal(failed.committedFish,null);
  assert.ok(f.store.load().pending);
  f.allowWrites(true);
  await f.adapter.dispatch({type:'tick'});
  await f.adapter.dispatch({type:'cancel'});
  assert.deepEqual(f.writes,['cast','reel','cancel']);
  assert.equal(f.store.load().inventory.goldenCarp,0);
  assert.equal(f.store.load().pending,null);
});
