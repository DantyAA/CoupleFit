const {test} = require('node:test');
const assert = require('node:assert/strict');

let createFishTank, fishTankView, applyFishTankCommand, TANK_CAPACITY, FISH;

test.before(async () => {
  ({createFishTank, fishTankView, applyFishTankCommand, TANK_CAPACITY} =
    await import('../game/ported/fishing/fish-tank-rules.mjs'));
  ({FISH} = await import('../game/fishing-store.mjs'));
});

const homeId = 'main-cottage';
const furnitureId = 'interior-3';
const place = (slot, fish) => ({type: 'place', slot, fish});
const take = slot => ({type: 'take', slot});

function setup(counts = {}) {
  return {
    tank: createFishTank({homeId, furnitureId}),
    inventory: Object.fromEntries(Object.keys(FISH).map(fish => [fish, counts[fish] ?? 0])),
    inventoryRevision: 7,
  };
}

function transfer(state, command, overrides = {}) {
  const next = applyFishTankCommand(state, command, {
    homeId,
    furnitureId,
    expectedRevision: state.tank.revision,
    expectedInventoryRevision: state.inventoryRevision,
    ...overrides,
  });
  return {...next, inventoryRevision: state.inventoryRevision + 1};
}

test('three exact slots preserve each species through mixed display and return', () => {
  const original = setup({silverMinnow: 2, moonGoby: 1});
  Object.freeze(original.tank.slots);
  Object.freeze(original.tank);
  Object.freeze(original.inventory);
  let next = transfer(original, place(2, 'silverMinnow'));
  next = transfer(next, place(0, 'moonGoby'));
  next = transfer(next, place(1, 'silverMinnow'));
  const display = fishTankView(next.tank);
  assert.deepEqual(display, {
    homeId, furnitureId, revision: 3,
    slots: ['moonGoby', 'silverMinnow', 'silverMinnow'],
    capacity: TANK_CAPACITY, occupiedSlots: 3, availableSlots: 0,
  });
  assert.notStrictEqual(display.slots, next.tank.slots);
  assert.deepEqual(original.tank.slots, [null, null, null]);
  assert.equal(next.inventory.silverMinnow, 0);
  assert.equal(next.inventory.moonGoby, 0);

  next = transfer(next, take(1));
  assert.deepEqual(next.tank.slots, ['moonGoby', null, 'silverMinnow']);
  assert.equal(next.inventory.silverMinnow, 1);
  assert.equal(next.inventory.moonGoby, 0);
  next = transfer(next, take(0));
  next = transfer(next, take(2));
  assert.deepEqual(next.inventory, original.inventory);
  assert.equal(fishTankView(next.tank).availableSlots, 3);
  assert.equal(next.tank.revision, 6);
});

test('even a matching revision cannot target another home or another tank', () => {
  const state = setup({silverMinnow: 1});
  assert.throws(() => transfer(state, place(0, 'silverMinnow'), {homeId: 'other-cottage'}),
    {code: 'TANK_SCOPE_MISMATCH'});
  assert.throws(() => transfer(state, place(0, 'silverMinnow'), {furnitureId: 'interior-4'}),
    {code: 'TANK_SCOPE_MISMATCH'});
  assert.throws(() => transfer(state, place(0, 'silverMinnow'), {furnitureId: undefined}),
    {code: 'TANK_SCOPE_MISMATCH'});
  assert.equal(state.inventory.silverMinnow, 1);
  assert.equal(state.tank.revision, 0);
});

test('stale revisions on either side cannot transfer a fish', () => {
  const original = setup({silverMinnow: 1, starlightEel: 1});
  const placed = transfer(original, place(1, 'silverMinnow'));
  assert.throws(() => transfer(placed, take(1), {expectedRevision: original.tank.revision}),
    {code: 'REVISION_CONFLICT'});
  assert.throws(() => transfer(placed, place(2, 'starlightEel'), {expectedInventoryRevision: original.inventoryRevision}),
    {code: 'INVENTORY_REVISION_CONFLICT'});
  assert.deepEqual(placed.tank.slots, [null, 'silverMinnow', null]);
  assert.equal(placed.inventory.starlightEel, 1);
});

test('invalid slots, missing stock, occupied slots and overflow preserve both snapshots', () => {
  const state = transfer(setup({reedPerch: 1, goldenCarp: 1}), place(1, 'reedPerch'));
  state.inventory.reedPerch = Number.MAX_SAFE_INTEGER;
  const before = structuredClone(state);
  Object.freeze(state.tank.slots);
  Object.freeze(state.tank);
  Object.freeze(state.inventory);
  assert.throws(() => transfer(state, take(1)), {code: 'INVENTORY_LIMIT'});
  assert.throws(() => transfer(state, take(0)), {code: 'EMPTY_SLOT'});
  assert.throws(() => transfer(state, place(1, 'goldenCarp')), {code: 'SLOT_OCCUPIED'});
  assert.throws(() => transfer(state, place(0, 'blossomDace')), {code: 'NO_FISH'});
  for (const command of [
    place(-1, 'goldenCarp'), place(3, 'goldenCarp'), place('0', 'goldenCarp'),
    place(0, 'unknownFish'), {...take(1), fish: 'goldenCarp'}, {type: 'collect', slot: 1},
  ]) {
    assert.throws(() => transfer(state, command), {code: 'INVALID_COMMAND'});
  }
  assert.deepEqual(state, before);
});

test('reads and transfers reject malformed slot and fish inventory snapshots', () => {
  const state = setup({silverMinnow: 1});
  const sparse = Array(TANK_CAPACITY);
  sparse[0] = null;
  assert.throws(() => fishTankView({...state.tank, slots: sparse}), {code: 'INVALID_TANK'});
  assert.throws(() => fishTankView({...state.tank, schemaVersion: 2}), {code: 'INVALID_TANK'});
  assert.throws(() => fishTankView({...state.tank, slots: [null, null, 'snowFish'], revision: 1}),
    {code: 'INVALID_TANK'});
  assert.throws(() => transfer({...state, inventory: {silverMinnow: 1}}, place(0, 'silverMinnow')),
    {code: 'INVALID_INVENTORY'});
  assert.throws(() => transfer({...state, inventoryRevision: Number.MAX_SAFE_INTEGER}, place(0, 'silverMinnow')),
    {code: 'REVISION_LIMIT'});
});
