const {test}=require('node:test');
const assert=require('node:assert/strict');
const modulePromise=import('../game/building-store.mjs');
function memory(){const data=new Map();return {getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),data};}

test('placing, moving and reclaiming furniture persists atomically with materials',async()=>{
 const {createBuildingStore,BUILDING_SAVE_KEY}=await modulePromise,storage=memory(),store=createBuildingStore({storage});
 storage.setItem('couplefit-overworld-2d-v1','preserve');
 let s=store.load();assert.deepEqual(s.materials,{wood:12,stone:8});
 s=store.commit({type:'place',kind:'bench',tileId:'tile-10-15'},{expectedRevision:s.revision,occupiedPlots:[]});
 assert.deepEqual(s.materials,{wood:8,stone:8});assert.equal(s.objects[0].tileId,'tile-10-15');
 s=store.commit({type:'move',id:'object-1',tileId:'tile-9-15'},{expectedRevision:s.revision,occupiedPlots:[]});
 assert.equal(s.objects[0].tileId,'tile-9-15');assert.deepEqual(s.materials,{wood:8,stone:8});
 assert.deepEqual(createBuildingStore({storage}).load(),s);
 s=store.commit({type:'remove',id:'object-1'},{expectedRevision:s.revision});
 assert.deepEqual(s.materials,{wood:12,stone:8});assert.deepEqual(s.objects,[]);
 assert.equal(storage.getItem('couplefit-overworld-2d-v1'),'preserve');assert.ok(storage.getItem(BUILDING_SAVE_KEY));
});

test('rejects roads, occupied furniture and both legacy and tile farm plots',async()=>{
 const {createBuildingStore,BUILDING_SAVE_KEY}=await modulePromise,storage=memory(),store=createBuildingStore({storage});
 assert.throws(()=>store.commit({type:'place',kind:'bench',tileId:'tile-10-15'}),{code:'INVALID_OCCUPANCY'});
 assert.throws(()=>store.commit({type:'place',kind:'bench',tileId:'tile-13-15'},{occupiedPlots:[]}),{code:'INVALID_GROUND'});
 assert.throws(()=>store.commit({type:'place',kind:'bench',tileId:'tile-10-15'},{occupiedPlots:[{x:504,y:744}]}),{code:'FARM_OCCUPIED'});
 assert.throws(()=>store.commit({type:'place',kind:'bench',tileId:'tile-10-15'},{occupiedPlots:[{x:475,y:720}]}),{code:'FARM_OCCUPIED'});
 let s=store.commit({type:'place',kind:'bench',tileId:'tile-10-15'},{occupiedPlots:[]});const before=storage.getItem(BUILDING_SAVE_KEY);
 assert.throws(()=>store.commit({type:'place',kind:'lantern',tileId:'tile-10-15'},{occupiedPlots:[]}),{code:'OCCUPIED'});
 assert.throws(()=>store.commit({type:'move',id:'object-1',tileId:'tile-9-15'},{occupiedPlots:[{x:456,y:744}]}),{code:'FARM_OCCUPIED'});
 assert.equal(storage.getItem(BUILDING_SAVE_KEY),before);assert.equal(s.objects.length,1);
});

test('insufficient materials and stale revisions never change the save',async()=>{
 const {createBuildingStore,BUILDING_SAVE_KEY}=await modulePromise,storage=memory(),store=createBuildingStore({storage});
 for(const id of ['tile-7-15','tile-8-15','tile-9-15'])store.commit({type:'place',kind:'bench',tileId:id},{occupiedPlots:[]});
 const before=storage.getItem(BUILDING_SAVE_KEY);
 assert.throws(()=>store.commit({type:'place',kind:'bench',tileId:'tile-10-15'},{occupiedPlots:[]}),{code:'INSUFFICIENT_MATERIALS'});
 assert.throws(()=>store.commit({type:'remove',id:'object-1'},{expectedRevision:0}),{code:'REVISION_CONFLICT'});
 assert.equal(storage.getItem(BUILDING_SAVE_KEY),before);
});

test('malformed and newer saves, storage failure and conflicting writes fail safely',async()=>{
 const {createBuildingStore,BUILDING_SAVE_KEY}=await modulePromise,storage=memory(),store=createBuildingStore({storage});
 for(const [raw,code] of [['{bad','CORRUPT_SAVE'],['{"schemaVersion":2}','UNSUPPORTED_SCHEMA']]){
  storage.setItem(BUILDING_SAVE_KEY,raw);assert.throws(()=>store.load(),{code});assert.throws(()=>store.commit({type:'remove',id:'object-1'}),{code});assert.equal(storage.getItem(BUILDING_SAVE_KEY),raw);
 }
 assert.throws(()=>createBuildingStore({storage:{getItem:()=>null,setItem(){throw Error('full')}}}).commit({type:'place',kind:'bench',tileId:'tile-10-15'},{occupiedPlots:[]}),{code:'STORAGE_WRITE'});
 let reads=0,written=false;const racing=createBuildingStore({storage:{getItem(){return ++reads===1?null:'changed'},setItem(){written=true}}});
 assert.throws(()=>racing.commit({type:'place',kind:'bench',tileId:'tile-10-15'},{occupiedPlots:[]}),{code:'REVISION_CONFLICT'});assert.equal(written,false);
});
