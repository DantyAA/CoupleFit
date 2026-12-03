const test=require('node:test'),assert=require('node:assert/strict');
const building=import('../game/building-store.mjs'),host=import('../game/fence-host.mjs');
const caps={supportsCottageLayout:true,supportsInteriorLayout:true,supportsInteriorDecorations:true,supportsKitchenStations:true,supportsHouseDesign:true,supportsGarden:true,supportsResourceClumps:true,supportsFences:true};
const calendar={year:1,season:'spring',day:1};
function memory(){const data=new Map(),writes=[];return{data,writes,getItem:k=>data.get(k)??null,setItem:(k,v)=>{data.set(k,v);writes.push(k);}};}
function actors(self={x:840,y:960},extra={}){return[{id:'self',radius:16,...self},{id:'partner',x:900,y:1000,radius:16,...extra.partner},{id:'cat',x:920,y:1000,radius:16,...extra.cat}];}
async function setup(){const m=await building,storage=memory();storage.data.set('synthetic-health','health-must-stay');const store=m.createBuildingStore({storage,...caps});return{m,storage,store};}
function commit(store,command,extra={}){const state=store.load();return store.commit({type:'fenceAction',command},{expectedRevision:state.revision,occupiedPlots:[],roadTiles:[],calendar,playerPosition:{x:840,y:960},fenceActors:actors(),...extra});}
async function gate(){const x=await setup();for(const col of [16,17,18])commit(x.store,{type:'place',tileId:`tile-${col}-18`});const state=commit(x.store,{type:'installGate',id:'fence-2'});return{...x,state};}

test('first fence uses one write, creates schema11 without spawning any resource clump',async()=>{
 const {m,storage,store}=await setup();assert.equal(storage.writes.length,0);assert.equal(store.load().fences,undefined);
 const s=commit(store,{type:'place',tileId:'tile-17-18'});
 assert.equal(s.schemaVersion,11);assert.equal(s.resourceClumps,null);assert.equal(s.fences.entities.length,1);assert.equal(s.materials.wood,10);assert.deepEqual(s.fences.inventory,{woodFence:0,gateKit:0});
 assert.deepEqual(storage.writes,[m.BUILDING_SAVE_KEY]);assert.equal(storage.getItem('synthetic-health'),'health-must-stay');assert.deepEqual(store.load(),s);
 const {resourceClumpObstacles,resourceClumpOccupiedPlots}=await import('../game/resource-clump-host.mjs');assert.deepEqual(resourceClumpObstacles(null),[]);assert.deepEqual(resourceClumpOccupiedPlots(null),[]);
});

test('fresh removal returns the actual fence item and replacement consumes it before wood',async()=>{
 const {store}=await setup();let s=commit(store,{type:'place',tileId:'tile-17-18'});const wood=s.materials.wood;
 s=commit(store,{type:'remove',id:'fence-1'});assert.equal(s.fences.entities.length,0);assert.equal(s.fences.inventory.woodFence,1);assert.equal(s.materials.wood,wood);
 s=commit(store,{type:'place',tileId:'tile-18-18'});assert.equal(s.fences.inventory.woodFence,0);assert.equal(s.materials.wood,wood);
});

test('connected gate installs, opens, remains reserved and refunds a reusable gate kit',async()=>{
 const {store,state}=await gate(),h=await host;assert.equal(state.materials.wood,2);assert(state.fences.entities[1].isGate);
 let s=commit(store,{type:'toggleGate',id:'fence-2',open:true});assert.equal(s.fences.entities[1].gatePosition,88);assert.equal(h.fenceObstacles(s.fences).length,2);assert.equal(h.fenceOccupiedPlots(s.fences).length,3);
 s=commit(store,{type:'remove',id:'fence-2'});assert.equal(s.fences.inventory.gateKit,1);assert.equal(s.materials.wood,2);
});

