const {test} = require('node:test');
const assert = require('node:assert/strict');

test('garden activities reflect a real farm-to-cat gift journey without changing the save', async () => {
  const {createOverworldStore, OVERWORLD_SAVE_KEY} = await import('../game/overworld-systems.mjs');
  const {getPetGardenActivities} = await import('../game/pet-adventures.mjs');
  const data = new Map();
  const storage = {getItem:k=>data.get(k) ?? null, setItem:(k,v)=>data.set(k,v)};
  const store = createOverworldStore({storage});
  const available = state => Object.fromEntries(getPetGardenActivities(state).activities.map(item=>[item.id,item.available]));
  assert.deepEqual(available(store.load()), {'pond-walk':true,'garden-walk':false,'harvest-time':false,'farm-gift':false,'shared-moment':false});
  assert.equal(getPetGardenActivities(store.load()).next,'pond-walk');
  let state = store.commit({type:'plant',plotId:'field-1',crop:'strawberry'});
  assert.equal(available(state)['garden-walk'],true);
  state = store.commit({type:'water',plotId:'field-1'});
  state = store.commit({type:'water',plotId:'field-1'});
  assert.equal(available(state)['harvest-time'],true);
  state = store.commit({type:'harvest',plotId:'field-1'});
  assert.equal(getPetGardenActivities(state).next,'farm-gift');
  state = store.commit({type:'gift'});
  const raw = storage.getItem(OVERWORLD_SAVE_KEY);
  assert.equal(available(state)['shared-moment'],true);
  assert.equal(storage.getItem(OVERWORLD_SAVE_KEY),raw);
  assert.deepEqual(store.load(),state);
  state = store.commit({type:'pet'});
  assert.equal(available(state)['shared-moment'],false, 'recent moment describes the latest action, not a permanent achievement');
});

test('rejects a missing or unsupported farm snapshot', async () => {
  const {getPetGardenActivities} = await import('../game/pet-adventures.mjs');
  assert.throws(()=>getPetGardenActivities(null),TypeError);
  assert.throws(()=>getPetGardenActivities({schemaVersion:2}),TypeError);
});
