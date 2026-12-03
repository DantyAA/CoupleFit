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
 for(const id of ['tile-20-20','tile-22-20','tile-24-20'])store.commit({type:'place',kind:'bench',tileId:id},{occupiedPlots:[]});
 const before=storage.getItem(BUILDING_SAVE_KEY);
 assert.throws(()=>store.commit({type:'place',kind:'bench',tileId:'tile-26-20'},{occupiedPlots:[]}),{code:'INSUFFICIENT_MATERIALS'});
 assert.throws(()=>store.commit({type:'remove',id:'object-1'},{expectedRevision:0}),{code:'REVISION_CONFLICT'});
 assert.equal(storage.getItem(BUILDING_SAVE_KEY),before);
});

test('moving checks the destination and revision without charging or losing furniture',async()=>{
 const {createBuildingStore,BUILDING_SAVE_KEY}=await modulePromise,storage=memory(),store=createBuildingStore({storage});
 let s=store.commit({type:'place',kind:'bench',tileId:'tile-10-15'},{occupiedPlots:[]});
 s=store.commit({type:'place',kind:'lantern',tileId:'tile-8-15'},{expectedRevision:s.revision,occupiedPlots:[]});
 const before=storage.getItem(BUILDING_SAVE_KEY),move=tileId=>({type:'move',id:'object-1',tileId});
 assert.throws(()=>store.commit(move('tile-8-15'),{expectedRevision:s.revision,occupiedPlots:[]}),{code:'OCCUPIED'});
 assert.throws(()=>store.commit(move('tile-13-15'),{expectedRevision:s.revision,occupiedPlots:[]}),{code:'INVALID_GROUND'});
 assert.throws(()=>store.commit(move('tile-9-15'),{expectedRevision:s.revision,occupiedPlots:[{x:456,y:744}]}),{code:'FARM_OCCUPIED'});
 assert.throws(()=>store.commit(move('tile-9-15'),{expectedRevision:s.revision-1,occupiedPlots:[]}),{code:'REVISION_CONFLICT'});
 assert.throws(()=>store.commit(move('tile-9-15'),{expectedRevision:s.revision}),{code:'INVALID_OCCUPANCY'});
 assert.throws(()=>store.commit({type:'move',id:'object-99',tileId:'tile-9-15'},{occupiedPlots:[]}),{code:'NOT_FOUND'});
 assert.equal(storage.getItem(BUILDING_SAVE_KEY),before);
 const moved=store.commit(move('tile-9-15'),{expectedRevision:s.revision,occupiedPlots:[]});
 assert.deepEqual(moved.materials,s.materials);
 assert.deepEqual(moved.objects,[{id:'object-1',kind:'bench',tileId:'tile-9-15'},{id:'object-2',kind:'lantern',tileId:'tile-8-15'}]);
 assert.deepEqual(createBuildingStore({storage}).load(),moved);
});

test('placement validation fails closed on malformed furniture snapshots',async()=>{
 const {checkBuildingPlacement}=await modulePromise;
 for(const objects of [[null],[{}],[{id:'object-1',tileId:'bad'}]])
  assert.equal(checkBuildingPlacement('tile-10-15',{kind:'bench',objects,occupiedPlots:[]}).code,'INVALID_OCCUPANCY');
});

test('a neighboring farm plot blocks the overlapping bench footprint but permits a lantern',async()=>{
 const {checkBuildingPlacement}=await modulePromise;
 const occupiedPlots=[{x:456,y:744}];
 assert.equal(checkBuildingPlacement('tile-10-15',{kind:'bench',occupiedPlots}).code,'FARM_OCCUPIED');
 assert.equal(checkBuildingPlacement('tile-10-15',{kind:'lantern',occupiedPlots}).ok,true);
});