test('gate closing refuses each human or cat and preserves whole snapshot',async()=>{
 for(const occupant of ['self','partner','cat']){
  const {store,m,storage}=await gate();commit(store,{type:'toggleGate',id:'fence-2',open:true});const raw=storage.getItem(m.BUILDING_SAVE_KEY);
  const occupancy=actors();Object.assign(occupancy.find(a=>a.id===occupant),{x:840,y:888});
  assert.throws(()=>commit(store,{type:'toggleGate',id:'fence-2',open:false},{fenceActors:occupancy}),{code:'GATE_OCCUPIED'});assert.equal(storage.getItem(m.BUILDING_SAVE_KEY),raw);
 }
});

test('paired gates reject closing when partner occupies the paired half, atomically',async()=>{
 const {m,store,storage}=await setup();
 // Seed enough ordinary construction wood, not real health/game cloud data.
 let s=store.load();s.materials.wood=30;storage.data.set(m.BUILDING_SAVE_KEY,JSON.stringify(s));
 for(const col of [16,17,18,19])commit(store,{type:'place',tileId:`tile-${col}-18`},{playerPosition:{x:888,y:960},fenceActors:actors({x:888,y:960})});
 commit(store,{type:'installGate',id:'fence-2'});commit(store,{type:'installGate',id:'fence-3'});s=commit(store,{type:'toggleGate',id:'fence-2',open:true});assert.equal(s.fences.entities[1].gatePosition,88);assert.equal(s.fences.entities[2].gatePosition,88);
 const raw=storage.getItem(m.BUILDING_SAVE_KEY);
 assert.throws(()=>commit(store,{type:'toggleGate',id:'fence-2',open:false},{fenceActors:actors(undefined,{partner:{x:888,y:888}})}),{code:'GATE_OCCUPIED'});assert.equal(storage.getItem(m.BUILDING_SAVE_KEY),raw);
});

test('placement rejects actors, incomplete actors, occupied soil and player roads with no write',async()=>{
 const {store,storage}=await setup();
 for(const opts of [{fenceActors:actors({x:840,y:888})},{fenceActors:actors().slice(0,2)},{occupiedPlots:[{x:840,y:888}]},{roadTiles:['tile-17-18']}]){
  assert.throws(()=>commit(store,{type:'place',tileId:'tile-17-18'},opts));assert.equal(storage.writes.length,0);
 }
 assert.throws(()=>commit(store,{type:'place',tileId:'tile-12-12'}),e=>['TOO_FAR','FENCE_GROUND'].includes(e.code));assert.equal(storage.writes.length,0);
});

test('insufficient wood, invalid gate connection and stale revision cannot partially charge',async()=>{
 const {store,m,storage}=await setup();let s=commit(store,{type:'place',tileId:'tile-17-18'});const raw=storage.getItem(m.BUILDING_SAVE_KEY);
 assert.throws(()=>commit(store,{type:'installGate',id:'fence-1'}),{code:'INVALID_GATE_CONNECTION'});assert.equal(storage.getItem(m.BUILDING_SAVE_KEY),raw);
 assert.throws(()=>store.commit({type:'fenceAction',command:{type:'remove',id:'fence-1'}},{expectedRevision:0,fenceActors:actors(),playerPosition:{x:840,y:960}}),{code:'REVISION_CONFLICT'});
 s.materials.wood=1;storage.data.set(m.BUILDING_SAVE_KEY,JSON.stringify(s));const low=storage.getItem(m.BUILDING_SAVE_KEY);assert.throws(()=>commit(store,{type:'place',tileId:'tile-18-18'}),{code:'INSUFFICIENT_MATERIALS'});assert.equal(storage.getItem(m.BUILDING_SAVE_KEY),low);
});

test('repair consumes one same-kind fence and source queue/tick restores health together',async()=>{
 const {store,m,storage}=await setup();let s=commit(store,{type:'place',tileId:'tile-17-18'});s.fences.entities[0].health=0;storage.data.set(m.BUILDING_SAVE_KEY,JSON.stringify(s));const before=s.materials.wood;
 s=commit(store,{type:'repair',id:'fence-1'});assert.equal(s.materials.wood,before-2);assert(s.fences.entities[0].health>1);assert.equal(s.fences.entities[0].repairQueued,false);
 const raw=storage.getItem(m.BUILDING_SAVE_KEY);assert.throws(()=>commit(store,{type:'repair',id:'fence-1'}),{code:'CANNOT_REPAIR'});assert.equal(storage.getItem(m.BUILDING_SAVE_KEY),raw);
});

