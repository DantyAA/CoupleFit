const {test} = require('node:test');
const assert = require('node:assert/strict');

let createAquacultureCommands, createFishPond, applyFishPondCommand, expandFishPondCapacity, createFishTank, FISH;

test.before(async () => {
  ({createAquacultureCommands} = await import('../game/ported/fishing/aquaculture-commands.mjs'));
  ({createFishPond, applyFishPondCommand, expandFishPondCapacity} = await import('../game/ported/fishing/pond-rules.mjs'));
  ({createFishTank} = await import('../game/ported/fishing/fish-tank-rules.mjs'));
  ({FISH} = await import('../game/fishing-store.mjs'));
});

const pondTarget = {kind: 'pond', pondId: 'pond-1'};
const tankTarget = {kind: 'tank', homeId: 'main-cottage', furnitureId: 'interior-3'};
const fish = 'silverMinnow';

function fixture({
  commitMode = 'success', authorize = () => true, closeOnCommit = false,
  pondAdults = 0, pondAccess, savedPondAccess,
} = {}) {
  let saved = {
    facilityRevision: 5,
    inventoryRevision: 8,
    inventory: Object.fromEntries(Object.keys(FISH).map(id => [id, id === fish ? 3 + pondAdults : 0])),
    pond: createFishPond({id: pondTarget.pondId}),
    calendar: {year: 1, season: 'spring', day: 1},
    tank: createFishTank(tankTarget),
    ...pondAccess,
  };
  for (let count = 0; count < pondAdults; count++) {
    Object.assign(saved, applyFishPondCommand(saved, {type: 'stock', fish}, {
      calendar: saved.calendar, expectedRevision: saved.pond.revision,
    }));
  }
  if (saved.pondCapacity > 4 && Number.isSafeInteger(saved.habitatRevision)) {
    saved.pond = expandFishPondCapacity(saved.pond, {
      calendar: saved.calendar, capacity: 4, nextCapacity: saved.pondCapacity,
    });
  }
  let lifecycle = 1;
  let locked = false;
  let gate;
  const events = [];
  const api = createAquacultureCommands({
    async withWriteLock(operation) {
      if (gate) await gate;
      assert.equal(locked, false);
      locked = true;
      try {
        return operation();
      } finally {
        locked = false;
      }
    },
    isCurrent: (_target, token) => token === lifecycle,
    authorize,
    read() {
      assert.equal(locked, true);
      events.push('read');
      return structuredClone(saved);
    },
    commit({before, next}) {
      assert.equal(locked, true);
      assert.deepEqual(before, saved);
      events.push('write');
      if (commitMode === 'throw') throw Object.assign(Error('disk full'), {code: 'STORAGE_WRITE'});
      if (commitMode === 'no-op') return true;
      if (commitMode === 'reject') return false;
      saved = {...saved, ...structuredClone(next),
        inventoryRevision: saved.inventoryRevision + 1, facilityRevision: saved.facilityRevision + 1,
        ...savedPondAccess};
      if (closeOnCommit) lifecycle++;
      return true;
    },
  });

  return {
    api,
    events,
    saved: () => structuredClone(saved),
    close: () => { lifecycle++; },
    waitForLock() {
      let release;
      gate = new Promise(resolve => { release = resolve; });
      return release;
    },
    request(target = pondTarget, overrides = {}) {
      const command = target.kind === 'pond' ? {type: 'stock', fish} : {type: 'place', slot: 2, fish};
      return {
        target, lifecycle, command,
        expectedFacilityRevision: saved.facilityRevision,
        expectedInventoryRevision: saved.inventoryRevision,
        expectedRevision: saved[target.kind].revision,
        ...overrides,
      };
    },
  };
}

test('each facility transfers from the same rack in one locked write and returns the verified view', async () => {
  const host = fixture();
  const pond = await host.api.execute(host.request());
  assert.equal(pond.pond.adults, 1);
  assert.equal(pond.inventory[fish], 2);
  assert.equal(pond.inventoryRevision, 9);
  assert.equal(pond.facilityRevision, 6);
  assert.deepEqual(host.events, ['read', 'write', 'read']);

  const tank = await host.api.execute(host.request(tankTarget));
  assert.deepEqual(tank.tank.slots, [null, null, fish]);
  assert.equal(tank.inventory[fish], 1);
  assert.equal(tank.inventoryRevision, 10);
  tank.inventory[fish] = 99;
  tank.tank.slots[2] = null;
  assert.equal(host.saved().inventory[fish], 1);
  assert.equal(host.saved().tank.slots[2], fish);
  assert.deepEqual(host.events, ['read', 'write', 'read', 'read', 'write', 'read']);
});

