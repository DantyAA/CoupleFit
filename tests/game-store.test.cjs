const {test} = require('node:test');
const assert = require('node:assert/strict');

const modulePromise = import('../game/save-store.mjs');
function storageFake() {
  const entries = new Map([['couplefit-existing-health', 'untouched']]);
  return {entries, getItem: key => entries.has(key) ? entries.get(key) : null, setItem: (key, value) => entries.set(key, value)};
}
const hasCode = code => error => error.code === code;

test('persistent seed → timed harvest → feeding loop survives reopening without touching health saves', async () => {
  const {createWorldStore, WORLD_RULES, WORLD_SAVE_KEY} = await modulePromise;
  const storage = storageFake();
  let at = Date.UTC(2026, 11, 2, 10);
  const store = createWorldStore({storage, now: () => at});
  assert.equal(store.load().inventory.seed, 3);
  assert.equal(store.load().pet.species, 'cat');
  let state = store.commit({type: 'plant', plotId: 'plot-1'}, {expectedRevision: 0});
  assert.equal(state.inventory.seed, 2);
  const raw = storage.getItem(WORLD_SAVE_KEY);
  assert.throws(() => store.commit({type: 'harvest', plotId: 'plot-1'}), hasCode('CROP_NOT_READY'));
  assert.equal(storage.getItem(WORLD_SAVE_KEY), raw);
  at += WORLD_RULES.growthMs;
  state = createWorldStore({storage, now: () => at}).commit({type: 'harvest', plotId: 'plot-1'}, {expectedRevision: 1});
  assert.deepEqual(state.inventory, {seed: 3, berry: 2});
  assert.equal(state.plots[0].crop, null);
  state = store.commit({type: 'feed'}, {expectedRevision: 2});
  assert.equal(state.pet.intimacy, WORLD_RULES.feedIntimacy);
  assert.equal(state.inventory.berry, 1);
  assert.equal(state.pet.memories[0].kind, 'feed');
  assert.deepEqual(createWorldStore({storage, now: () => at}).load(), state);
  assert.equal(storage.getItem('couplefit-existing-health'), 'untouched');
  assert.equal(storage.entries.size, 2);
  assert.throws(() => store.commit({type: 'harvest', plotId: 'plot-1'}), hasCode('EMPTY_PLOT'));
});

test('daily affection is capped while companionship remains available with no absence penalties', async () => {
  const {createWorldStore, WORLD_RULES} = await modulePromise;
  let at = Date.UTC(2026, 11, 2, 10);
  const store = createWorldStore({storage: storageFake(), now: () => at});
  for (let i = 0; i < 10; i++) store.commit({type: 'pet'});
  let state = store.load();
  assert.equal(state.pet.intimacy, WORLD_RULES.dailyPatGains);
  assert.equal(state.pet.interactions, 10);
  assert.equal(state.pet.memories.at(-1).gain, 0);
  at += 30 * 24 * 60 * 60 * 1000;
  assert.equal(store.load().pet.intimacy, WORLD_RULES.dailyPatGains);
  state = store.commit({type: 'pet'});
  assert.equal(state.pet.intimacy, WORLD_RULES.dailyPatGains + 1);
  assert.equal(state.pet.patGains, 1);
  for (let i = 0; i < 40; i++) store.commit({type: 'pet'});
  assert.equal(store.load().pet.memories.length, WORLD_RULES.maxMemories);
});

test('stale revisions and observed concurrent writes reject without overwriting newer saves', async () => {
  const {createWorldStore, WORLD_SAVE_KEY} = await modulePromise;
  const storage = storageFake();
  const first = createWorldStore({storage});
  const second = createWorldStore({storage});
  const initial = first.load();
  second.commit({type: 'pet'}, {expectedRevision: initial.revision});
  const raw = storage.getItem(WORLD_SAVE_KEY);
  assert.throws(() => first.commit({type: 'pet'}, {expectedRevision: initial.revision}), hasCode('REVISION_CONFLICT'));
  assert.equal(storage.getItem(WORLD_SAVE_KEY), raw);
  let reads = 0;
  const racingStorage = {...storage, getItem: key => {
    const value = storage.getItem(key);
    if (++reads === 2) return value + ' ';
    return value;
  }};
  assert.throws(() => createWorldStore({storage: racingStorage}).commit({type: 'pet'}), hasCode('REVISION_CONFLICT'));
  assert.equal(storage.getItem(WORLD_SAVE_KEY), raw);
});