test('furniture placement checks actual footprints and preserves overlapping legacy layouts',async()=>{
 const {createBuildingStore,BUILDING_SAVE_KEY,checkBuildingPlacement}=await modulePromise,storage=memory(),store=createBuildingStore({storage});
 const legacy={schemaVersion:1,revision:0,nextId:3,materials:{wood:4,stone:8},objects:[
  {id:'object-1',kind:'bench',tileId:'tile-20-20'}, {id:'object-2',kind:'bench',tileId:'tile-21-20'}]};
 storage.setItem(BUILDING_SAVE_KEY,JSON.stringify(legacy));
 assert.deepEqual(store.load().objects,legacy.objects);
 const before=storage.getItem(BUILDING_SAVE_KEY);
 assert.throws(()=>store.commit({type:'place',kind:'bench',tileId:'tile-22-20'},{occupiedPlots:[]}),{code:'OCCUPIED'});
 assert.throws(()=>store.commit({type:'move',id:'object-1',tileId:'tile-22-20'},{occupiedPlots:[]}),{code:'OCCUPIED'});
 assert.equal(storage.getItem(BUILDING_SAVE_KEY),before);
 const moved=store.commit({type:'move',id:'object-1',tileId:'tile-18-20'},{occupiedPlots:[]});
 assert.equal(moved.objects[0].tileId,'tile-18-20');
 assert.equal(checkBuildingPlacement('tile-19-20',{kind:'lantern',objects:moved.objects,occupiedPlots:[]}).ok,true);
 assert.equal(checkBuildingPlacement('tile-18-20',{kind:'bench',objects:moved.objects,ignoreId:'object-1',occupiedPlots:[]}).ok,true);
 assert.equal(checkBuildingPlacement('tile-19-20',{objects:[],occupiedPlots:[]}).code,'INVALID_OCCUPANCY');
 assert.equal(store.commit({type:'remove',id:'object-2'}).objects.length,1);
 const store2=createBuildingStore({storage:memory()});
 const s=store2.commit({type:'place',kind:'bench',tileId:'tile-20-20'},{occupiedPlots:[]});
 assert.throws(()=>store2.commit({type:'place',kind:'bench',tileId:'tile-21-20'},{occupiedPlots:[]}),{code:'OCCUPIED'});
 assert.equal(store2.commit({type:'place',kind:'lantern',tileId:'tile-21-20'},{expectedRevision:s.revision,occupiedPlots:[]}).objects.length,2);
});

test('malformed and newer saves, storage failure and conflicting writes fail safely',async()=>{
 const {createBuildingStore,BUILDING_SAVE_KEY}=await modulePromise,storage=memory(),store=createBuildingStore({storage});
 for(const [raw,code] of [['{bad','CORRUPT_SAVE'],['{"schemaVersion":3}','CORRUPT_SAVE'],['{"schemaVersion":999}','UNSUPPORTED_SCHEMA']]){
  storage.setItem(BUILDING_SAVE_KEY,raw);assert.throws(()=>store.load(),{code});assert.throws(()=>store.commit({type:'remove',id:'object-1'}),{code});assert.equal(storage.getItem(BUILDING_SAVE_KEY),raw);
 }
 assert.throws(()=>createBuildingStore({storage:{getItem:()=>null,setItem(){throw Error('full')}}}).commit({type:'place',kind:'bench',tileId:'tile-10-15'},{occupiedPlots:[]}),{code:'STORAGE_WRITE'});
 let reads=0,written=false;const racing=createBuildingStore({storage:{getItem(){return ++reads===1?null:'changed'},setItem(){written=true}}});
 assert.throws(()=>racing.commit({type:'place',kind:'bench',tileId:'tile-10-15'},{occupiedPlots:[]}),{code:'REVISION_CONFLICT'});assert.equal(written,false);
});

test('resource collection migrates old saves and persists cooldown with material reward',async()=>{
 const {createBuildingStore,BUILDING_SAVE_KEY,RESOURCE_NODES}=await modulePromise,storage=memory();
 const old={schemaVersion:1,revision:3,nextId:2,materials:{wood:7,stone:8},objects:[{id:'object-1',kind:'bench',tileId:'tile-10-15'}]};
 const original=JSON.stringify(old);storage.setItem(BUILDING_SAVE_KEY,original);
 const store=createBuildingStore({storage}),day=n=>({year:1,season:'spring',day:n});
 assert.deepEqual(store.load().resourceReadyDays,{});assert.equal(storage.getItem(BUILDING_SAVE_KEY),original);
 const node=RESOURCE_NODES['tree-west'];
 let s=store.commit({type:'gather',nodeId:'tree-west'},{expectedRevision:3,calendar:day(1),playerPosition:{x:node.x,y:node.y}});
 assert.deepEqual(s.materials,{wood:10,stone:8});assert.equal(s.resourceReadyDays['tree-west'],3);assert.deepEqual(s.objects,old.objects);
 const before=storage.getItem(BUILDING_SAVE_KEY);
 for(const n of [1,2,3])assert.throws(()=>store.commit({type:'gather',nodeId:'tree-west'},{calendar:day(n),playerPosition:node}),{code:'RESOURCE_RESTING'});
 assert.equal(storage.getItem(BUILDING_SAVE_KEY),before);
 s=store.commit({type:'gather',nodeId:'tree-west'},{expectedRevision:s.revision,calendar:day(4),playerPosition:node});
 assert.equal(s.materials.wood,13);assert.equal(s.resourceLastDay,3);
 assert.throws(()=>store.commit({type:'gather',nodeId:'stone-south'},{calendar:day(2),playerPosition:RESOURCE_NODES['stone-south']}),{code:'DAY_ROLLBACK'});
 assert.deepEqual(createBuildingStore({storage}).load(),s);
});

