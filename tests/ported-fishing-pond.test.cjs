const {test} = require('node:test');
const assert = require('node:assert/strict');

let createFishPond, fishPondView, applyFishPondCommand, POND_CAPACITY, FISH;

test.before(async () => {
  ({createFishPond, fishPondView, applyFishPondCommand, POND_CAPACITY} =
    await import('../game/ported/fishing/pond-rules.mjs'));
  ({FISH} = await import('../game/fishing-store.mjs'));
});

const date = (season, day, year = 1) => ({year, season, day});
const stock = (fish = 'silverMinnow') => ({type: 'stock', fish});
const takeAdult = {type: 'withdraw'};
const collectFry = {type: 'collect'};

function initialInventory(counts = {}) {
  return Object.fromEntries(Object.keys(FISH).map(fish => [fish, counts[fish] ?? 0]));
}

function emptyPond(counts) {
  return {pond: createFishPond({id: 'building-pond-1'}), inventory: initialInventory(counts)};
}

function apply(snapshot, command, calendar, expectedRevision = snapshot.pond.revision) {
  return applyFishPondCommand(snapshot, command, {calendar, expectedRevision});
}

function populate(count, calendar, stockCount = count) {
  let next = emptyPond({silverMinnow: stockCount, goldenCarp: 1});
  for (let i = 0; i < count; i++) next = apply(next, stock(), calendar);
  return next;
}

test('stocking and withdrawing real fish conserve counts and reject mixed species', () => {
  const calendar = date('spring', 1);
  const original = emptyPond({silverMinnow: 1, goldenCarp: 1});
  Object.freeze(original.pond);
  Object.freeze(original.inventory);
  const stocked = apply(original, stock(), calendar);
  assert.equal(stocked.pond.adults, 1);
  assert.equal(stocked.inventory.silverMinnow, 0);
  assert.equal(original.inventory.silverMinnow, 1);
  assert.equal(original.pond.adults, 0);
  assert.throws(() => apply(stocked, stock('goldenCarp'), calendar), {code: 'SPECIES_MISMATCH'});
  assert.throws(() => apply(stocked, stock(), calendar), {code: 'NO_FISH'});
  assert.equal(fishPondView(stocked.pond, {calendar: date('autumn', 1)}).readyFish, null);

  const withdrawn = apply(stocked, takeAdult, calendar);
  assert.deepEqual(withdrawn.inventory, original.inventory);
  assert.equal(withdrawn.pond.species, null);
  assert.equal(withdrawn.pond.adults, 0);
  assert.equal(withdrawn.pond.revision, 2);
  assert.equal(apply(withdrawn, stock('goldenCarp'), calendar).pond.species, 'goldenCarp');
  assert.throws(() => apply(withdrawn, takeAdult, calendar), {code: 'NO_ADULT'});
});

test('growth uses actual days across seasons and across winter into the next year', () => {
  const summer = populate(2, date('spring', 27));
  assert.equal(fishPondView(summer.pond, {calendar: date('spring', 27)}).growthPoints, 0);
  assert.equal(fishPondView(summer.pond, {calendar: date('spring', 28)}).growthPoints, 2);
  assert.equal(fishPondView(summer.pond, {calendar: date('summer', 1)}).growthPoints, 5);
  assert.throws(() => apply(summer, collectFry, date('summer', 1)), {code: 'NOT_READY'});
  assert.equal(fishPondView(summer.pond, {calendar: date('summer', 2)}).readyFish, 'silverMinnow');

  const winter = populate(2, date('winter', 26));
  assert.equal(fishPondView(winter.pond, {calendar: date('winter', 28)}).growthPoints, 2);
  assert.equal(fishPondView(winter.pond, {calendar: date('spring', 1, 2)}).growthPoints, 4);
  assert.equal(fishPondView(winter.pond, {calendar: date('spring', 2, 2)}).readyFish, 'silverMinnow');
  assert.equal(winter.pond.pendingFry, false, 'inspection does not persist results');
});

test('adult capacity limits growth, while a mature fry reserves exactly one slot', () => {
  const day1 = date('summer', 1);
  const adultsFull = populate(POND_CAPACITY, day1, POND_CAPACITY + 1);
  const day3 = date('summer', 3);
  assert.equal(fishPondView(adultsFull.pond, {calendar: day3}).growthPoints, 0);
  assert.throws(() => apply(adultsFull, stock(), day3), {code: 'POND_FULL'});
  const open = apply(adultsFull, takeAdult, day3);
  assert.equal(fishPondView(open.pond, {calendar: day3}).growthPoints, 0);
  assert.equal(fishPondView(open.pond, {calendar: date('summer', 4)}).growthPoints, 3);

  let adultsAndFry = populate(POND_CAPACITY - 1, day1, POND_CAPACITY);
  const ripe = fishPondView(adultsAndFry.pond, {calendar: day3});
  assert.equal(ripe.readyFish, 'silverMinnow');
  assert.equal(ripe.usedSlots, POND_CAPACITY);
  assert.equal(ripe.availableSlots, 0);
  assert.throws(() => apply(adultsAndFry, stock(), day3), {code: 'POND_FULL'});

  for (let i = 0; i < POND_CAPACITY - 1; i++) adultsAndFry = apply(adultsAndFry, takeAdult, day3);
  assert.equal(adultsAndFry.pond.adults, 0);
  assert.equal(adultsAndFry.inventory.silverMinnow, POND_CAPACITY);
  assert.equal(fishPondView(adultsAndFry.pond, {calendar: day3}).usedSlots, 1);
  assert.throws(() => apply(adultsAndFry, stock('goldenCarp'), day3), {code: 'SPECIES_MISMATCH'});
  const collected = apply(adultsAndFry, collectFry, day3);
  assert.equal(collected.pond.species, null);
  assert.equal(collected.inventory.silverMinnow, POND_CAPACITY + 1);
  assert.equal(fishPondView(collected.pond, {calendar: day3}).usedSlots, 0);
});

test('years elapsed do not accumulate payouts and the same chance cannot be collected twice', () => {
  const before = populate(2, date('winter', 1));
  const later = date('summer', 13, 99999);
  const collected = apply(before, collectFry, later);
  assert.equal(collected.inventory.silverMinnow, 1);
  assert.equal(collected.pond.adults, 2);
  assert.throws(() => apply(collected, collectFry, later, before.pond.revision), {code: 'REVISION_CONFLICT'});
  assert.throws(() => apply(collected, collectFry, later), {code: 'NOT_READY'});
  assert.equal(fishPondView(collected.pond, {calendar: later}).readyFish, null);
});

test('stale dates, invalid commands and failed credits leave the entire input intact', () => {
  const calendar = date('summer', 3);
  const before = populate(2, date('summer', 1));
  before.inventory.silverMinnow = Number.MAX_SAFE_INTEGER;
  const original = structuredClone(before);
  Object.freeze(before.pond);
  Object.freeze(before.inventory);
  assert.throws(() => apply(before, collectFry, calendar), {code: 'INVENTORY_LIMIT'});
  assert.throws(() => apply(before, takeAdult, calendar), {code: 'INVENTORY_LIMIT'});
  assert.throws(() => apply(before, stock(), date('spring', 28)), {code: 'INVALID_DAY'});
  assert.throws(() => apply(before, {type: 'cancel'}, calendar), {code: 'INVALID_COMMAND'});
  assert.throws(() => apply(before, {type: 'stock', fish: ['silverMinnow']}, calendar), {code: 'INVALID_COMMAND'});
  assert.deepEqual(before, original);
  assert.equal(fishPondView(before.pond, {calendar}).readyFish, 'silverMinnow');
});
