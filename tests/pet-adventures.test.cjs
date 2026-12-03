const {test} = require('node:test');
const assert = require('node:assert/strict');

test('garden activities reflect a real farm-to-cat gift journey without changing the save', async () => {
  const {createOverworldStore, OVERWORLD_SAVE_KEY} = await import('../game/overworld-systems.mjs');
  const {getPetGardenActivities} = await import('../game/pet-adventures.mjs');
  const data = new Map();
  const storage = {getItem:k=>data.get(k) ?? null, setItem:(k,v)=>data.set(k,v)};
  const store = createOverworldStore({storage});
  const available = state => Object.fromEntries(getPetGardenActivities(state).activities.map(item=>[item.id,item.available]));
  assert.deepEqual(available(store.load()), {'pond-walk':true,'kitchen-walk':true,'garden-walk':false,'water-time':false,'harvest-time':false,'farm-gift':false,'shared-moment':false});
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


test('care suggestions distinguish thirsty, watered and mature crops', async () => {
 const {getPetGardenActivities}=await import('../game/pet-adventures.mjs');
 const state={schemaVersion:1,inventory:{},pet:{},plots:{a:{crop:'carrot',watered:0,wateredToday:true},b:{crop:'strawberry',watered:0,wateredToday:false}}};
 const water=()=>getPetGardenActivities(state).activities.find(item=>item.id==='water-time');
 assert.equal(water().available,true);
 state.plots.b.wateredToday=true;
 assert.equal(water().available,false);assert.match(water().hint,/已浇水/);
 state.plots.a.watered=2;
 assert.equal(water().available,false);assert.equal(getPetGardenActivities(state).activities.find(x=>x.id==='harvest-time').available,true);
});

test('cottage outing distinguishes ingredients from a real dish already stored for a picnic', async () => {
  const {getPetGardenActivities}=await import('../game/pet-adventures.mjs');
  const {COOKING_RECIPES}=await import('../game/farm-calendar-store.mjs');
  const state={schemaVersion:1,inventory:{},pet:{},plots:{}};
  const hint=()=>getPetGardenActivities(state).activities.find(item=>item.id==='kitchen-walk').hint;
  assert.match(hint(),/收获一点食材/);
  state.inventory.carrot=COOKING_RECIPES.carrot_soup.amount;
  assert.match(hint(),/工位.*胡萝卜汤.*野餐/);
  state.dishes={carrot_soup:1};
  assert.match(hint(),/背包里有胡萝卜汤/);
});