test('quota failures never report successful changes and damaged saves remain intact', async () => {
  const {createWorldStore, WORLD_SAVE_KEY} = await modulePromise;
  const storage = storageFake();
  const store = createWorldStore({storage});
  store.commit({type: 'pet'});
  const raw = storage.getItem(WORLD_SAVE_KEY);
  const blocked = createWorldStore({storage: {...storage, setItem() {throw new Error('QuotaExceededError');}}});
  assert.throws(() => blocked.commit({type: 'plant', plotId: 'plot-1'}), hasCode('STORAGE_WRITE'));
  assert.equal(storage.getItem(WORLD_SAVE_KEY), raw);
  for (const broken of ['{broken', JSON.stringify({schemaVersion: 99}), JSON.stringify({...JSON.parse(raw), inventory: {seed: -2, berry: 0}})]) {
    storage.setItem(WORLD_SAVE_KEY, broken);
    assert.throws(() => store.load(), error => ['CORRUPT_SAVE', 'UNSUPPORTED_SCHEMA'].includes(error.code));
    assert.throws(() => store.commit({type: 'pet'}), error => ['CORRUPT_SAVE', 'UNSUPPORTED_SCHEMA'].includes(error.code));
    assert.equal(storage.getItem(WORLD_SAVE_KEY), broken);
  }
});

test('commands cannot mint currencies, set counts or consume nonexistent items', async () => {
  const {createWorldStore} = await modulePromise;
  const store = createWorldStore({storage: storageFake()});
  for (const command of [{type: 'grant', amount: 999}, {type: 'pet', amount: 999}, {type: 'plant', plotId: 'plot-1', seed: 99}]) {
    assert.throws(() => store.commit(command), hasCode('INVALID_COMMAND'));
  }
  assert.throws(() => store.commit({type: 'feed'}), hasCode('INSUFFICIENT_FOOD'));
  assert.throws(() => store.commit({type: 'plant', plotId: 'fake'}), hasCode('INVALID_PLOT'));
  for (const plotId of ['plot-1', 'plot-2', 'plot-3']) store.commit({type: 'plant', plotId});
  assert.equal(store.load().inventory.seed, 0);
  assert.throws(() => store.commit({type: 'plant', plotId: 'plot-1'}), hasCode('PLOT_OCCUPIED'));
  assert.equal(store.load().revision, 3);
});

test('returned snapshots are detached and blocked reads surface a storage error', async () => {
  const {createWorldStore} = await modulePromise;
  const store = createWorldStore({storage: storageFake()});
  const state = store.commit({type: 'pet'});
  state.pet.intimacy = 999;
  state.inventory.seed = 999;
  assert.equal(store.load().pet.intimacy, 1);
  assert.equal(store.load().inventory.seed, 3);
  const blocked = createWorldStore({storage: {getItem() {throw new Error('SecurityError');}, setItem() {}}});
  assert.throws(() => blocked.load(), hasCode('STORAGE_READ'));
});

for(const oldSpecies of ['fox','dog'])test(`legacy v1 ${oldSpecies} saves migrate only species in memory and persist on the next real command`, async () => {
  const {createWorldStore, WORLD_SAVE_KEY} = await modulePromise;
  const storage = storageFake();
  const repo = createWorldStore({storage, now: () => 1000});
  const legacy = repo.commit({type: 'pet'});
  legacy.pet.species = oldSpecies;
  const raw = JSON.stringify(legacy);
  storage.setItem(WORLD_SAVE_KEY, raw);
  const migrated = repo.load();
  assert.deepEqual(migrated, {...legacy, pet: {...legacy.pet, species: 'cat'}});
  assert.equal(migrated.revision, legacy.revision);
  assert.equal(storage.getItem(WORLD_SAVE_KEY), raw);
  const committed = repo.commit({type: 'plant', plotId: 'plot-1'}, {expectedRevision: legacy.revision});
  assert.equal(committed.pet.species, 'cat');
  assert.equal(committed.revision, legacy.revision + 1);
  assert.equal(JSON.parse(storage.getItem(WORLD_SAVE_KEY)).pet.species, 'cat');
  assert.deepEqual(committed.pet.memories, legacy.pet.memories);
});
