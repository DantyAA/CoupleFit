const {test}=require('node:test');
const assert=require('node:assert/strict');
const mod=import('../game/fishing-store.mjs');
function memory(raw=null) {let value=raw; return {getItem(){return value;},setItem(_k,v){value=v;},raw(){return value;}};}
const rejectsCode=(fn,code)=>assert.throws(fn,e=>e.code===code);
test('cast persists result across reload; reel pays once after bite',async()=>{
 const {createFishingStore}=await mod, storage=memory(); const first=createFishingStore({storage,random:()=>0.7});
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
 const cancelled=store.commit({type:'cancel'},{expectedRevision:1}); assert.equal(cancelled.pending,null); assert.deepEqual(Object.values(cancelled.inventory),[0,0,0]);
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
 let reads=0; const racing={getItem(){return ++reads===1?null:raw;},setItem(){throw Error('must not write');}};
 rejectsCode(()=>createFishingStore({storage:racing,random:()=>0}).commit({type:'cast'},{expectedRevision:0,now:0}),'REVISION_CONFLICT');
});
