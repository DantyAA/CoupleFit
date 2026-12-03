const {test}=require('node:test');
const assert=require('node:assert/strict');
const mod=import('../game/building-store.mjs');
const anchor={x:2808,y:1222};
function memory(){const data=new Map();return {data,writes:0,getItem:k=>data.get(k)??null,setItem(k,v){this.writes++;data.set(k,v)}};}
function occupancy(buildings){return {plots:[],buildings,paths:{tiles:[],removedOriginalTiles:[]},actors:[{x:2800,y:1800,radius:20},{x:2900,y:1800,radius:20},{x:3000,y:1800,radius:18}],resources:[]};}
async function setup(){const api=await mod,storage=memory(),store=api.createBuildingStore({storage,supportsCottageLayout:true});return {...api,storage,store};}
function options(api,state=api.store.load()){return {expectedRevision:state.revision,cottageOccupancy:occupancy(api.prepareBuildingSnapshotForCottage(state))};}
const move={type:'moveCottage',anchor};

test('cottage move is explicit opt-in; default clients preserve old and schema6 saves',async()=>{
 const a=await setup(),old=a.store.load(),plain=a.createBuildingStore({storage:a.storage});
 assert.deepEqual(plain.load(),old);
 assert.throws(()=>plain.commit(move,options(a)),{code:'COTTAGE_LAYOUT_NOT_READY'});
 assert.equal(a.storage.writes,0);
 const moved=a.store.commit(move,options(a)),raw=a.storage.getItem(a.BUILDING_SAVE_KEY);
 assert.equal(moved.schemaVersion,6);
 for(const disabled of [plain,a.createBuildingStore({storage:a.storage,supportsCottageLayout:'true'})]){
  assert.throws(()=>disabled.load(),{code:'COTTAGE_LAYOUT_NOT_READY'});
  assert.throws(()=>disabled.commit({type:'place',kind:'bench',tileId:'tile-10-15'},{occupiedPlots:[]}),{code:'COTTAGE_LAYOUT_NOT_READY'});
 }
 assert.equal(a.storage.getItem(a.BUILDING_SAVE_KEY),raw);assert.equal(a.storage.writes,1);
});

test('single cottage write migrates old state, preserves materials objects and unrelated inventory, and reloads',async()=>{
 const a=await setup();
 const before=a.store.commit({type:'place',kind:'bench',tileId:'tile-10-15'},{occupiedPlots:[]});
 a.storage.data.set('couplefit-overworld-2d-v1','unrelated farm inventory');
 const o=options(a,before),writes=a.storage.writes;
 // Object key insertion order does not make an otherwise identical snapshot stale.
 o.cottageOccupancy.buildings=Object.fromEntries(Object.entries(o.cottageOccupancy.buildings).reverse());
 const expectedInput=JSON.stringify(o),after=a.store.commit(move,o);
 assert.equal(JSON.stringify(o),expectedInput);
 assert.equal(after.schemaVersion,6);assert.equal(after.revision,before.revision+1);assert.deepEqual(after.cottage,anchor);
 assert.deepEqual(after.materials,before.materials);assert.deepEqual(after.objects,before.objects);assert.equal(after.nextId,before.nextId);
 assert.equal(a.storage.writes,writes+1);assert.equal(a.storage.getItem('couplefit-overworld-2d-v1'),'unrelated farm inventory');
 assert.deepEqual(a.createBuildingStore({storage:a.storage,supportsCottageLayout:true}).load(),after);
 const again=a.store.commit({type:'moveCottage',anchor:{x:2856,y:1222}},options(a));
 assert.equal(again.revision,after.revision+1);assert.deepEqual(again.materials,after.materials);assert.deepEqual(again.objects,after.objects);
});

test('all furniture and planted tree placements reserve relocated house and retain schema6 on valid writes',async()=>{
 const a=await setup();let s=a.store.commit(move,options(a));const raw=a.storage.getItem(a.BUILDING_SAVE_KEY);
 for(const command of [{type:'place',kind:'bench',tileId:'tile-58-22'},{type:'plantTree',kind:'shade',tileId:'tile-58-22'}]){
  assert.throws(()=>a.store.commit(command,{expectedRevision:s.revision,occupiedPlots:[],roadTiles:[],calendar:{year:1,season:'spring',day:1}}),{code:'INVALID_GROUND'});
  assert.equal(a.storage.getItem(a.BUILDING_SAVE_KEY),raw);
 }
 s=a.store.commit({type:'place',kind:'bench',tileId:'tile-10-15'},{occupiedPlots:[]});
 assert.equal(s.schemaVersion,6);assert.deepEqual(s.cottage,anchor);
 s=a.store.commit({type:'rotate',id:s.objects[0].id},{occupiedPlots:[]});assert.equal(s.schemaVersion,6);
 const before=a.storage.getItem(a.BUILDING_SAVE_KEY);
 assert.throws(()=>a.store.commit({type:'move',id:s.objects[0].id,tileId:'tile-58-22'},{occupiedPlots:[]}),{code:'INVALID_GROUND'});
 assert.equal(a.storage.getItem(a.BUILDING_SAVE_KEY),before);
 s=a.store.commit({type:'plantTree',kind:'shade',tileId:'tile-20-20'},{occupiedPlots:[],roadTiles:[],calendar:{year:1,season:'spring',day:1}});
 assert.equal(s.schemaVersion,6);assert.deepEqual(s.cottage,anchor);assert.deepEqual(a.store.load(),s);
});

