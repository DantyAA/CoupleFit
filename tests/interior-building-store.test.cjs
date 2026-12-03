const {test}=require('node:test');
const assert=require('node:assert/strict');
const mod=import('../game/building-store.mjs');
function memory(){const values=new Map();return {values,writes:0,getItem:k=>values.get(k)??null,setItem(k,v){this.writes++;values.set(k,v)}};}
async function setup(){const api=await mod,storage=memory(),store=api.createBuildingStore({storage,supportsCottageLayout:true,supportsInteriorLayout:true});return {...api,storage,store};}
const homeId='main-cottage',actors=[{id:'person-one',x:5,y:7},{id:'person-two',x:6,y:7}];
const craft=(kind='chair',quantity=1)=>({type:'craftInterior',homeId,kind,quantity});
const action=command=>({type:'interiorAction',homeId,command});
const options=(s,extra={})=>({expectedRevision:s.revision,expectedInteriorRevision:s.interiors?.[homeId]?.revision??0,interiorActors:actors,...extra});
const place={type:'place',kind:'chair',x:1,y:1,rotation:0};
const room=s=>s.interiors[homeId];
function cottageOccupancy(buildings){return {buildings,plots:[],paths:{tiles:[],removedOriginalTiles:[]},actors:[{x:2800,y:1800,radius:20},{x:2900,y:1800,radius:20},{x:3000,y:1800,radius:18}],resources:[]};}

test('first craft migrates lazily and atomically debits materials with owned room inventory',async()=>{
 const a=await setup(),before=a.store.load();
 assert.equal(a.storage.writes,0);assert.equal(before.schemaVersion,1);
 assert.strictEqual(a.INTERIOR_RECIPES.bench,a.BUILDINGS.bench.cost);assert.strictEqual(a.INTERIOR_RECIPES.lantern,a.BUILDINGS.lantern.cost);assert.strictEqual(a.INTERIOR_RECIPES.planter,a.BUILDINGS.planter.cost);
 const s=a.store.commit(craft('chair',2),options(before));
 assert.equal(a.storage.writes,1);assert.equal(s.schemaVersion,7);assert.equal(s.revision,1);assert.deepEqual(s.materials,{wood:8,stone:8});
 assert.deepEqual(Object.keys(s.interiors),[homeId]);assert.equal(room(s).revision,1);assert.equal(room(s).inventory.chair,2);assert.equal(Object.values(room(s).inventory).reduce((x,y)=>x+y,0),2);assert.deepEqual(room(s).furniture,[]);
 assert.deepEqual(s.cottage,{x:525,y:505});assert.deepEqual(s.objects,before.objects);assert.equal(s.nextId,before.nextId);
 assert.deepEqual(a.createBuildingStore({storage:a.storage,supportsCottageLayout:true,supportsInteriorLayout:true}).load(),s);
});

test('furniture actions preserve materials and conserve items through place move rotate reclaim',async()=>{
 const a=await setup();let s=a.store.commit(craft(),options(a.store.load()));const material=s.materials;
 s=a.store.commit(action(place),options(s));assert.equal(room(s).inventory.chair,0);assert.equal(room(s).furniture[0].id,'interior-1');assert.equal(room(s).revision,2);
 s=a.store.commit(action({type:'move',id:'interior-1',x:2,y:2}),options(s));
 s=a.store.commit(action({type:'rotate',id:'interior-1',rotation:90}),options(s));
 assert.equal(room(s).furniture[0].rotation,90);
 s=a.store.commit(action({type:'reclaim',id:'interior-1'}),options(s));
 assert.deepEqual(s.materials,material);assert.equal(room(s).inventory.chair,1);assert.equal(room(s).furniture.length,0);assert.equal(room(s).revision,5);assert.equal(s.revision,5);assert.equal(a.storage.writes,5);
 assert.deepEqual(a.store.load(),s);
});

test('wall and floor create an empty room without furnishing grants or actor requirements',async()=>{
 const a=await setup(),before=a.store.load();let s=a.store.commit(action({type:'wall',finish:'blush'}),{expectedRevision:0,expectedInteriorRevision:0});
 assert.deepEqual(s.materials,before.materials);assert.equal(room(s).wallFinish,'blush');assert.equal(Object.values(room(s).inventory).reduce((x,y)=>x+y,0),0);
 s=a.store.commit(action({type:'floor',finish:'maple'}),{expectedRevision:1,expectedInteriorRevision:1});
 assert.equal(room(s).floorFinish,'maple');assert.equal(s.revision,2);assert.equal(room(s).revision,2);assert.equal(a.storage.writes,2);
});

