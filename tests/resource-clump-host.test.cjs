const test=require('node:test');const assert=require('node:assert/strict');
const building=import('../game/building-store.mjs'),host=import('../game/resource-clump-host.mjs');
const day={year:1,season:'spring',day:1};
const caps={supportsCottageLayout:true,supportsInteriorLayout:true,supportsInteriorDecorations:true,supportsKitchenStations:true,supportsHouseDesign:true,supportsGarden:true,supportsResourceClumps:true};
function memory(){const data=new Map(),writes=[];return{data,writes,getItem:k=>data.get(k)??null,setItem:(k,v)=>{data.set(k,v);writes.push(k);}};}
async function setup(extra={}){const m=await building,storage=memory(),store=m.createBuildingStore({storage,...caps,...extra});let state=store.commit({type:'initializeResourceClumps'},{expectedRevision:0,occupiedPlots:[],roadTiles:[],calendar:day});return{m,storage,store,state};}
const hit=(store,state,extra={})=>store.commit({type:'strikeResourceClump',id:state.resourceClumps.entities[0].id,tool:'pickaxe',swingTicker:state.resourceClumps.lastSwingTicker+1},{expectedRevision:state.revision,playerPosition:{x:1080,y:1200},resourceClumpActorId:'synthetic-player',calendar:day,...extra});

test('explicit one-time initialization writes only building key; load never creates resources',async()=>{
 const m=await building,storage=memory();storage.data.set('couplefit-health-sentinel',JSON.stringify({synthetic:true,weight:70}));
 const store=m.createBuildingStore({storage,...caps});assert.equal(store.load().resourceClumps,undefined);assert.equal(storage.writes.length,0);
 const s=store.commit({type:'initializeResourceClumps'},{expectedRevision:0,occupiedPlots:[],roadTiles:[],calendar:day});
 assert.equal(s.schemaVersion,10);assert.equal(s.resourceClumps.entities[0].parentSheetIndex,752);assert.equal(s.resourceClumps.entities[0].health,8);assert.deepEqual(s.materials,{wood:12,stone:8});
 assert.deepEqual(storage.writes,[m.BUILDING_SAVE_KEY]);assert.equal(storage.getItem('couplefit-health-sentinel'),JSON.stringify({synthetic:true,weight:70}));
 assert.deepEqual(store.load(),s);assert.equal(storage.writes.length,1);
 assert.throws(()=>store.commit({type:'initializeResourceClumps'},{expectedRevision:s.revision,occupiedPlots:[],roadTiles:[],calendar:day}),{code:'CLUMPS_ALREADY_INITIALIZED'});
});

test('eight basic pickaxe strikes commit health and final stone in same snapshot',async()=>{
 const {store,storage,m}=await setup();let s=store.load();
 for(let i=1;i<=8;i++){const writes=storage.writes.length;s=hit(store,s);assert.equal(storage.writes.length,writes+1);assert.equal(s.resourceClumps.entities[0].health,8-i);assert.equal(s.resourceClumps.entities[0].destroyed,i===8);assert.equal(s.materials.stone,i===8?18:8);assert.equal(s.resourceClumps.lastOutcome.removed,i===8);}
 assert.deepEqual(storage.writes.filter(k=>k!==m.BUILDING_SAVE_KEY),[]);
 const raw=storage.getItem(m.BUILDING_SAVE_KEY);assert.throws(()=>hit(store,s),{code:'CLUMP_NOT_FOUND'});assert.equal(storage.getItem(m.BUILDING_SAVE_KEY),raw);
});

