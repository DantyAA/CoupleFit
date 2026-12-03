const {test}=require('node:test');
const assert=require('node:assert/strict');
const mod=import('../game/fishing-store.mjs');
function memory(raw=null) {const values=new Map();if(raw!==null)values.set('couplefit-fishing-v1',raw);return {getItem(k){return values.get(k)??null;},setItem(k,v){values.set(k,v);},raw(){return values.get('couplefit-fishing-v1')??null;}};}
const rejectsCode=(fn,code)=>assert.throws(fn,e=>e.code===code);
test('cast persists result across reload; reel pays once after bite',async()=>{
 const {createFishingStore}=await mod, storage=memory(); const first=createFishingStore({storage,random:()=>0.4});
 let s=first.commit({type:'cast'},{expectedRevision:0,now:1000}); assert.equal(s.pending.fish,'goldenCarp');
 const resumed=createFishingStore({storage,random:()=>{throw Error('must not reroll');}}); assert.deepEqual(resumed.load(),s);
 rejectsCode(()=>resumed.commit({type:'reel'},{expectedRevision:1,now:s.pending.readyAt-1}),'NOT_READY');
 s=resumed.commit({type:'reel'},{expectedRevision:1,now:s.pending.readyAt}); assert.equal(s.inventory.goldenCarp,1); assert.equal(s.pending,null);
 rejectsCode(()=>resumed.commit({type:'reel'},{expectedRevision:2,now:99999}),'NO_CAST'); assert.equal(resumed.load().inventory.goldenCarp,1);
});
test('cancel yields no fish; stale revisions and backward time never change save',async()=>{
 const {createFishingStore}=await mod, storage=memory(), store=createFishingStore({storage,random:()=>0});
 const s=store.commit({type:'cast'},{expectedRevision:0,now:100}), raw=storage.raw();
 rejectsCode(()=>store.commit({type:'cast'},{expectedRevision:1,now:100}),'ALREADY_CAST');
 rejectsCode(()=>store.commit({type:'reel'},{expectedRevision:0,now:s.pending.readyAt}),'REVISION_CONFLICT');
 rejectsCode(()=>store.commit({type:'reel'},{expectedRevision:1,now:99}),'INVALID_TIME'); assert.equal(storage.raw(),raw);
 const cancelled=store.commit({type:'cancel'},{expectedRevision:1}); assert.equal(cancelled.pending,null); assert.deepEqual(cancelled.inventory,{silverMinnow:0,goldenCarp:0,moonGoby:0,reedPerch:0,blossomDace:0,starlightEel:0});
});
test('bad or future saves and random values are not overwritten',async()=>{
 const {createFishingStore}=await mod;
 for(const [raw,code] of [['{','CORRUPT_SAVE'],['{"schemaVersion":2}','UNSUPPORTED_SCHEMA'],['{"schemaVersion":1}','CORRUPT_SAVE']]) {
  const storage=memory(raw), store=createFishingStore({storage}); rejectsCode(()=>store.load(),code); rejectsCode(()=>store.commit({type:'cast'},{expectedRevision:0,now:0}),code); assert.equal(storage.raw(),raw);
 }
 const storage=memory(), store=createFishingStore({storage,random:()=>1}); rejectsCode(()=>store.commit({type:'cast'},{expectedRevision:0,now:0}),'INVALID_RANDOM'); assert.equal(storage.raw(),null);
});
test('inventory overflow and change during transaction preserve stored state',async()=>{
 const {createFishingStore}=await mod; const state={schemaVersion:1,revision:3,inventory:{silverMinnow:Number.MAX_SAFE_INTEGER,goldenCarp:0,moonGoby:0},pending:{fish:'silverMinnow',castAt:1,readyAt:2}};
 const storage=memory(JSON.stringify(state)), store=createFishingStore({storage}); const raw=storage.raw();
 rejectsCode(()=>store.commit({type:'reel'},{expectedRevision:3,now:2}),'INVENTORY_LIMIT'); assert.equal(storage.raw(),raw);
 let reads=0; const racing={getItem(key){if(key==='couplefit-fishing-v2')return null;return ++reads===1?null:raw;},setItem(){throw Error('must not write');}};
 rejectsCode(()=>createFishingStore({storage:racing,random:()=>0}).commit({type:'cast'},{expectedRevision:0,now:0}),'REVISION_CONFLICT');
});

