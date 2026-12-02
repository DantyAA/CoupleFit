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
test('reclaim removes only an empty tilled tile and preserves independent saves',async()=>{
 const {createFarmTerrainStore,FARM_TERRAIN_SAVE_KEY}=await mod, storage=memory(), store=createFarmTerrainStore({storage});
 storage.setItem('couplefit-overworld-2d-v1','legacy crop data');
 store.till('tile-3-15');store.till('tile-4-15');
 const next=store.reclaim('tile-3-15',{expectedRevision:2,occupiedPlotIds:['tile-4-15','plot-1']});
 assert.deepEqual(next,{schemaVersion:1,revision:3,tiles:['tile-4-15']});
 next.tiles.push('tile-5-15');assert.deepEqual(store.load().tiles,['tile-4-15']);
 assert.equal(storage.getItem('couplefit-overworld-2d-v1'),'legacy crop data');
 assert.deepEqual(JSON.parse(storage.getItem(FARM_TERRAIN_SAVE_KEY)),{schemaVersion:1,revision:3,tiles:['tile-4-15']});
});
test('reclaim refuses occupied tiles, invalid snapshots and stale terrain without changes',async()=>{
 const {createFarmTerrainStore,FARM_TERRAIN_SAVE_KEY}=await mod, storage=memory(), store=createFarmTerrainStore({storage});
 store.till('tile-3-15');const raw=storage.getItem(FARM_TERRAIN_SAVE_KEY);
 for(const options of [undefined,null,{}, {occupiedPlotIds:null},{occupiedPlotIds:[null]}, {occupiedPlotIds:['__proto__']},{occupiedPlotIds:['tile-3-15','tile-3-15']},{occupiedPlotIds:Array(1)}])
  assert.throws(()=>store.reclaim('tile-3-15',options),{code:'INVALID_OCCUPANCY'});
 assert.throws(()=>store.reclaim('bad',{occupiedPlotIds:[]}),{code:'INVALID_TILE'});
 assert.throws(()=>store.reclaim('tile-3-15',{occupiedPlotIds:['tile-3-15']}),{code:'PLOT_OCCUPIED'});
 assert.throws(()=>store.reclaim('tile-3-15',{expectedRevision:0,occupiedPlotIds:[]}),{code:'REVISION_CONFLICT'});
 assert.throws(()=>store.reclaim('tile-5-15',{occupiedPlotIds:[]}),{code:'NOT_TILLED'});
 assert.equal(storage.getItem(FARM_TERRAIN_SAVE_KEY),raw);
});
test('reclaim preserves corrupt, exhausted and concurrently changed terrain',async()=>{
 const {createFarmTerrainStore,FARM_TERRAIN_SAVE_KEY}=await mod, storage=memory(), store=createFarmTerrainStore({storage});
 for(const [raw,code] of [['{bad','CORRUPT_SAVE'],[JSON.stringify({schemaVersion:2,revision:0,tiles:[]}),'UNSUPPORTED_SCHEMA'],[JSON.stringify({schemaVersion:1,revision:Number.MAX_SAFE_INTEGER,tiles:['tile-1-1']}),'REVISION_LIMIT']]){
  storage.setItem(FARM_TERRAIN_SAVE_KEY,raw);assert.throws(()=>store.reclaim('tile-1-1',{occupiedPlotIds:[]}),{code});assert.equal(storage.getItem(FARM_TERRAIN_SAVE_KEY),raw);
 }
 const initial=JSON.stringify({schemaVersion:1,revision:1,tiles:['tile-1-1']}), changed=JSON.stringify({schemaVersion:1,revision:2,tiles:['tile-1-1','tile-2-2']});
 let reads=0,written=false;const racing=createFarmTerrainStore({storage:{getItem(){return ++reads===1?initial:changed},setItem(){written=true}}});
 assert.throws(()=>racing.reclaim('tile-1-1',{expectedRevision:1,occupiedPlotIds:[]}),{code:'REVISION_CONFLICT'});assert.equal(written,false);
 const denied=createFarmTerrainStore({storage:{getItem:()=>initial,setItem(){throw Error('full')}}});
 assert.throws(()=>denied.reclaim('tile-1-1',{occupiedPlotIds:[]}),{code:'STORAGE_WRITE'});
});