test('stale revision, repeated swing, wrong type and distance cannot create loot',async()=>{
 const {store,state,storage,m}=await setup();let s=hit(store,state);const raw=storage.getItem(m.BUILDING_SAVE_KEY);
 assert.throws(()=>hit(store,state),{code:'REVISION_CONFLICT'});
 assert.throws(()=>store.commit({type:'strikeResourceClump',id:s.resourceClumps.entities[0].id,tool:'pickaxe',swingTicker:1},{expectedRevision:s.revision,playerPosition:{x:1080,y:1200},resourceClumpActorId:'p',calendar:day}),{code:'INVALID_CLUMP_COMMAND'});
 assert.throws(()=>hit(store,s,{playerPosition:{x:0,y:0}}),{code:'TOO_FAR'});assert.equal(storage.getItem(m.BUILDING_SAVE_KEY),raw);
 s=store.commit({type:'strikeResourceClump',id:s.resourceClumps.entities[0].id,tool:'axe',swingTicker:2},{expectedRevision:s.revision,playerPosition:{x:1080,y:1200},resourceClumpActorId:'p',calendar:day});
 assert.equal(s.resourceClumps.lastOutcome.reason,'wrong-tool');assert.equal(s.resourceClumps.entities[0].health,7);assert.equal(s.materials.stone,8);
});

test('old and capability-missing clients refuse schema10 without writing or clearing it',async()=>{
 const {m,storage,state}=await setup(),raw=storage.getItem(m.BUILDING_SAVE_KEY);
 assert.throws(()=>m.createBuildingStore({storage}).load(),{code:'RESOURCE_CLUMPS_NOT_READY'});
 assert.throws(()=>m.createBuildingStore({storage,...caps,supportsResourceClumps:false}).commit({type:'remove',id:'object-1'},{expectedRevision:state.revision}),{code:'RESOURCE_CLUMPS_NOT_READY'});
 assert.equal(storage.getItem(m.BUILDING_SAVE_KEY),raw);
});

test('creation checks actual crops, roads and natural-land geometry before write',async()=>{
 const m=await building;
 for(const extra of [{occupiedPlots:[{x:1128,y:1176}]},{roadTiles:['tile-23-24']}]){
  const storage=memory(),store=m.createBuildingStore({storage,...caps});
  assert.throws(()=>store.commit({type:'initializeResourceClumps'},{expectedRevision:0,occupiedPlots:[],roadTiles:[],calendar:day,...extra}),{code:'CLUMP_OCCUPIED'});assert.equal(storage.writes.length,0);
 }
 const storage=memory(),store=m.createBuildingStore({storage,...caps,resourceClumpSeeds:[{id:'bad',parentSheetIndex:752,width:2,height:2,tile:{x:12,y:12}}]});
 assert.throws(()=>store.commit({type:'initializeResourceClumps'},{expectedRevision:0,occupiedPlots:[],roadTiles:[],calendar:day}),{code:'CLUMP_GROUND'});assert.equal(storage.writes.length,0);
});

test('active clump blocks furnishing and tree planting until actually destroyed',async()=>{
 const {store,state}=await setup();
 assert.throws(()=>store.commit({type:'place',kind:'bench',tileId:'tile-23-24'},{expectedRevision:state.revision,occupiedPlots:[]}),{code:'FARM_OCCUPIED'});
 assert.throws(()=>store.commit({type:'plantTree',kind:'shade',tileId:'tile-23-24'},{expectedRevision:state.revision,occupiedPlots:[],roadTiles:[],calendar:day}),{code:'OCCUPIED'});
 let s=state;for(let i=0;i<8;i++)s=hit(store,s);
 s=store.commit({type:'place',kind:'bench',tileId:'tile-23-24'},{expectedRevision:s.revision,occupiedPlots:[]});assert.equal(s.objects.length,1);assert.equal(s.schemaVersion,10);
});

test('quota failure preserves both damaged clump and materials with no split writes',async()=>{
 const {store,m,storage}=await setup();let s=store.load();for(let i=0;i<7;i++)s=hit(store,s);
 s.materials.stone=Number.MAX_SAFE_INTEGER;storage.data.set(m.BUILDING_SAVE_KEY,JSON.stringify(s));const raw=storage.getItem(m.BUILDING_SAVE_KEY),writes=storage.writes.length;
 assert.throws(()=>hit(store,s),{code:'MATERIAL_LIMIT'});assert.equal(storage.getItem(m.BUILDING_SAVE_KEY),raw);assert.equal(storage.writes.length,writes);assert.equal(store.load().resourceClumps.entities[0].health,1);
});