test('release preserves the legacy save, records one release and rejects stale legacy changes',async()=>{
 const {createFishingStore,FISHING_SAVE_KEY,FISHING_SAVE_V2_KEY}=await mod;
 const old={schemaVersion:1,revision:5,inventory:{silverMinnow:2,goldenCarp:0,moonGoby:0},pending:null};const raw=JSON.stringify(old),storage=memory(raw),store=createFishingStore({storage});
 let state=store.commit({type:'release',fish:'silverMinnow'},{expectedRevision:5});assert.equal(state.inventory.silverMinnow,1);assert.equal(state.released.silverMinnow,1);assert.equal(storage.getItem(FISHING_SAVE_KEY),raw);
 rejectsCode(()=>store.commit({type:'release',fish:'silverMinnow'},{expectedRevision:5}),'REVISION_CONFLICT');
 state=store.commit({type:'release',fish:'silverMinnow'},{expectedRevision:6});assert.equal(state.inventory.silverMinnow,0);assert.equal(state.released.silverMinnow,2);
 const saved=storage.getItem(FISHING_SAVE_V2_KEY);rejectsCode(()=>store.commit({type:'release',fish:'silverMinnow'},{expectedRevision:7}),'NO_FISH');assert.equal(storage.getItem(FISHING_SAVE_V2_KEY),saved);
 const resumed=createFishingStore({storage,random:()=>0});const cast=resumed.commit({type:'cast'},{expectedRevision:7,now:100});const reeled=resumed.commit({type:'reel'},{expectedRevision:8,now:cast.pending.readyAt});assert.equal(reeled.inventory.silverMinnow,1);assert.equal(reeled.released.silverMinnow,2);
 const newest=storage.getItem(FISHING_SAVE_V2_KEY);
 storage.setItem(FISHING_SAVE_KEY,JSON.stringify({...old,revision:6}));rejectsCode(()=>store.load(),'LEGACY_CHANGED');assert.equal(storage.getItem(FISHING_SAVE_V2_KEY),newest);
});
test('future and malformed v2 snapshots are preserved',async()=>{
 const {createFishingStore,FISHING_SAVE_V2_KEY}=await mod;const storage=memory();const store=createFishingStore({storage});
 for(const [raw,code] of [['{"schemaVersion":3}','UNSUPPORTED_SCHEMA'],['{broken','CORRUPT_SAVE']]){storage.setItem(FISHING_SAVE_V2_KEY,raw);rejectsCode(()=>store.load(),code);rejectsCode(()=>store.commit({type:'cast'},{expectedRevision:0,now:0}),code);assert.equal(storage.getItem(FISHING_SAVE_V2_KEY),raw)}
});
test('rain changes the next cast distribution without rerolling existing catches',async()=>{
 const {createFishingStore}=await mod,clear=memory(),rain=memory();
 const first=createFishingStore({storage:clear,random:()=>0.25}).commit({type:'cast'},{expectedRevision:0,now:0,weather:'clear'});
 const second=createFishingStore({storage:rain,random:()=>0.25}).commit({type:'cast'},{expectedRevision:0,now:0,weather:'rain'});
 assert.equal(first.pending.fish,'silverMinnow');assert.equal(second.pending.fish,'goldenCarp');
 assert.deepEqual(createFishingStore({storage:rain}).load(),second);
 const third=memory();rejectsCode(()=>createFishingStore({storage:third}).commit({type:'cast'},{expectedRevision:0,now:0,weather:'storm'}),'INVALID_WEATHER');assert.equal(third.raw(),null);
});
test('season and weather determine transparent odds without changing an existing cast',async()=>{
 const {createFishingStore,fishingOdds}=await mod;
 for(const season of ['spring','summer','autumn','winter'])for(const weather of ['clear','rain']){
  const odds=fishingOdds(weather,season);assert.equal(Object.values(odds).reduce((a,b)=>a+b,0),100);assert.ok(Object.values(odds).every(n=>n>0));
 }
 const spring=memory(),winter=memory();
 const a=createFishingStore({storage:spring,random:()=>0.255}).commit({type:'cast'},{expectedRevision:0,now:0,season:'spring'});
 const b=createFishingStore({storage:winter,random:()=>0.255}).commit({type:'cast'},{expectedRevision:0,now:0,season:'winter'});
 assert.equal(a.pending.fish,'silverMinnow');assert.equal(b.pending.fish,'goldenCarp');
 assert.deepEqual(createFishingStore({storage:winter}).load(),b);
 const invalid=memory();rejectsCode(()=>createFishingStore({storage:invalid}).commit({type:'cast'},{expectedRevision:0,now:0,season:'monsoon'}),'INVALID_SEASON');assert.equal(invalid.raw(),null);
});

