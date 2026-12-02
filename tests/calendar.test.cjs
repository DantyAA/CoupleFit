const {test} = require('node:test');
const assert = require('node:assert/strict');
const mod = import('../game/calendar.mjs');
function memory() { const data = new Map(); return {getItem:k => data.get(k) ?? null, setItem:(k,v) => data.set(k,v), data}; }

test('calendar advances only explicitly, persists independently and returns copies', async () => {
  const {createCalendarStore,CALENDAR_SAVE_KEY} = await mod, storage = memory();
  storage.setItem('couplefit-overworld-2d-v1','existing world');
  storage.setItem('couplefit-farm-terrain-v1','existing terrain');
  storage.setItem('health','existing health');
  const calendar = createCalendarStore({storage});
  assert.deepEqual(calendar.load(), {schemaVersion:1,revision:0,year:1,season:'spring',day:1});
  assert.equal(storage.getItem(CALENDAR_SAVE_KEY), null);
  const next = calendar.advanceDay({expectedRevision:0});
  assert.deepEqual(next, {schemaVersion:1,revision:1,year:1,season:'spring',day:2});
  next.day = 99;
  assert.equal(createCalendarStore({storage}).load().day, 2);
  assert.equal(storage.getItem('couplefit-overworld-2d-v1'),'existing world');
  assert.equal(storage.getItem('couplefit-farm-terrain-v1'),'existing terrain');
  assert.equal(storage.getItem('health'),'existing health');
});

test('season and year transition at precisely 28 days per season', async () => {
  const {createCalendarStore,SEASONS} = await mod, calendar = createCalendarStore({storage:memory()});
  for (const season of SEASONS) {
    for (let day = 1; day <= 28; day++) {
      const state = calendar.load();
      assert.equal(state.year,1); assert.equal(state.season,season); assert.equal(state.day,day);
      calendar.advanceDay({expectedRevision:state.revision});
    }
  }
  assert.deepEqual(calendar.load(),{schemaVersion:1,revision:112,year:2,season:'spring',day:1});
});

test('corrupt and future saves are never overwritten', async () => {
  const {createCalendarStore,CALENDAR_SAVE_KEY} = await mod, storage = memory(), calendar = createCalendarStore({storage});
  const good = {schemaVersion:1,revision:0,year:1,season:'spring',day:1};
  for (const [raw,code] of [
    ['{broken','CORRUPT_SAVE'], ['null','CORRUPT_SAVE'],
    [JSON.stringify({...good,schemaVersion:2}),'UNSUPPORTED_SCHEMA'],
    [JSON.stringify({...good,day:29}),'CORRUPT_SAVE'],
    [JSON.stringify({...good,year:0}),'CORRUPT_SAVE'],
    [JSON.stringify({...good,revision:-1}),'CORRUPT_SAVE'],
    [JSON.stringify({...good,season:'Spring'}),'CORRUPT_SAVE'],
    [JSON.stringify({...good,extra:1}),'CORRUPT_SAVE']
  ]) {
    storage.setItem(CALENDAR_SAVE_KEY,raw);
    assert.throws(() => calendar.load(),{code});
    assert.throws(() => calendar.advanceDay(),{code});
    assert.equal(storage.getItem(CALENDAR_SAVE_KEY),raw);
  }
});

test('stale revisions and observed concurrent writes fail without overwriting', async () => {
  const {createCalendarStore,CALENDAR_SAVE_KEY} = await mod, storage = memory(), calendar = createCalendarStore({storage});
  calendar.advanceDay({expectedRevision:0}); const before = storage.getItem(CALENDAR_SAVE_KEY);
  for (const revision of [0,-1,'1',NaN]) assert.throws(() => calendar.advanceDay({expectedRevision:revision}),{code:'REVISION_CONFLICT'});
  assert.equal(storage.getItem(CALENDAR_SAVE_KEY),before);
  let reads=0, written=false;
  const concurrent = createCalendarStore({storage:{getItem(){return ++reads === 1 ? null : before},setItem(){written=true}}});
  assert.throws(() => concurrent.advanceDay(),{code:'REVISION_CONFLICT'});
  assert.equal(written,false);
});

test('storage errors and numerical limits fail visibly', async () => {
  const {createCalendarStore,CALENDAR_SAVE_KEY} = await mod;
  assert.throws(() => createCalendarStore({storage:null}),{code:'STORAGE_UNAVAILABLE'});
  assert.throws(() => createCalendarStore({storage:{getItem(){throw Error('denied')},setItem(){}}}).load(),{code:'STORAGE_READ'});
  assert.throws(() => createCalendarStore({storage:{getItem:()=>null,setItem(){throw Error('full')}}}).advanceDay(),{code:'STORAGE_WRITE'});
  const storage = memory(), calendar = createCalendarStore({storage});
  for (const state of [
    {schemaVersion:1,revision:Number.MAX_SAFE_INTEGER,year:1,season:'spring',day:1},
    {schemaVersion:1,revision:0,year:Number.MAX_SAFE_INTEGER,season:'winter',day:28}
  ]) {
    const raw = JSON.stringify(state); storage.setItem(CALENDAR_SAVE_KEY,raw);
    assert.throws(() => calendar.advanceDay(),{code:'CALENDAR_LIMIT'});
    assert.equal(storage.getItem(CALENDAR_SAVE_KEY),raw);
  }
});