test('failed storage write leaves health and stone unchanged; retry succeeds once',async()=>{
 const {store,m,storage}=await setup();let s=store.load();for(let i=0;i<7;i++)s=hit(store,s);const raw=storage.getItem(m.BUILDING_SAVE_KEY),writer=storage.setItem;
 storage.setItem=()=>{throw Error('synthetic-quota');};assert.throws(()=>hit(store,s),{code:'STORAGE_WRITE'});assert.equal(storage.getItem(m.BUILDING_SAVE_KEY),raw);
 storage.setItem=writer;s=hit(store,s);assert.equal(s.materials.stone,18);assert.equal(s.resourceClumps.entities[0].destroyed,true);
});

test('all partial fields are strictly validated; corrupted source cannot be replaced',async()=>{
 const {store,m,storage,state}=await setup();state.resourceClumps.entities[0].health='not-a-number';const raw=JSON.stringify(state);storage.data.set(m.BUILDING_SAVE_KEY,raw);
 assert.throws(()=>store.load(),{code:'CORRUPT_SAVE'});assert.throws(()=>hit(store,state),{code:'CORRUPT_SAVE'});assert.equal(storage.getItem(m.BUILDING_SAVE_KEY),raw);
});

test('derived host exposes footprint centers and removes only destroyed obstacles',async()=>{
 const h=await host,{state}=await setup(),l=state.resourceClumps;
 assert.deepEqual(h.resourceClumpObstacles(l),[{id:'natural-mine-rock-1',x:1104,y:1152,width:96,height:96}]);assert.equal(h.resourceClumpOccupiedPlots(l).length,4);
 const removed=structuredClone(l);removed.entities[0].destroyed=true;removed.entities[0].health=0;
 assert.deepEqual(h.resourceClumpObstacles(removed),[]);assert.deepEqual(h.resourceClumpOccupiedPlots(removed),[]);
});


test('first real strike initializes and damages in a single write; failed first strike never upgrades',async()=>{
 const m=await building,storage=memory(),store=m.createBuildingStore({storage,...caps});
 const command={type:'strikeResourceClump',id:'natural-mine-rock-1',tool:'pickaxe',swingTicker:1};
 const opts={expectedRevision:0,occupiedPlots:[],roadTiles:[],calendar:day,resourceClumpActorId:'synthetic-player',playerPosition:{x:1080,y:1200}};
 assert.throws(()=>store.commit(command,{...opts,playerPosition:{x:0,y:0}}),{code:'TOO_FAR'});assert.equal(storage.getItem(m.BUILDING_SAVE_KEY),null);
 const s=store.commit(command,opts);assert.equal(s.schemaVersion,10);assert.equal(s.revision,1);assert.equal(s.resourceClumps.entities[0].health,7);assert.equal(storage.writes.length,1);assert.equal(s.materials.stone,8);
});


test('oversized or off-map clumps are rejected before iterating footprint cells',async()=>{
 const h=await host,{state}=await setup();
 for(const change of [{width:Number.MAX_SAFE_INTEGER},{tile:{x:75,y:24}},{height:51},{tile:{x:-1,y:24}}]){
  const ledger=structuredClone(state.resourceClumps);Object.assign(ledger.entities[0],change);
  assert.throws(()=>h.resourceClumpOccupiedPlots(ledger),{code:'CORRUPT_CLUMPS'});
 }
});


test('non-stone loot persists as real named inventory in the same damage transaction',async()=>{
 const {store,storage,m,state}=await setup({resourceClumpSeeds:[{id:'natural-moss-1',parentSheetIndex:44,width:2,height:2,tile:{x:23,y:24}}]});
 const s=hit(store,state);assert.equal(s.resourceClumps.entities[0].destroyed,true);assert(s.resourceClumps.inventory.moss>=2);assert(s.resourceClumps.inventory.fiber>=2);assert.equal(s.resourceClumps.experience.foraging,15);assert.equal(s.materials.stone,8);
 assert.equal(storage.writes.length,2);assert.deepEqual(store.load(),s);assert(storage.writes.every(k=>k===m.BUILDING_SAVE_KEY));
});