test('target, authorization and all three stale revisions are checked before writing', async () => {
  const host = fixture();
  const before = host.saved();
  for (const [request, code] of [
    [host.request({...pondTarget, pondId: 'other-pond'}), 'TARGET_CHANGED'],
    [host.request({...tankTarget, homeId: 'other-home'}), 'TARGET_CHANGED'],
    [host.request({...tankTarget, furnitureId: 'interior-4'}), 'TARGET_CHANGED'],
    [host.request(pondTarget, {expectedFacilityRevision: 4}), 'FACILITY_REVISION_CONFLICT'],
    [host.request(pondTarget, {expectedInventoryRevision: 7}), 'INVENTORY_REVISION_CONFLICT'],
    [host.request(tankTarget, {expectedRevision: 1}), 'REVISION_CONFLICT'],
  ]) {
    await assert.rejects(host.api.execute(request), {code});
  }
  assert.deepEqual(host.saved(), before);
  assert.equal(host.events.includes('write'), false);

  const denied = fixture({authorize: () => false});
  await assert.rejects(denied.api.execute(denied.request()), {code: 'NOT_AUTHORIZED'});
  assert.deepEqual(denied.events, ['read']);
});

test('only the locked host capacity and matching habitat revision allow a fifth fish', async () => {
  const host = fixture({pondAdults: 4, pondAccess: {pondCapacity: 6, habitatRevision: 2}});
  const before = host.saved();
  for (const request of [host.request(), host.request(pondTarget, {expectedHabitatRevision: 1})]) {
    await assert.rejects(host.api.execute(request), {code: 'HABITAT_REVISION_CONFLICT'});
  }
  assert.deepEqual(host.saved(), before);
  assert.deepEqual(host.events, ['read', 'read']);

  const view = await host.api.execute(host.request(pondTarget, {expectedHabitatRevision: 2}));
  assert.equal(view.pond.adults, 5);
  assert.equal(view.pond.capacity, 6);
  assert.equal(view.habitatRevision, 2);
  assert.equal(view.inventory[fish], 2);
  assert.deepEqual(host.events.slice(2), ['read', 'write', 'read']);

  const legacy = fixture({pondAdults: 4});
  const legacyBefore = legacy.saved();
  await assert.rejects(legacy.api.execute(legacy.request(pondTarget, {pondCapacity: 6})), {code: 'POND_FULL'});
  assert.deepEqual(legacy.saved(), legacyBefore);
  assert.deepEqual(legacy.events, ['read']);
});

test('missing habitat authorization or a changed post-write habitat cannot report success', async () => {
  const incomplete = fixture({pondAccess: {pondCapacity: 6}});
  await assert.rejects(incomplete.api.execute(incomplete.request()), {code: 'INVALID_SNAPSHOT'});
  assert.deepEqual(incomplete.events, ['read']);

  for (const savedPondAccess of [{pondCapacity: 7}, {habitatRevision: 3}]) {
    const host = fixture({pondAdults: 4, pondAccess: {pondCapacity: 6, habitatRevision: 2}, savedPondAccess});
    await assert.rejects(host.api.execute(host.request(pondTarget, {expectedHabitatRevision: 2})),
      {code: 'WRITE_UNCONFIRMED'});
    assert.deepEqual(host.events, ['read', 'write', 'read']);
  }
});

test('explicit cancellation and a changed lifecycle while waiting for the lock avoid all writes', async () => {
  const host = fixture();
  const release = host.waitForLock();
  const controller = new AbortController();
  const before = host.saved();
  const cancelled = assert.rejects(host.api.execute(host.request(pondTarget, {signal: controller.signal})),
    {code: 'OPERATION_CANCELLED'});
  controller.abort();
  release();
  await cancelled;

  const unlock = host.waitForLock();
  const interrupted = assert.rejects(host.api.execute(host.request(tankTarget)),
    {code: 'OPERATION_CANCELLED'});
  host.close();
  unlock();
  await interrupted;
  assert.deepEqual(host.events, []);
  assert.deepEqual(host.saved(), before);
});

test('a failed write or false-positive acknowledgement cannot return a predicted transfer', async () => {
  for (const [commitMode, code, events] of [
    ['throw', 'STORAGE_WRITE', ['read', 'write']],
    ['reject', 'WRITE_UNCONFIRMED', ['read', 'write']],
    ['no-op', 'WRITE_UNCONFIRMED', ['read', 'write', 'read']],
  ]) {
    const host = fixture({commitMode});
    const before = host.saved();
    await assert.rejects(host.api.execute(host.request()), {code});
    assert.deepEqual(host.events, events);
    assert.deepEqual(host.saved(), before);
  }
});

test('a closed view receives no success after a confirmed write and the old action cannot replay', async () => {
  const host = fixture({closeOnCommit: true});
  const request = host.request();
  await assert.rejects(host.api.execute(request), {code: 'OPERATION_CANCELLED'});
  assert.deepEqual(host.events, ['read', 'write', 'read']);
  assert.equal(host.saved().inventory[fish], 2);
  assert.equal(host.saved().pond.adults, 1);
  await assert.rejects(host.api.execute({...request, lifecycle: host.request().lifecycle}),
    {code: 'FACILITY_REVISION_CONFLICT'});
  assert.equal(host.events.filter(event => event === 'write').length, 1);
});
