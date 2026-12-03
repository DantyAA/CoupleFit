const {test} = require('node:test');
const assert = require('node:assert/strict');

test('registered pond roe enables the original adult thresholds, odds and yields', async () => {
  const {POND_ROE_ITEM_ID, pondProductionRulesFor} = await import('../game/ported/fishing/pond-production-data.mjs');
  const {createPondProduction, advancePondProduction} = await import('../game/ported/fishing/pond-production.mjs');
  const calendar = {year:1,season:'spring',day:1};
  const catalog = {[POND_ROE_ITEM_ID]:{name:'鱼卵'}};
  assert.equal(POND_ROE_ITEM_ID,'pond_roe');
  assert.deepEqual(pondProductionRulesFor({}),[]);
  assert.deepEqual(pondProductionRulesFor({pond_roe:null}),[]);
  assert.deepEqual(pondProductionRulesFor(Object.create(catalog)),[]);

  const rules = pondProductionRulesFor(catalog);
  assert.deepEqual(rules.map(({species,minAdults,chance,minQuantity,maxQuantity}) =>
    [species,minAdults,chance,minQuantity,maxQuantity]),[
    ['silverMinnow',2,0.44,1,2],
    ['goldenCarp',3,0.31,2,3],
  ]);
  function produce(species, adults, rollForDay) {
    const pond = {id:'pond-1',revision:1,species,adults};
    const state = createPondProduction({pondId:pond.id});
    return advancePondProduction({state,pond,catalog,rules,rollForDay},
      {calendar,expectedRevision:0,expectedPondRevision:1}).pending;
  }
  assert.deepEqual(produce('silverMinnow',2,() => 0.30),{itemId:'pond_roe',quantity:2,producedDay:0});
  assert.equal(produce('silverMinnow',2,() => 0.44),null);
  assert.equal(produce('goldenCarp',2),null);
  assert.deepEqual(produce('goldenCarp',3,() => 0.01),{itemId:'pond_roe',quantity:2,producedDay:0});
});
