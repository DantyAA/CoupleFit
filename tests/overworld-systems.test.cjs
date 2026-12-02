const {test}=require('node:test');
const assert=require('node:assert/strict');
const mod=import('../game/overworld-systems.mjs');
function memory(){const map=new Map();return {getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),map};}
test('plant, water and harvest produce persistent inventory without decay',async()=>{
  const {createOverworldStore,CROPS}=await mod, storage=memory(), store=createOverworldStore({storage});
  let s=store.commit({type:'plant',plotId:'field-42',crop:'carrot'});
  assert.equal(s.inventory.carrotSeed,5);assert.equal(s.plots['field-42'].watered,0);
  assert.throws(()=>store.commit({type:'harvest',plotId:'field-42'}),{code:'CROP_NOT_READY'});
  for(let i=0;i<CROPS.carrot.waters;i++)s=store.commit({type:'water',plotId:'field-42'});
  s=store.commit({type:'harvest',plotId:'field-42'});
  assert.equal(s.inventory.carrot,2);assert.equal(s.inventory.carrotSeed,6);assert.equal(s.plots['field-42'],undefined);
  assert.deepEqual(createOverworldStore({storage}).load(),s);
});
test('pet basic care always available and no decay, unrelated keys untouched',async()=>{
  const {createOverworldStore}=await mod, storage=memory();storage.setItem('couplefit-world-v1','original');const store=createOverworldStore({storage});
  let s=store.commit({type:'feed'});s=store.commit({type:'pet'});assert.equal(s.pet.affection,2);assert.equal(s.pet.lastAction,'pet');
  assert.equal(storage.getItem('couplefit-world-v1'),'original');assert.deepEqual(store.load(),s);
});
test('rejects occupied plots, invalid IDs and stale revisions without mutation',async()=>{
  const {createOverworldStore}=await mod, store=createOverworldStore({storage:memory()});
  store.commit({type:'plant',plotId:'field',crop:'pumpkin'},{expectedRevision:0});
  assert.throws(()=>store.commit({type:'plant',plotId:'field',crop:'carrot'}),{code:'PLOT_OCCUPIED'});
  assert.throws(()=>store.commit({type:'plant',plotId:'__proto__',crop:'carrot'}),{code:'INVALID_COMMAND'});
  assert.throws(()=>store.commit({type:'pet'},{expectedRevision:0}),{code:'REVISION_CONFLICT'});
  assert.equal(store.load().revision,1);
});
test('corrupt or unknown saves are preserved, and write failure does not report success',async()=>{
  const {createOverworldStore,OVERWORLD_SAVE_KEY}=await mod, storage=memory();
  storage.setItem(OVERWORLD_SAVE_KEY,'{broken');const store=createOverworldStore({storage});
  assert.throws(()=>store.commit({type:'pet'}),{code:'CORRUPT_SAVE'});assert.equal(storage.getItem(OVERWORLD_SAVE_KEY),'{broken');
  storage.setItem(OVERWORLD_SAVE_KEY,JSON.stringify({schemaVersion:9}));assert.throws(()=>store.load(),{code:'UNSUPPORTED_SCHEMA'});
  const broken=createOverworldStore({storage:{getItem:()=>null,setItem:()=>{throw Error('full')}}});
  assert.throws(()=>broken.commit({type:'pet'}),{code:'STORAGE_WRITE'});
});

test('farm produce can become a pet gift without charging basic care',async()=>{
 const {createOverworldStore}=await import('../game/overworld-systems.mjs');
 const data=new Map();const storage={getItem:k=>data.has(k)?data.get(k):null,setItem:(k,v)=>data.set(k,v)};
 const store=createOverworldStore({storage});
 assert.throws(()=>store.commit({type:'gift'}),/先去菜地收获/);
 store.commit({type:'feed'});
 store.commit({type:'plant',plotId:'field-1',crop:'strawberry'});
 store.commit({type:'water',plotId:'field-1'});store.commit({type:'water',plotId:'field-1'});
 store.commit({type:'harvest',plotId:'field-1'});
 const state=store.commit({type:'gift'});
 assert.equal(state.inventory.strawberry,1);assert.equal(state.pet.lastAction,'gift');assert.equal(store.load().pet.interactions,2);
});

test('play is free and persists as a pet interaction',async()=>{
 const {createOverworldStore}=await import('../game/overworld-systems.mjs');
 const storage=memory(),store=createOverworldStore({storage});
 const before=store.load(),after=store.commit({type:'play'});
 assert.deepEqual(after.inventory,before.inventory);assert.equal(after.pet.lastAction,'play');assert.equal(store.load().pet.interactions,1);
});
