const {test}=require('node:test');
const assert=require('node:assert/strict');
const modules=Promise.all([import('../game/farm-calendar-store.mjs'),import('../game/overworld-systems.mjs')]);
function memory(initial={}) {const data=new Map(Object.entries(initial));return {data,getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)};}
async function fixture(){
 const [{createFarmCalendarStore,FARM_CALENDAR_SAVE_KEY,LEGACY_FARM_CALENDAR_SAVE_KEY}]=await modules;
 const storage=memory(), store=createFarmCalendarStore({storage});
 let state=store.load();state.inventory.strawberry=4;state.inventory.carrot=4;
 // Construct the actual historical v2 format. Spreading today's v3 snapshot
 // also copies newer coins/workshop/animal fields and is not a valid old save.
 const old={schemaVersion:2,revision:state.revision,inventory:state.inventory,
  plots:state.plots,pet:state.pet,calendar:state.calendar};
 const raw=JSON.stringify(old);storage.setItem(LEGACY_FARM_CALENDAR_SAVE_KEY,raw);
 return {createFarmCalendarStore,FARM_CALENDAR_SAVE_KEY,LEGACY_FARM_CALENDAR_SAVE_KEY,storage,store,raw};
}
test('migrates v2 without touching it, and saves recipe consumption and result together',async()=>{
 const {store,storage,raw,FARM_CALENDAR_SAVE_KEY,LEGACY_FARM_CALENDAR_SAVE_KEY}=await fixture();
 const before=store.load();assert.equal(before.inventory.strawberry,4);assert.deepEqual(before.dishes,{strawberry_jam:0,carrot_soup:0});assert.equal(storage.getItem(FARM_CALENDAR_SAVE_KEY),null);
 const after=store.commit({type:'cook',recipe:'strawberry_jam'},{expectedRevision:before.revision});
 assert.equal(after.inventory.strawberry,2);assert.equal(after.dishes.strawberry_jam,1);assert.equal(after.revision,before.revision+1);
 assert.deepEqual(JSON.parse(storage.getItem(FARM_CALENDAR_SAVE_KEY)),after);assert.equal(storage.getItem(LEGACY_FARM_CALENDAR_SAVE_KEY),raw);
 const second=store.commit({type:'cook',recipe:'carrot_soup'},{expectedRevision:after.revision});assert.equal(second.inventory.carrot,2);assert.equal(second.dishes.carrot_soup,1);
});
test('insufficient ingredients, malformed commands, stale revisions and overflow leave snapshot untouched',async()=>{
 const {store,storage,FARM_CALENDAR_SAVE_KEY}=await fixture();let s=store.commit({type:'cook',recipe:'carrot_soup'});let raw=storage.getItem(FARM_CALENDAR_SAVE_KEY);
 for(const cmd of [{type:'cook',recipe:'__proto__'},{type:'cook',recipe:'carrot_soup',extra:1},{type:'cook',recipe:null}]) assert.throws(()=>store.commit(cmd),{code:'INVALID_COMMAND'});
 assert.throws(()=>store.commit({type:'cook',recipe:'carrot_soup'},{expectedRevision:s.revision-1}),{code:'REVISION_CONFLICT'});assert.equal(storage.getItem(FARM_CALENDAR_SAVE_KEY),raw);
 s.inventory.carrot=1;storage.setItem(FARM_CALENDAR_SAVE_KEY,JSON.stringify(s));raw=storage.getItem(FARM_CALENDAR_SAVE_KEY);
 assert.throws(()=>store.commit({type:'cook',recipe:'carrot_soup'}),{code:'INSUFFICIENT_INGREDIENTS'});assert.equal(storage.getItem(FARM_CALENDAR_SAVE_KEY),raw);
 s.inventory.carrot=2;s.dishes.carrot_soup=Number.MAX_SAFE_INTEGER;storage.setItem(FARM_CALENDAR_SAVE_KEY,JSON.stringify(s));raw=storage.getItem(FARM_CALENDAR_SAVE_KEY);
 assert.throws(()=>store.commit({type:'cook',recipe:'carrot_soup'}),{code:'INVENTORY_LIMIT'});assert.equal(storage.getItem(FARM_CALENDAR_SAVE_KEY),raw);
});
test('invalid or future v2 and v3 data cannot be replaced during migration',async()=>{
 const {store,storage,FARM_CALENDAR_SAVE_KEY,LEGACY_FARM_CALENDAR_SAVE_KEY,raw:validLegacy}=await fixture();
 for(const raw of ['{bad','{"schemaVersion":99}',JSON.stringify({...JSON.parse(validLegacy),coins:5})]) {storage.setItem(LEGACY_FARM_CALENDAR_SAVE_KEY,raw);assert.throws(()=>store.commit({type:'advanceDay'}));assert.equal(storage.getItem(LEGACY_FARM_CALENDAR_SAVE_KEY),raw);assert.equal(storage.getItem(FARM_CALENDAR_SAVE_KEY),null);}
 storage.setItem(FARM_CALENDAR_SAVE_KEY,'{"schemaVersion":99}');assert.throws(()=>store.load(),{code:'UNSUPPORTED_SCHEMA'});assert.equal(storage.getItem(FARM_CALENDAR_SAVE_KEY),'{"schemaVersion":99}');
});
test('changed legacy snapshot prevents migration write',async()=>{
 const f=await fixture();let reads=0,written=false;
 const storage={getItem(key){if(key===f.LEGACY_FARM_CALENDAR_SAVE_KEY)return ++reads===1?f.raw:f.raw+' ';return null;},setItem(){written=true;}};
 assert.throws(()=>f.createFarmCalendarStore({storage}).commit({type:'cook',recipe:'carrot_soup'}),{code:'REVISION_CONFLICT'});assert.equal(written,false);
});
test('failed write retains both original inventory and old save',async()=>{
 const f=await fixture(), storage={getItem:k=>f.storage.getItem(k),setItem(){throw Error('quota');}};
 assert.throws(()=>f.createFarmCalendarStore({storage}).commit({type:'cook',recipe:'strawberry_jam'}),{code:'STORAGE_WRITE'});
 assert.equal(f.storage.getItem(f.LEGACY_FARM_CALENDAR_SAVE_KEY),f.raw);assert.equal(f.storage.getItem(f.FARM_CALENDAR_SAVE_KEY),null);
});

test('legacy writers after migration stop reads and writes without losing either version',async()=>{
 const f=await fixture();f.store.commit({type:'cook',recipe:'strawberry_jam'});const saved=f.storage.getItem(f.FARM_CALENDAR_SAVE_KEY);
 for(const key of [f.LEGACY_FARM_CALENDAR_SAVE_KEY, (await modules)[1].OVERWORLD_SAVE_KEY, (await import('../game/calendar.mjs')).CALENDAR_SAVE_KEY]) {
  const original=f.storage.getItem(key);f.storage.setItem(key, 'changed');
  assert.throws(()=>f.store.load(),{code:'LEGACY_CONFLICT'});assert.throws(()=>f.store.commit({type:'advanceDay'}),{code:'LEGACY_CONFLICT'});assert.equal(f.storage.getItem(f.FARM_CALENDAR_SAVE_KEY),saved);
  if(original===null)f.storage.data.delete(key);else f.storage.setItem(key,original);
 }
});
