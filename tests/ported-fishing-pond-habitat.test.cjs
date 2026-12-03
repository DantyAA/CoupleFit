const {test} = require('node:test');
const assert = require('node:assert/strict');

let createPondHabitat, pondHabitatView, applyPondHabitatUpgrade;
let createFishPond, fishPondView, applyFishPondCommand, POND_CAPACITY, FISH;

test.before(async () => {
  ({createPondHabitat, pondHabitatView, applyPondHabitatUpgrade} =
    await import('../game/ported/fishing/pond-habitat.mjs'));
  ({createFishPond, fishPondView, applyFishPondCommand, POND_CAPACITY} =
    await import('../game/ported/fishing/pond-rules.mjs'));
  ({FISH} = await import('../game/fishing-store.mjs'));
});

const pondId = 'pond-1';
const fish = 'silverMinnow';
const day = number => ({year: 1, season: 'summer', day: number});
const catalog = Object.freeze({stone: {name: '石材'}, wood: {name: '木材'}});
const upgrades = [
  {capacity: 6, minAdults: 3, itemId: 'stone', quantity: 2},
  {capacity: 8, minAdults: 5, itemId: 'wood', quantity: 3},
];
const config = {upgrades};

function stockAdults(adults, id = pondId, stockCount = adults) {
  let state = {
    pond: createFishPond({id}),
    inventory: Object.fromEntries(Object.keys(FISH).map(id => [id, id === fish ? stockCount : 0])),
  };
  for (let i = 0; i < adults; i++) {
    state = applyFishPondCommand(state, {type: 'stock', fish}, {
      calendar: day(1), expectedRevision: state.pond.revision,
    });
  }
  return state;
}

function setup(adults, inventory = {stone: 5, wood: 8}) {
  return {pond: stockAdults(adults).pond, config, catalog, inventory, inventoryRevision: 4};
}

function confirm(state, {request = pondHabitatView(state).nextRequest?.request, ...revisions} = {}) {
  return applyPondHabitatUpgrade(state, {type: 'confirmUpgrade', request}, {
    calendar: day(4),
    expectedPondRevision: state.pond.revision,
    expectedRevision: state.habitat?.revision ?? 0,
    expectedInventoryRevision: state.inventoryRevision,
    ...revisions,
  });
}

test('an existing pond without upgrade configuration preserves the original capacity', () => {
  const {pond} = stockAdults(3);
  assert.deepEqual(createPondHabitat({pondId}), {
    schemaVersion: 1, pondId, revision: 0, stage: 0, capacity: POND_CAPACITY,
  });
  assert.deepEqual(pondHabitatView({pond}), {
    pondId, pondRevision: pond.revision, revision: 0, stage: 0, capacity: POND_CAPACITY, nextRequest: null,
  });
});

test('only explicit confirmation spends the quoted item and grants the next capacity', () => {
  const state = setup(3);
  Object.freeze(state.pond);
  Object.freeze(state.inventory);
  const preview = pondHabitatView(state);
  assert.equal(preview.capacity, POND_CAPACITY);
  assert.deepEqual(preview.nextRequest, {
    request: {pondId, stage: 1, ...upgrades[0]}, adults: 3, owned: 5, canConfirm: true,
  });
  assert.equal(state.inventory.stone, 5);

  const result = confirm(state, {request: preview.nextRequest.request});
  assert.deepEqual(result.habitat, {schemaVersion: 1, pondId, revision: 1, stage: 1, capacity: 6});
  assert.deepEqual(result.inventory, {stone: 3, wood: 8});
  assert.equal(state.inventory.stone, 5);
  assert.equal(state.pond.adults, 3);
  const updated = {...state, ...result, inventoryRevision: state.inventoryRevision + 1};
  assert.deepEqual(pondHabitatView(updated).nextRequest, {
    request: {pondId, stage: 2, ...upgrades[1]}, adults: 3, owned: 8, canConfirm: false,
  });
  assert.equal(pondHabitatView({...updated, config: undefined}).capacity, 6);
});

