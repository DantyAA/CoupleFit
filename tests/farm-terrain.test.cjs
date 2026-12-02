const {test}=require('node:test');
const assert=require('node:assert/strict');
const mod=import('../game/farm-terrain.mjs');
function memory(){const data=new Map();return {getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),data};}
test('tilling persists independently and does not modify legacy or health saves',async()=>{
 const {createFarmTerrainStore,FARM_TERRAIN_SAVE_KEY}=await mod, storage=memory();
 storage.setItem('couplefit-overworld-2d-v1','old world');storage.setItem('couplefit-world-v1','old 3d world');storage.setItem('health','personal');
 const store=createFarmTerrainStore({storage});assert.deepEqual(store.load(),{schemaVersion:1,revision:0,tiles:[]});
 const s=store.till('tile-3-15',{expectedRevision:0});assert.deepEqual(s,{schemaVersion:1,revision:1,tiles:['tile-3-15']});
 s.tiles.push('tile-2-2');assert.deepEqual(createFarmTerrainStore({storage}).load().tiles,['tile-3-15']);
 assert.equal(storage.getItem('couplefit-overworld-2d-v1'),'old world');assert.equal(storage.getItem('couplefit-world-v1'),'old 3d world');assert.equal(storage.getItem('health'),'personal');
 assert.ok(storage.getItem(FARM_TERRAIN_SAVE_KEY));
});
test('invalid tiles, duplicate till, and stale revisions do not mutate storage',async()=>{
 const {createFarmTerrainStore,FARM_TERRAIN_SAVE_KEY}=await mod, storage=memory(),store=createFarmTerrainStore({storage});
 store.till('tile-0-0',{expectedRevision:0});const before=storage.getItem(FARM_TERRAIN_SAVE_KEY);
 for(const id of ['tile--1-2','tile-01-2','tile-10000-2','__proto__','tile-1-2-extra',null]) assert.throws(()=>store.till(id),{code:'INVALID_TILE'});
 assert.throws(()=>store.till('tile-0-0'),{code:'ALREADY_TILLED'});
 assert.throws(()=>store.till('tile-0-1',{expectedRevision:0}),{code:'REVISION_CONFLICT'});
 assert.equal(storage.getItem(FARM_TERRAIN_SAVE_KEY),before);
});
test('corrupt and unsupported saves are never overwritten',async()=>{
 const {createFarmTerrainStore,FARM_TERRAIN_SAVE_KEY}=await mod,storage=memory(),store=createFarmTerrainStore({storage});
 for(const [raw,code] of [['{bad','CORRUPT_SAVE'],[JSON.stringify({schemaVersion:2,revision:0,tiles:[]}),'UNSUPPORTED_SCHEMA'],[JSON.stringify({schemaVersion:1,revision:1,tiles:['tile-0-0','tile-0-0']}),'CORRUPT_SAVE'],[JSON.stringify({schemaVersion:1,revision:1,tiles:[],extra:1}),'CORRUPT_SAVE']]){
  storage.setItem(FARM_TERRAIN_SAVE_KEY,raw);assert.throws(()=>store.load(),{code});assert.throws(()=>store.till('tile-1-1'),{code});assert.equal(storage.getItem(FARM_TERRAIN_SAVE_KEY),raw);
 }
});
test('read, write and observed concurrent changes are reported without success',async()=>{
 const {createFarmTerrainStore}=await mod;
 assert.throws(()=>createFarmTerrainStore({storage:null}),{code:'STORAGE_UNAVAILABLE'});
 assert.throws(()=>createFarmTerrainStore({storage:{getItem(){throw Error('denied')},setItem(){}}}).load(),{code:'STORAGE_READ'});
 assert.throws(()=>createFarmTerrainStore({storage:{getItem:()=>null,setItem(){throw Error('full')}}}).till('tile-0-1'),{code:'STORAGE_WRITE'});
 let reads=0,written=false;const store=createFarmTerrainStore({storage:{getItem(){return ++reads===1?null:JSON.stringify({schemaVersion:1,revision:1,tiles:['tile-2-2']})},setItem(){written=true}}});
 assert.throws(()=>store.till('tile-0-1'),{code:'REVISION_CONFLICT'});assert.equal(written,false);
});
test('revision exhaustion keeps the original terrain and reports the actual limit',async()=>{
 const {createFarmTerrainStore,FARM_TERRAIN_SAVE_KEY}=await mod,storage=memory();
 const raw=JSON.stringify({schemaVersion:1,revision:Number.MAX_SAFE_INTEGER,tiles:[]});storage.setItem(FARM_TERRAIN_SAVE_KEY,raw);
 assert.throws(()=>createFarmTerrainStore({storage}).till('tile-1-1'),{code:'REVISION_LIMIT'});
 assert.equal(storage.getItem(FARM_TERRAIN_SAVE_KEY),raw);
});
