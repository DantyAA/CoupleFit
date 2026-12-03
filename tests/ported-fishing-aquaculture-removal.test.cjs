const {test} = require('node:test');
const assert = require('node:assert/strict');

let checkAquacultureRemoval, createFishPond, applyFishPondCommand, fishPondView;
let createPondProduction, advancePondProduction, applyPondProductionCommand;
let createFishTank, applyFishTankCommand, fishTankView, createFishTankOccupancy, FISH;

test.before(async () => {
  ({checkAquacultureRemoval} = await import('../game/ported/fishing/aquaculture-removal.mjs'));
  ({createFishPond, applyFishPondCommand, fishPondView} = await import('../game/ported/fishing/pond-rules.mjs'));
  ({createPondProduction, advancePondProduction, applyPondProductionCommand} =
    await import('../game/ported/fishing/pond-production.mjs'));
  ({createFishTank, applyFishTankCommand, fishTankView} = await import('../game/ported/fishing/fish-tank-rules.mjs'));
  ({createFishTankOccupancy} = await import('../game/ported/fishing/fish-tank-occupancy.mjs'));
  ({FISH} = await import('../game/fishing-store.mjs'));
});

const pondTarget = {kind: 'pond', pondId: 'east-pond'};
const tankTarget = {kind: 'tank', homeId: 'cottage', furnitureId: 'tank-1'};
const silverMinnow = 'silverMinnow';
const spring = day => ({year: 1, season: 'spring', day});
const rack = () => Object.fromEntries(Object.keys(FISH).map(fish => [fish, fish === silverMinnow ? 2 : 0]));

test('empty pond removal requires returning every adult, the ready fry and the independent product', () => {
  let stock = {pond: createFishPond({id: pondTarget.pondId}), inventory: rack()};
  let production = createPondProduction(pondTarget);
  function request(calendar) {
    return {
      target: pondTarget,
      snapshot: {facilityRevision: 4, pond: fishPondView(stock.pond, {calendar}), production},
      expectedFacilityRevision: 4,
      expectedRevision: stock.pond.revision,
      expectedProductionRevision: production.revision,
    };
  }
  function transfer(type, calendar) {
    const command = type === 'stock' ? {type, fish: silverMinnow} : {type};
    stock = applyFishPondCommand(stock, command, {calendar, expectedRevision: stock.pond.revision});
  }

  assert.deepEqual(checkAquacultureRemoval(request(spring(1))), {ok: true});
  transfer('stock', spring(1));
  transfer('stock', spring(1));
  assert.deepEqual(checkAquacultureRemoval(request(spring(1))), {ok: false, code: 'POND_OCCUPIED'});

  const calendar = spring(4);
  const catalog = {pebble_ornament: {}};
  const rule = {species: silverMinnow, minAdults: 2, itemId: 'pebble_ornament', chance: 1, minQuantity: 1, maxQuantity: 1};
  const context = () => ({state: production, pond: request(calendar).snapshot.pond, catalog});
  const options = () => ({calendar, expectedRevision: production.revision, expectedPondRevision: stock.pond.revision});
  production = advancePondProduction({...context(), rules: [rule], rollForDay: () => 0}, options());
  transfer('withdraw', calendar);
  transfer('withdraw', calendar);
  assert.equal(stock.pond.adults, 0);
  assert.equal(request(calendar).snapshot.pond.readyFish, silverMinnow);
  assert.deepEqual(checkAquacultureRemoval(request(calendar)), {ok: false, code: 'POND_OCCUPIED'});

  transfer('collect', calendar);
  assert.deepEqual(checkAquacultureRemoval(request(calendar)), {ok: false, code: 'POND_PRODUCE_PENDING'});
  production = applyPondProductionCommand({
    ...context(), inventory: {}, inventoryRevision: 0, canAdd: () => true,
  }, {type: 'collect'}, {...options(), expectedInventoryRevision: 0}).state;
  assert.deepEqual(checkAquacultureRemoval(request(calendar)), {ok: true});

  const current = request(calendar);
  assert.equal(checkAquacultureRemoval({...current, expectedProductionRevision: 1}).code, 'REVISION_CONFLICT');
  assert.equal(checkAquacultureRemoval({...current, target: {...pondTarget, pondId: 'west-pond'}}).code, 'TARGET_CHANGED');
  assert.equal(checkAquacultureRemoval({...current, snapshot: {...current.snapshot, production: null}}).code,
    'OCCUPANCY_UNKNOWN');
});

test('tank removal checks both IDs, the current revision and every real content category', () => {
  const tank = createFishTank(tankTarget);
  function request(record, extra = []) {
    return {
      target: tankTarget,
      snapshot: {
        facilityRevision: 7,
        tank: fishTankView(record),
        tankOccupancy: createFishTankOccupancy({
          contents: [...record.slots, ...extra],
          capacity: {fish: 3, bottom: 1, decoration: 1},
          catalog: {riverPebble: 'bottom', paperBoat: 'decoration'},
        }),
      },
      expectedFacilityRevision: 7,
      expectedRevision: record.revision,
    };
  }
  const empty = request(tank);
  assert.deepEqual(checkAquacultureRemoval(empty), {ok: true});
  const populated = applyFishTankCommand({tank, inventory: rack(), inventoryRevision: 2},
    {type: 'place', slot: 0, fish: silverMinnow}, {...tankTarget, expectedRevision: 0, expectedInventoryRevision: 2});
  for (const occupied of [request(populated.tank), request(tank, ['riverPebble']), request(tank, ['paperBoat'])]) {
    assert.deepEqual(checkAquacultureRemoval(occupied), {ok: false, code: 'TANK_OCCUPIED'});
  }
  for (const change of [{homeId: 'other-cottage'}, {furnitureId: 'tank-2'}]) {
    assert.equal(checkAquacultureRemoval({...empty, target: {...tankTarget, ...change}}).code, 'TARGET_CHANGED');
  }
  assert.equal(checkAquacultureRemoval({...empty, expectedRevision: 1}).code, 'REVISION_CONFLICT');
  assert.equal(checkAquacultureRemoval({...empty, expectedFacilityRevision: 6}).code, 'REVISION_CONFLICT');
  assert.equal(checkAquacultureRemoval({...empty, snapshot: {...empty.snapshot, tankOccupancy: null}}).code,
    'OCCUPANCY_UNKNOWN');
});
