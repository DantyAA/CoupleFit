const assert = require('node:assert/strict');
const test = require('node:test');

const occupancyModule = import('../game/ported/fishing/fish-tank-occupancy.mjs');

test('an existing three-slot view counts each held fish and does not grant new categories', async () => {
  const {createFishTankOccupancy} = await occupancyModule;
  const {createFishTank,fishTankView} = await import('../game/ported/fishing/fish-tank-rules.mjs');
  const tank = createFishTank({homeId:'home',furnitureId:'tank'});
  const contents = Object.freeze(fishTankView({...tank,revision:2,slots:['goldenCarp',null,'silverMinnow']}).slots);
  const catalog = {'test-decoration':'decoration'};
  const occupancy = createFishTankOccupancy({contents,catalog});
  assert.deepEqual(occupancy.categories,[
    {category:'fish',capacity:3,occupied:2,available:1},
    {category:'bottom',capacity:0,occupied:0,available:0},
    {category:'decoration',capacity:0,occupied:0,available:0}
  ]);
  assert.deepEqual(occupancy.canPlace('moonGoby'),{ok:true,category:'fish'});
  assert.deepEqual(occupancy.canPlace('test-decoration'),{ok:false,reason:'CATEGORY_FULL',category:'decoration'});
  assert.deepEqual(contents,['goldenCarp',null,'silverMinnow']);
});

test('the approved categories reserve separate space and mixed fish count by actual item', async () => {
  const {createFishTankOccupancy} = await occupancyModule;
  const capacity = {fish:2,bottom:1,decoration:2};
  // These IDs are synthetic host registrations, never game inventory entries.
  const catalog = {'test-bottom':'bottom','test-decoration':'decoration'};
  const contents = ['goldenCarp','silverMinnow','test-bottom','test-decoration',null];
  const occupancy = createFishTankOccupancy({contents,capacity,catalog});
  assert.deepEqual(occupancy.categories,[
    {category:'fish',capacity:2,occupied:2,available:0},
    {category:'bottom',capacity:1,occupied:1,available:0},
    {category:'decoration',capacity:2,occupied:1,available:1}
  ]);
  assert.deepEqual(occupancy.canPlace('reedPerch'),{ok:false,reason:'CATEGORY_FULL',category:'fish'});
  assert.deepEqual(occupancy.canPlace('test-bottom'),{ok:false,reason:'CATEGORY_FULL',category:'bottom'});
  assert.deepEqual(occupancy.canPlace('test-decoration'),{ok:true,category:'decoration'});
  assert.equal(createFishTankOccupancy({contents:['silverMinnow','silverMinnow'],capacity}).categories[0].occupied,2);
});

test('unregistered items, invalid category definitions and overfilled snapshots are rejected', async () => {
  const {createFishTankOccupancy} = await occupancyModule;
  const contents = [];
  const occupancy = createFishTankOccupancy({contents, catalog:Object.create({'test-inherited':'bottom'})});
  for (const id of ['test-inherited','wooden_cup','not-a-fish',null]) {
    assert.deepEqual(occupancy.canPlace(id),{ok:false,reason:'UNKNOWN_ITEM'});
  }
  assert.throws(() => createFishTankOccupancy({contents,catalog:{newItem:'other'}}),{code:'INVALID_CATALOG'});
  assert.throws(() => createFishTankOccupancy({contents,catalog:{newFish:'fish'}}),{code:'INVALID_CATALOG'});
  assert.throws(() => createFishTankOccupancy({contents,catalog:{silverMinnow:'bottom'}}),{code:'INVALID_CATALOG'});
  assert.throws(() => createFishTankOccupancy({contents,capacity:{fish:2,bottom:1,other:2}}),{code:'INVALID_CAPACITY'});
  assert.throws(() => createFishTankOccupancy({contents:['test-unregistered']}),{code:'UNKNOWN_ITEM'});
  assert.throws(() => createFishTankOccupancy({contents:['test-bottom'],catalog:{'test-bottom':'bottom'}}),{code:'CAPACITY_EXCEEDED'});
});