test('schema10 resource damage is retained when fence makes schema11, then mining still works',async()=>{
 const {store}=await setup();let s=store.commit({type:'strikeResourceClump',id:'natural-mine-rock-1',tool:'pickaxe',swingTicker:1},{expectedRevision:0,occupiedPlots:[],roadTiles:[],calendar,playerPosition:{x:1080,y:1200},resourceClumpActorId:'self'});const original=structuredClone(s.resourceClumps);
 s=commit(store,{type:'place',tileId:'tile-17-18'});assert.equal(s.schemaVersion,11);assert.deepEqual(s.resourceClumps,original);
 s=store.commit({type:'strikeResourceClump',id:'natural-mine-rock-1',tool:'pickaxe',swingTicker:2},{expectedRevision:s.revision,occupiedPlots:[],roadTiles:[],calendar,playerPosition:{x:1080,y:1200},resourceClumpActorId:'self'});assert.equal(s.schemaVersion,11);assert.equal(s.resourceClumps.entities[0].health,6);assert.equal(s.fences.entities.length,1);
});

test('open gate remains reserved against furniture, crops passed as occupancy, and new fences',async()=>{
 const {store}=await gate();let s=commit(store,{type:'toggleGate',id:'fence-2',open:true});
 assert.throws(()=>store.commit({type:'place',kind:'bench',tileId:'tile-17-18'},{expectedRevision:s.revision,occupiedPlots:[]}),{code:'FARM_OCCUPIED'});
 assert.throws(()=>commit(store,{type:'place',tileId:'tile-17-18'}),{code:'FENCE_OCCUPIED'});
});

test('old clients reject schema11 and quota failure leaves wood, fence and health unchanged',async()=>{
 const {store,m,storage}=await setup();commit(store,{type:'place',tileId:'tile-17-18'});const raw=storage.getItem(m.BUILDING_SAVE_KEY);
 assert.throws(()=>m.createBuildingStore({storage,...caps,supportsFences:false}).load(),{code:'FENCES_NOT_READY'});assert.equal(storage.getItem(m.BUILDING_SAVE_KEY),raw);
 const writer=storage.setItem;storage.setItem=()=>{throw Error('quota');};assert.throws(()=>commit(store,{type:'place',tileId:'tile-18-18'}),{code:'STORAGE_WRITE'});assert.equal(storage.getItem(m.BUILDING_SAVE_KEY),raw);assert.equal(storage.getItem('synthetic-health'),'health-must-stay');storage.setItem=writer;
});


test('persisted ore blocks fencing and existing fence blocks first ore spawn without losing either ledger',async()=>{
 const {store,m,storage}=await setup();let s=store.commit({type:'strikeResourceClump',id:'natural-mine-rock-1',tool:'pickaxe',swingTicker:1},{expectedRevision:0,occupiedPlots:[],roadTiles:[],calendar,playerPosition:{x:1080,y:1200},resourceClumpActorId:'self'});const raw=storage.getItem(m.BUILDING_SAVE_KEY);
 assert.throws(()=>commit(store,{type:'place',tileId:'tile-23-24'},{playerPosition:{x:1080,y:1260},fenceActors:actors({x:1080,y:1260})}),{code:'FENCE_OCCUPIED'});assert.equal(storage.getItem(m.BUILDING_SAVE_KEY),raw);
 const clean=await setup();s=commit(clean.store,{type:'place',tileId:'tile-23-24'},{playerPosition:{x:1080,y:1260},fenceActors:actors({x:1080,y:1260})});const before=clean.storage.getItem(clean.m.BUILDING_SAVE_KEY);
 assert.throws(()=>clean.store.commit({type:'strikeResourceClump',id:'natural-mine-rock-1',tool:'pickaxe',swingTicker:1},{expectedRevision:s.revision,occupiedPlots:[],roadTiles:[],calendar,playerPosition:{x:1080,y:1200},resourceClumpActorId:'self'}),{code:'CLUMP_OCCUPIED'});assert.equal(clean.storage.getItem(clean.m.BUILDING_SAVE_KEY),before);assert.equal(clean.store.load().resourceClumps,null);
});