test('resource collection checks location, day and conflicts before writing',async()=>{
 const {createBuildingStore,BUILDING_SAVE_KEY,RESOURCE_NODES,resourceDay}=await modulePromise,storage=memory(),store=createBuildingStore({storage});
 const cmd={type:'gather',nodeId:'stone-south'},node=RESOURCE_NODES[cmd.nodeId],calendar={year:1,season:'winter',day:28};
 assert.equal(resourceDay(calendar),111);assert.equal(resourceDay({year:2,season:'spring',day:1}),112);
 assert.throws(()=>store.commit(cmd,{calendar,playerPosition:{x:node.x+101,y:node.y}}),{code:'TOO_FAR'});
 assert.throws(()=>store.commit(cmd,{calendar:{year:1,season:'winter',day:29},playerPosition:node}),{code:'INVALID_DAY'});
 assert.throws(()=>store.commit({type:'gather',nodeId:'unknown'},{calendar,playerPosition:node}),{code:'INVALID_COMMAND'});
 assert.throws(()=>store.commit(cmd,{expectedRevision:2,calendar,playerPosition:node}),{code:'REVISION_CONFLICT'});
 assert.equal(storage.getItem(BUILDING_SAVE_KEY),null);
 const s=store.commit(cmd,{calendar,playerPosition:node});assert.deepEqual(s.materials,{wood:12,stone:10});
 assert.equal(s.resourceReadyDays[cmd.nodeId],113);
 assert.throws(()=>store.commit(cmd,{calendar:{year:2,season:'spring',day:1},playerPosition:node}),{code:'RESOURCE_RESTING'});
 assert.equal(store.commit(cmd,{calendar:{year:2,season:'spring',day:2},playerPosition:node}).materials.stone,12);
});

test('coercible arrays cannot bypass furniture and resource validation',async()=>{
 const {createBuildingStore,BUILDING_SAVE_KEY,RESOURCE_NODES}=await modulePromise,storage=memory(),store=createBuildingStore({storage});
 assert.throws(()=>store.commit({type:'place',kind:['bench'],tileId:'tile-10-15'},{occupiedPlots:[]}),{code:'INVALID_COMMAND'});
 assert.throws(()=>store.commit({type:'place',kind:'bench',tileId:['tile-10-15']},{occupiedPlots:[]}),{code:'INVALID_GROUND'});
 assert.throws(()=>store.commit({type:'gather',nodeId:['tree-west']},{calendar:{year:1,season:'spring',day:1},playerPosition:RESOURCE_NODES['tree-west']}),{code:'INVALID_COMMAND'});
 assert.equal(storage.getItem(BUILDING_SAVE_KEY),null);
 for(const object of [
  {id:'object-1',kind:['bench'],tileId:'tile-10-15'},
  {id:'object-1',kind:'bench',tileId:['tile-10-15']}
 ]){
  const raw=JSON.stringify({schemaVersion:1,revision:0,nextId:2,materials:{wood:8,stone:8},objects:[object]});
  storage.setItem(BUILDING_SAVE_KEY,raw);
  assert.throws(()=>store.load(),{code:'CORRUPT_SAVE'});
  assert.throws(()=>store.commit({type:'remove',id:'object-1'}),{code:'CORRUPT_SAVE'});
  assert.equal(storage.getItem(BUILDING_SAVE_KEY),raw);
 }
});

test('reclaim and revision overflow leave the existing save intact',async()=>{
 const {createBuildingStore,BUILDING_SAVE_KEY}=await modulePromise,storage=memory(),store=createBuildingStore({storage});
 const save={schemaVersion:1,revision:1,nextId:2,materials:{wood:Number.MAX_SAFE_INTEGER,stone:0},objects:[{id:'object-1',kind:'bench',tileId:'tile-10-15'}]};
 let raw=JSON.stringify(save);storage.setItem(BUILDING_SAVE_KEY,raw);
 assert.throws(()=>store.commit({type:'remove',id:'object-1'}),{code:'MATERIAL_LIMIT'});
 assert.equal(storage.getItem(BUILDING_SAVE_KEY),raw);
 save.revision=Number.MAX_SAFE_INTEGER;save.materials.wood=10;raw=JSON.stringify(save);storage.setItem(BUILDING_SAVE_KEY,raw);
 assert.throws(()=>store.commit({type:'remove',id:'object-1'}),{code:'REVISION_LIMIT'});
 assert.equal(storage.getItem(BUILDING_SAVE_KEY),raw);
});