// The six-species catalog intentionally replaced the old three-species weights.
// Pin the public distributions independently, then measure every 1% interval
// through actual persisted casts so displayed odds and selection cannot drift.
test('six-fish casts match every published seasonal and weather probability interval',async()=>{
 const {createFishingStore,fishingOdds,FISH}=await mod;
 const ids=['silverMinnow','goldenCarp','moonGoby','reedPerch','blossomDace','starlightEel'];
 assert.deepEqual(Object.keys(FISH),ids);
 const expected={spring:{clear:[30,22,10,13,20,5],rain:[22,22,13,15,20,8]},
  summer:{clear:[28,25,10,20,10,7],rain:[20,25,13,22,10,10]},
  autumn:{clear:[25,24,18,18,5,10],rain:[17,24,21,20,5,13]},
  winter:{clear:[25,20,25,12,3,15],rain:[17,20,28,14,3,18]}};
 for(const [season,weathers] of Object.entries(expected))for(const [weather,weights] of Object.entries(weathers)){
  assert.deepEqual(fishingOdds(weather,season),Object.fromEntries(ids.map((id,i)=>[id,weights[i]])));
  const counts=Object.fromEntries(ids.map(id=>[id,0]));
  for(let percent=0;percent<100;percent++){
   const s=createFishingStore({storage:memory(),random:()=>(percent+.5)/100}).commit({type:'cast'},{expectedRevision:0,now:0,weather,season});
   counts[s.pending.fish]++;
  }
  assert.deepEqual(Object.values(counts),weights,`${season}/${weather} cast intervals match advertised percentages`);
  let cumulative=0;
  for(let i=0;i<ids.length-1;i++){
   cumulative+=weights[i];const rng=cumulative/100;
   const s=createFishingStore({storage:memory(),random:()=>rng}).commit({type:'cast'},{expectedRevision:0,now:0,weather,season});
   assert.equal(s.pending.fish,ids[i+1],`${season}/${weather} exact upper boundary belongs to next fish`);
  }
 }
});
test('three-fish legacy saves expand in memory without writes and keep every pending result',async()=>{
 const {createFishingStore,FISHING_SAVE_KEY,FISHING_SAVE_V2_KEY}=await mod;
 const old={schemaVersion:1,revision:6,inventory:{silverMinnow:3,goldenCarp:2,moonGoby:1},pending:{fish:'goldenCarp',castAt:10,readyAt:20}};
 const raw=JSON.stringify(old),storage=memory(raw),store=createFishingStore({storage,random:()=>{throw Error('legacy result cannot reroll')}});
 const expanded=store.load();assert.deepEqual(expanded.inventory,{...old.inventory,reedPerch:0,blossomDace:0,starlightEel:0});
 assert.deepEqual(expanded.pending,old.pending);assert.equal(storage.getItem(FISHING_SAVE_KEY),raw);assert.equal(storage.getItem(FISHING_SAVE_V2_KEY),null);
 const reeled=store.commit({type:'reel'},{expectedRevision:6,now:20,season:'winter',weather:'rain'});
 assert.equal(reeled.inventory.goldenCarp,3);assert.equal(reeled.pending,null);
 const released=store.commit({type:'release',fish:'goldenCarp'},{expectedRevision:7});
 assert.equal(released.inventory.goldenCarp,2);assert.equal(released.released.goldenCarp,1);
 assert.deepEqual(Object.keys(released.released),Object.keys(expanded.inventory));
 assert.deepEqual(createFishingStore({storage}).load(),released);
});