test('the confirmed habitat capacity admits a fifth adult and preserves a sixth slot for fry', () => {
  const stockCount = POND_CAPACITY + 2;
  const full = stockAdults(POND_CAPACITY, pondId, stockCount);
  const addFish = {type: 'stock', fish};
  const options = {calendar: day(4), expectedRevision: full.pond.revision};
  assert.throws(() => applyFishPondCommand(full, addFish, options), {code: 'POND_FULL'});
  for (const capacity of [POND_CAPACITY - 1, 4.5, '6', Infinity]) {
    assert.throws(() => fishPondView(full.pond, {calendar: day(4), capacity}), {code: 'INVALID_CAPACITY'});
    assert.throws(() => applyFishPondCommand(full, addFish, {...options, capacity}), {code: 'INVALID_CAPACITY'});
  }

  const beforeUpgrade = {...setup(0), pond: full.pond};
  const upgraded = confirm(beforeUpgrade);
  assert.deepEqual(upgraded.inventory, {stone: 3, wood: 8});
  const {capacity} = pondHabitatView({...beforeUpgrade, ...upgraded});
  const expanded = fishPondView(upgraded.pond, {calendar: day(4), capacity});
  assert.equal(expanded.availableSlots, 2);
  assert.equal(expanded.readyFish, null, 'granted space alone does not retroactively produce fish');
  assert.equal(fishPondView(upgraded.pond, {calendar: day(6), capacity}).readyFish, fish,
    'an expansion starts a cycle even without another pond action');
  let next = applyFishPondCommand({...full, pond:upgraded.pond}, addFish, {
    ...options, capacity, expectedRevision: upgraded.pond.revision,
  });
  assert.equal(next.pond.adults, 5);
  assert.equal(next.inventory[fish], stockCount - 5);
  assert.deepEqual(Object.keys(next.pond), Object.keys(full.pond));
  assert.throws(() => fishPondView(next.pond, {calendar: day(4)}), {code: 'INVALID_POND'});

  const ripe = fishPondView(next.pond, {calendar: day(6), capacity});
  assert.equal(ripe.readyFish, fish);
  assert.equal(ripe.usedSlots, 6);
  assert.equal(ripe.availableSlots, 0);
  assert.throws(() => applyFishPondCommand(next, addFish, {
    calendar: day(6), capacity, expectedRevision: next.pond.revision,
  }), {code: 'POND_FULL'});
  next = applyFishPondCommand(next, {type: 'collect'}, {
    calendar: day(6), capacity, expectedRevision: next.pond.revision,
  });
  next = applyFishPondCommand(next, {type: 'withdraw'}, {
    calendar: day(6), capacity, expectedRevision: next.pond.revision,
  });
  assert.deepEqual(next.inventory, {...full.inventory, [fish]: stockCount + 1 - next.pond.adults});
  assert.equal(next.pond.adults, POND_CAPACITY);
  assert.equal(fishPondView(next.pond, {calendar: day(6), capacity}).readyFish, null);
});

test('waiting fry do not count as adults toward habitat eligibility', () => {
  const original = stockAdults(3);
  const withdrawn = applyFishPondCommand(original, {type: 'withdraw'}, {
    calendar: day(3), expectedRevision: original.pond.revision,
  });
  assert.equal(withdrawn.pond.pendingFry, true);
  const state = {...setup(3), pond: withdrawn.pond};
  assert.equal(pondHabitatView(state).nextRequest.adults, 2);
  assert.equal(pondHabitatView(state).nextRequest.canConfirm, false);
  assert.throws(() => confirm(state), {code: 'POPULATION_REQUIRED'});
  assert.equal(state.inventory.stone, 5);
});

test('missing items, unrelated actions and changed quotes cannot spend inventory', () => {
  const state = setup(3, {wood: 8});
  const before = structuredClone(state);
  const request = pondHabitatView(state).nextRequest.request;
  assert.equal(pondHabitatView(state).nextRequest.owned, 0);
  assert.throws(() => confirm(state), {code: 'INSUFFICIENT_ITEMS'});
  for (const command of [{type: 'stock', fish}, {type: 'cancel'}, {type: 'confirmUpgrade'}]) {
    assert.throws(() => applyPondHabitatUpgrade(state, command), {code: 'INVALID_COMMAND'});
  }
  assert.throws(() => confirm({...state, config: {upgrades: [{...upgrades[0], quantity: 3}]}}, {request}),
    {code: 'REQUEST_CHANGED'});
  assert.deepEqual(state, before);
});

test('scope, revision and catalog validation reject stale or unregistered requests', () => {
  const state = setup(3);
  const request = pondHabitatView(state).nextRequest.request;
  assert.throws(() => confirm(state, {expectedPondRevision: 2}), {code: 'POND_REVISION_CONFLICT'});
  assert.throws(() => confirm(state, {expectedInventoryRevision: 3}), {code: 'INVENTORY_REVISION_CONFLICT'});
  assert.throws(() => confirm(state, {expectedRevision: 1}), {code: 'REVISION_CONFLICT'});
  assert.throws(() => confirm(state, {calendar: {year: 1, season: 'spring', day: 1}}), {code: 'INVALID_DAY'});
  assert.throws(() => pondHabitatView({...state, habitat: createPondHabitat({pondId: 'pond-2'})}),
    {code: 'HABITAT_SCOPE_MISMATCH'});
  assert.throws(() => confirm({...state, pond: stockAdults(3, 'pond-2').pond}, {request}),
    {code: 'REQUEST_CHANGED'});
  assert.throws(() => pondHabitatView({...state, catalog: {wood: catalog.wood}}), {code: 'UNKNOWN_ITEM'});
  assert.throws(() => pondHabitatView({...state, config: {upgrades: [{...upgrades[0], minAdults: 5}]}}),
    {code: 'INVALID_CONFIG'});
  const committed = {...state, ...confirm(state, {request}), inventoryRevision: 5};
  assert.throws(() => confirm(committed, {expectedRevision: 0, request}), {code: 'REVISION_CONFLICT'});
  assert.equal(committed.inventory.stone, 3);
});
