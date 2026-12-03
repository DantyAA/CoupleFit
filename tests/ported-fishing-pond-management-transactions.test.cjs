const {test} = require('node:test');
const assert = require('node:assert/strict');

let createPondManagementTransactions, createFishPond, applyFishPondCommand;
let createPondHabitat, pondHabitatView, createPondProduction, advancePondProduction, projectPondPanel, FISH;
test.before(async () => {
  ({createPondManagementTransactions} = await import('../game/ported/fishing/pond-management-transactions.mjs'));
  ({createFishPond, applyFishPondCommand} = await import('../game/ported/fishing/pond-rules.mjs'));
  ({createPondHabitat, pondHabitatView} = await import('../game/ported/fishing/pond-habitat.mjs'));
  ({createPondProduction, advancePondProduction} = await import('../game/ported/fishing/pond-production.mjs'));
  ({projectPondPanel} = await import('../game/ported/fishing/pond-panel-state.mjs'));
  ({FISH} = await import('../game/fishing-store.mjs'));
});

const pondId = 'built-pond-7';
const fish = 'silverMinnow';
const calendar = {year:1, season:'summer', day:2};

function fixture({commitMode = 'success', allowCollect = true} = {}) {
  let fishStock = {pond:createFishPond({id:pondId}), inventory:Object.fromEntries(Object.keys(FISH).map(id => [id,id === fish ? 4 : 0]))};
  for (let i = 0; i < 4; i++) {
    fishStock = applyFishPondCommand(fishStock, {type:'stock',fish}, {calendar,expectedRevision:i});
  }
  const {pond} = fishStock;
  const catalog = {pond_roe:{name:'鱼卵'}};
  const production = advancePondProduction({
    state:createPondProduction({pondId}), pond, catalog, rollForDay:() => .1,
    rules:[{species:fish,minAdults:2,chance:.5,itemId:'pond_roe',minQuantity:1,maxQuantity:1}],
  }, {calendar,expectedRevision:0,expectedPondRevision:pond.revision});
  let saved = {pond, production, calendar, facilityRevision:8, inventory:fishStock.inventory,
    inventoryRevision:fishStock.pond.revision, habitat:createPondHabitat({pondId}),
    habitatConfig:{upgrades:[{capacity:6,minAdults:4,itemId:'stone',quantity:2}]},
    materials:{catalog:{stone:{name:'石材'}},counts:{stone:7},revision:31},
    products:{catalog,counts:{pond_roe:2},revision:9}};
  let locked = false;
  let gate;
  const events = [];
  const api = createPondManagementTransactions({
    async withWriteLock(operation) {
      if (gate) await gate;
      locked = true;
      try { return operation(); }
      finally { locked = false; }
    },
    isCurrent: (target, version) => target === pondId && version === 2,
    authorize: (target, before) => target === before.pond.id,
    read() {
      assert.equal(locked,true);
      events.push('read');
      const value = structuredClone(saved);
      value.products.canAdd = () => allowCollect;
      return value;
    },
    commit({type, next}) {
      assert.equal(locked,true);
      events.push(type);
      if (commitMode === 'fail') throw Error('capacity write failed');
      if (commitMode === 'skip') return true;
      if (type === 'confirmUpgrade') {
        saved = {...saved, pond:next.pond, habitat:next.habitat,
          materials:{...saved.materials, counts:next.counts, revision:next.inventoryRevision}};
      } else {
        saved = {...saved, production:next.production,
          products:{...saved.products, counts:next.counts, revision:next.inventoryRevision}};
      }
      return true;
    },
  });

  return {
    api, events, saved:() => structuredClone(saved),
    wait() { let release; gate = new Promise(resolve => { release = resolve; }); return release; },
    request(type) {
      const upgrade = type === 'confirmUpgrade';
      const command = upgrade ? {type, request:pondHabitatView({
        pond:saved.pond, habitat:saved.habitat, config:saved.habitatConfig,
        catalog:saved.materials.catalog, inventory:saved.materials.counts,
      }).nextRequest.request} : {type};
      return {pondId,lifecycle:2,command,expectedFacilityRevision:saved.facilityRevision,
        expectedPondRevision:saved.pond.revision,expectedRevision:upgrade ? saved.habitat.revision : saved.production.revision,
        expectedInventoryRevision:upgrade ? saved.materials.revision : saved.products.revision};
    },
  };
}

test('each management action saves one combined proposal under lock and verifies a real readback', async () => {
  const host = fixture();
  const old = host.saved();
  const upgrade = host.request('confirmUpgrade');
  const expanded = await host.api.execute(upgrade);
  assert.equal(expanded.habitat.capacity,6);
  assert.equal(expanded.pond.revision,old.pond.revision + 1);
  assert.equal(expanded.pond.adults,old.pond.adults);
  assert.equal(expanded.materials.counts.stone,5);
  assert.deepEqual(expanded.production,old.production);
  assert.deepEqual(host.events,['read','confirmUpgrade','read']);
  await assert.rejects(host.api.execute(upgrade),{code:'POND_REVISION_CONFLICT'});

  const collection = host.request('collect');
  const completed = await host.api.execute(collection);
  assert.equal(completed.production.pending,null);
  assert.equal(completed.products.counts.pond_roe,3);
  assert.deepEqual(completed.pond,expanded.pond);
  assert.deepEqual(completed.materials,expanded.materials);
  assert.deepEqual(host.events.slice(4),['read','collect','read']);
  await assert.rejects(host.api.execute(collection),{code:'REVISION_CONFLICT'});
});

test('a queued cancel, full inventory and unconfirmed writes preserve the previous snapshot', async () => {
  const queued = fixture();
  const release = queued.wait();
  const controller = new AbortController();
  const previous = queued.saved();
  const cancelled = assert.rejects(queued.api.execute({...queued.request('collect'),signal:controller.signal}),
    {code:'OPERATION_CANCELLED'});
  controller.abort();
  release();
  await cancelled;
  assert.deepEqual(queued.events,[]);
  assert.deepEqual(queued.saved(),previous);

  for (const [settings, code] of [[{allowCollect:false},'INVENTORY_LIMIT'],
    [{commitMode:'fail'},'WRITE_UNCONFIRMED'],[{commitMode:'skip'},'WRITE_UNCONFIRMED']]) {
    const host = fixture(settings);
    const before = host.saved();
    await assert.rejects(host.api.execute(host.request('collect')),{code});
    assert.deepEqual(host.saved(),before);
  }
});

test('a pond panel projects the verified rack, quote and visibly retained product without writes', async () => {
  const host = fixture({allowCollect:false});
  const saved = host.saved();
  const before = structuredClone(saved);
  const products = {...saved.products, canAdd:() => false};
  const full = projectPondPanel({...saved, products});
  assert.equal(full.pond.adults,4);
  assert.equal(full.inventory[fish],0);
  assert.equal(full.habitat.itemName,'石材');
  assert.equal(full.habitat.nextRequest.owned,7);
  assert.deepEqual(full.production.pending,{itemId:'pond_roe',itemName:'鱼卵',quantity:1});
  assert.equal(full.production.canCollect,false);
  assert.equal(projectPondPanel({...saved, products:{...products,canAdd:() => true}}).production.canCollect,true);
  assert.deepEqual(saved,before);
  assert.deepEqual(host.events,[]);
});