test('schema7 requires both capabilities while schema1 through6 remain read-only until actual mutation',async()=>{
 const a=await setup();
 for(const opts of [{},{supportsInteriorLayout:true},{supportsCottageLayout:true}]){
  const old=a.createBuildingStore({storage:a.storage,...opts});assert.equal(old.load().schemaVersion,1);
  assert.throws(()=>old.commit(craft(),{expectedRevision:0}));assert.equal(a.storage.writes,0);
 }
 const v6=a.store.commit({type:'moveCottage',anchor:{x:2808,y:1222}},{expectedRevision:0,cottageOccupancy:cottageOccupancy(a.prepareBuildingSnapshotForCottage(a.store.load()))});
 const raw6=a.storage.getItem(a.BUILDING_SAVE_KEY);assert.equal(v6.schemaVersion,6);
 assert.equal(a.store.load().schemaVersion,6);assert.equal(a.storage.getItem(a.BUILDING_SAVE_KEY),raw6);
 const s=a.store.commit(craft(),options(v6)),raw=a.storage.getItem(a.BUILDING_SAVE_KEY),writes=a.storage.writes;
 assert.deepEqual(s.cottage,v6.cottage);
 for(const opts of [{},{supportsCottageLayout:true},{supportsInteriorLayout:true}]){
  const old=a.createBuildingStore({storage:a.storage,...opts});
  assert.throws(()=>old.load());assert.throws(()=>old.commit({type:'remove',id:'object-1'},{expectedRevision:s.revision}));
  assert.equal(a.storage.getItem(a.BUILDING_SAVE_KEY),raw);assert.equal(a.storage.writes,writes);
 }
});

test('invalid craft, insufficient materials and first action failures do not create or debit a room',async()=>{
 const a=await setup(),before=a.storage.getItem(a.BUILDING_SAVE_KEY);
 for(const command of [craft('unknown'),craft('chair',0),craft('chair',100),craft('chair',1.5),{...craft(),homeId:'other-home'},{...craft(),extra:true},craft('bed',2),action({...place,kind:'bed'}),action({type:'cancel'}),action({type:'wall',finish:'unknown'})]){
  assert.throws(()=>a.store.commit(command,options(a.store.load())));assert.equal(a.storage.getItem(a.BUILDING_SAVE_KEY),before);assert.equal(a.storage.writes,0);
 }
 assert.equal(a.store.load().schemaVersion,1);
 assert.throws(()=>a.store.commit(craft(),{}),{code:'REVISION_CONFLICT'});
 assert.throws(()=>a.store.commit(action({type:'wall',finish:'sage'}),{expectedRevision:0}),{code:'REVISION_CONFLICT'});
});

test('fresh nonempty actors and both revisions are mandatory for actual furnishing writes',async()=>{
 const a=await setup();let s=a.store.commit(craft(),options(a.store.load()));const raw=a.storage.getItem(a.BUILDING_SAVE_KEY),writes=a.storage.writes;
 for(const o of [options(s,{expectedRevision:0}),options(s,{expectedInteriorRevision:0}),options(s,{expectedInteriorRevision:undefined}),options(s,{interiorActors:undefined}),options(s,{interiorActors:[]}),options(s,{interiorActors:[{id:'a',x:1,y:1}]})]){
  assert.throws(()=>a.store.commit(action(place),o));assert.equal(a.storage.getItem(a.BUILDING_SAVE_KEY),raw);assert.equal(a.storage.writes,writes);
 }
 assert.throws(()=>a.store.commit({...action(place),homeId:'other-home'},options(s)),{code:'HOME_MISMATCH'});
 s=a.store.commit(action(place),options(s));const after=a.storage.getItem(a.BUILDING_SAVE_KEY);
 assert.throws(()=>a.store.commit(action({type:'move',id:'interior-1',x:2,y:2}),options(s,{interiorActors:[]})),{code:'INVALID_ACTORS'});
 assert.equal(a.storage.getItem(a.BUILDING_SAVE_KEY),after);
});

test('interior quota and revision exhaustion preserve materials and exact raw snapshot',async()=>{
 const a=await setup();let s=a.store.commit(craft(),options(a.store.load()));
 for(const [field,value,code] of [['inventory',999,'INVENTORY_LIMIT'],['revision',Number.MAX_SAFE_INTEGER,'REVISION_LIMIT']]){
  const altered=JSON.parse(JSON.stringify(s));if(field==='inventory')room(altered).inventory.chair=value;else room(altered).revision=value;
  const raw=JSON.stringify(altered);a.storage.values.set(a.BUILDING_SAVE_KEY,raw);const writes=a.storage.writes;
  assert.throws(()=>a.store.commit(craft(),options(altered)),{code});assert.equal(a.storage.getItem(a.BUILDING_SAVE_KEY),raw);assert.equal(a.storage.writes,writes);
 }
 const exhausted={...s,revision:Number.MAX_SAFE_INTEGER},raw=JSON.stringify(exhausted);a.storage.values.set(a.BUILDING_SAVE_KEY,raw);
 assert.throws(()=>a.store.commit(craft(),options(exhausted)),{code:'REVISION_LIMIT'});assert.equal(a.storage.getItem(a.BUILDING_SAVE_KEY),raw);
});