test('cottage move rejects missing/stale revisions and incomplete or mismatched building snapshots without writing',async()=>{
 const a=await setup(),original=a.store.load(),good=options(a),before=a.storage.getItem(a.BUILDING_SAVE_KEY);
 const cases=[{...good,expectedRevision:undefined},{...good,expectedRevision:1},{...good,cottageOccupancy:undefined},
  {...good,cottageOccupancy:{...good.cottageOccupancy,buildings:{...good.cottageOccupancy.buildings,materials:{wood:999,stone:8}}}},
  {...good,cottageOccupancy:{...good.cottageOccupancy,buildings:original}}];
 for(const o of cases){assert.throws(()=>a.store.commit(move,o),{code:'REVISION_CONFLICT'});assert.equal(a.storage.getItem(a.BUILDING_SAVE_KEY),before);}
 assert.equal(a.storage.writes,0);
 a.store.commit({type:'place',kind:'bench',tileId:'tile-10-15'},{occupiedPlots:[]});
 const changed=a.storage.getItem(a.BUILDING_SAVE_KEY);
 assert.throws(()=>a.store.commit(move,good),{code:'REVISION_CONFLICT'});assert.equal(a.storage.getItem(a.BUILDING_SAVE_KEY),changed);
});

test('blocked occupancy, malformed commands and out-of-bounds cottage positions have no partial effects',async()=>{
 const a=await setup(),before=a.storage.getItem(a.BUILDING_SAVE_KEY);
 for(const field of ['plots','paths','actors','resources']){
  const o=options(a);delete o.cottageOccupancy[field];
  assert.throws(()=>a.store.commit(move,o),{code:'INVALID_OCCUPANCY'});
 }
 for(const field of ['plots','actors','resources']){
  const o=options(a),blocker={x:2808,y:1100,radius:20};
  if(field==='actors')o.cottageOccupancy.actors[0]=blocker;else o.cottageOccupancy[field].push(blocker);
  assert.throws(()=>a.store.commit(move,o),{code:'OCCUPIED'});
 }
 const path=options(a);path.cottageOccupancy.paths.tiles.push({tileId:'tile-58-22',style:'stone'});
 assert.throws(()=>a.store.commit(move,path),{code:'OCCUPIED'});
 assert.throws(()=>a.store.commit({type:'moveCottage',anchor:{x:0,y:0}},options(a)),{code:'OUT_OF_BOUNDS'});
 assert.throws(()=>a.store.commit({type:'moveCottage',anchor:{x:2808.1,y:1222}},options(a)),{code:'INVALID_ANCHOR'});
 assert.throws(()=>a.store.commit({...move,charge:0},options(a)),{code:'INVALID_COMMAND'});
 assert.equal(a.storage.getItem(a.BUILDING_SAVE_KEY),before);assert.equal(a.storage.writes,0);
});

test('raw snapshot race and storage write failure never overwrite concurrent or saved state',async()=>{
 const a=await setup(),o=options(a),get=a.storage.getItem,concurrent=JSON.stringify({...a.store.load(),revision:1});let reads=0;
 a.storage.getItem=k=>{if(k===a.BUILDING_SAVE_KEY&&++reads===2)a.storage.data.set(k,concurrent);return get(k)};
 assert.throws(()=>a.store.commit(move,o),{code:'REVISION_CONFLICT'});
 assert.equal(a.storage.data.get(a.BUILDING_SAVE_KEY),concurrent);assert.equal(a.storage.writes,0);
 const b=await setup(),before=b.storage.getItem(b.BUILDING_SAVE_KEY),opt=options(b);
 b.storage.setItem=()=>{throw Error('disk full')};
 assert.throws(()=>b.store.commit(move,opt),{code:'STORAGE_WRITE'});
 assert.equal(b.storage.getItem(b.BUILDING_SAVE_KEY),before);assert.equal(b.store.load().revision,0);
});

test('cottage revision overflow and occupied existing furniture are rejected before mutation',async()=>{
 const a=await setup();a.store.commit({type:'place',kind:'bench',tileId:'tile-58-22'},{occupiedPlots:[]});
 const before=a.storage.getItem(a.BUILDING_SAVE_KEY),writes=a.storage.writes;
 assert.throws(()=>a.store.commit(move,options(a)),{code:'OCCUPIED'});
 assert.equal(a.storage.getItem(a.BUILDING_SAVE_KEY),before);assert.equal(a.storage.writes,writes);
 const b=await setup(),full=b.prepareBuildingSnapshotForCottage(b.store.load());full.revision=Number.MAX_SAFE_INTEGER;
 const raw=JSON.stringify(full);b.storage.data.set(b.BUILDING_SAVE_KEY,raw);
 assert.throws(()=>b.store.commit(move,options(b)),{code:'REVISION_LIMIT'});
 assert.equal(b.storage.getItem(b.BUILDING_SAVE_KEY),raw);assert.equal(b.storage.writes,0);
});