test('malformed rooms and unknown homes are rejected on load, not silently reset',async()=>{
 const a=await setup(),s=a.store.commit(craft(),options(a.store.load()));
 const variants=[{},{...s.interiors,unknown:room(s)},{[homeId]:{...room(s),homeId:'other'}},{[homeId]:{...room(s),inventory:{chair:1}}},{[homeId]:{...room(s),schemaVersion:2}},{[homeId]:{...room(s),wallFinish:'unknown'}},{[homeId]:{...room(s),nextId:2,furniture:[{id:'interior-1',kind:'chair',x:5,y:7,rotation:0}]}}];
 for(const interiors of variants){const raw=JSON.stringify({...s,interiors});a.storage.values.set(a.BUILDING_SAVE_KEY,raw);const writes=a.storage.writes;
  assert.throws(()=>a.store.load(),{code:'CORRUPT_SAVE'});assert.throws(()=>a.store.commit(craft(),options(s)),{code:'CORRUPT_SAVE'});assert.equal(a.storage.getItem(a.BUILDING_SAVE_KEY),raw);assert.equal(a.storage.writes,writes);
 }
});

test('moving cottage and outdoor changes retain every room field and schema7',async()=>{
 const a=await setup();let s=a.store.commit(craft('bench'),options(a.store.load()));s=a.store.commit(action({type:'place',kind:'bench',x:1,y:1,rotation:90}),options(s));
 const interior=JSON.parse(JSON.stringify(s.interiors)),prepared=a.prepareBuildingSnapshotForCottage(s);assert.equal(prepared.schemaVersion,7);assert.deepEqual(prepared,s);
 s=a.store.commit({type:'moveCottage',anchor:{x:2808,y:1222}},{expectedRevision:s.revision,cottageOccupancy:cottageOccupancy(prepared)});
 assert.equal(s.schemaVersion,7);assert.deepEqual(s.interiors,interior);assert.equal(s.revision,3);
 s=a.store.commit({type:'place',kind:'bench',tileId:'tile-10-15'},{expectedRevision:s.revision,occupiedPlots:[]});assert.equal(s.schemaVersion,7);assert.deepEqual(s.interiors,interior);assert.deepEqual(a.store.load(),s);
});

test('raw race and failed single write cannot consume materials or persist half a room',async()=>{
 const a=await setup(),s=a.store.load(),get=a.storage.getItem;let reads=0;const concurrent=JSON.stringify({...s,revision:1});
 a.storage.getItem=k=>{if(k===a.BUILDING_SAVE_KEY&&++reads===2)a.storage.values.set(k,concurrent);return get(k)};
 assert.throws(()=>a.store.commit(craft(),options(s)),{code:'REVISION_CONFLICT'});assert.equal(a.storage.values.get(a.BUILDING_SAVE_KEY),concurrent);assert.equal(a.storage.writes,0);
 const b=await setup(),before=b.store.load();b.storage.setItem=()=>{throw Error('quota')};
 assert.throws(()=>b.store.commit(craft(),options(before)),{code:'STORAGE_WRITE'});assert.equal(b.storage.getItem(b.BUILDING_SAVE_KEY),null);assert.deepEqual(b.store.load(),before);
});

test('legacy schema2 through5 read without writes and migrate only on successful paid crafting',async()=>{
 for(const version of [2,3,4,5]){
  const a=await setup(),s=a.prepareBuildingSnapshotForCottage(a.store.load());s.schemaVersion=version;
  if(version<5)delete s.removedOriginalTiles;if(version<4)delete s.originalTrees;if(version<3)delete s.trees;
  const raw=JSON.stringify(s);a.storage.values.set(a.BUILDING_SAVE_KEY,raw);
  assert.equal(a.store.load().schemaVersion,version);assert.equal(a.storage.writes,0);assert.equal(a.storage.getItem(a.BUILDING_SAVE_KEY),raw);
  const next=a.store.commit(craft(),options(s));assert.equal(next.schemaVersion,7);assert.equal(next.materials.wood,s.materials.wood-2);assert.equal(a.storage.writes,1);
 }
});

test('wood and stone recipes debit exact quantities, and discarded layout previews save nothing',async()=>{
 const a=await setup();let s=a.store.commit(craft('bed'),options(a.store.load()));assert.deepEqual(s.materials,{wood:4,stone:6});
 s=a.store.commit(craft('lantern'),options(s));assert.deepEqual(s.materials,{wood:2,stone:4});assert.equal(room(s).inventory.bed,1);assert.equal(room(s).inventory.lantern,1);
 const raw=a.storage.getItem(a.BUILDING_SAVE_KEY),writes=a.storage.writes;
 const {applyInteriorLayout}=await import('../game/interior-layout.mjs');
 const preview=applyInteriorLayout(room(s),{type:'place',kind:'bed',x:1,y:1,rotation:0},{homeId,expectedRevision:room(s).revision,actors});
 assert.equal(preview.ok,true);assert.equal(preview.next.inventory.bed,0); // user cancels by discarding preview
 assert.equal(a.storage.getItem(a.BUILDING_SAVE_KEY),raw);assert.equal(a.storage.writes,writes);assert.deepEqual(a.store.load(),s);
 assert.throws(()=>a.store.commit(craft('bed'),options(s)),{code:'INSUFFICIENT_MATERIALS'});assert.equal(a.storage.getItem(a.BUILDING_SAVE_KEY),raw);
});
