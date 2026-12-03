const {test}=require('node:test');const assert=require('node:assert/strict');
const load=()=>import('../game/farm-calendar-store.mjs');
function memory(){const data=new Map([['synthetic-health','keep']]);return {data,getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)}}
async function setup(){const m=await load(),storage=memory(),store=m.createFarmCalendarStore({storage,supportsCropLifecycle:true,supportsUnifiedSoil:true});return {m,storage,store};}
test('empty soil can be watered before planting in the same atomic farm snapshot',async()=>{
 const {store,storage,m}=await setup();
 let save=store.commit({type:'tillSoil',plotIds:['tile-10-15']});assert.equal(save.schemaVersion,5);
 save=store.commit({type:'water',plotId:'tile-10-15'});assert.deepEqual(save.soil.watered,['tile-10-15']);assert.deepEqual(save.plots,{});
 save=store.commit({type:'plant',plotId:'tile-10-15',crop:'carrot'});assert.equal(save.plots['tile-10-15'].wateredToday,true);
 save=store.commit({type:'advanceDay'});assert.equal(save.plots['tile-10-15'].watered,1);assert.equal(save.plots['tile-10-15'].wateredToday,false);assert.deepEqual(save.soil.watered,[]);
 assert.deepEqual(store.load(),save);assert.equal(storage.getItem('synthetic-health'),'keep');assert.deepEqual([...storage.data.keys()].sort(),[m.FARM_CALENDAR_SAVE_KEY,'synthetic-health'].sort());
});
test('soil water outlives clearing a crop, but reclamation removes it',async()=>{
 const {store}=await setup();store.commit({type:'tillSoil',plotIds:['tile-10-15']});store.commit({type:'water',plotId:'tile-10-15'});store.commit({type:'plant',plotId:'tile-10-15',crop:'carrot'});
 assert.throws(()=>store.commit({type:'reclaimSoil',plotId:'tile-10-15'}),{code:'PLOT_OCCUPIED'});
 let save=store.commit({type:'clearCrop',plotId:'tile-10-15'});assert.deepEqual(save.soil.watered,['tile-10-15']);
 save=store.commit({type:'reclaimSoil',plotId:'tile-10-15'});assert.deepEqual(save.soil.watered,[]);assert.deepEqual(save.soil.tiles,[]);
 save=store.commit({type:'tillSoil',plotIds:['tile-10-15']});assert.deepEqual(save.soil.watered,[]);
});
test('a mature regrowing crop can be pre-watered before harvesting',async()=>{
 const {store}=await setup();let save=store.commit({type:'tillSoil',plotIds:['tile-10-15']});store.commit({type:'plant',plotId:'tile-10-15',crop:'strawberry'});
 for(let i=0;i<2;i++){store.commit({type:'water',plotId:'tile-10-15'});save=store.commit({type:'advanceDay'});}
 assert.equal(save.plots['tile-10-15'].watered,2);
 store.commit({type:'water',plotId:'tile-10-15'});save=store.commit({type:'harvest',plotId:'tile-10-15'});
 assert.equal(save.plots['tile-10-15'].wateredToday,true);assert.equal(save.plots['tile-10-15'].lifecycle.dayOfPhase,1);
 save=store.commit({type:'advanceDay'});assert.equal(save.plots['tile-10-15'].watered,2);assert.equal(save.plots['tile-10-15'].lifecycle.dayOfPhase,0);
 const amount=save.inventory.strawberry;save=store.commit({type:'harvest',plotId:'tile-10-15'});assert.ok(save.inventory.strawberry>amount);
});
test('batch water failure and unavailable tiles never partially save',async()=>{
 const {store,storage,m}=await setup();store.commit({type:'tillSoil',plotIds:['tile-10-15']});const raw=storage.getItem(m.FARM_CALENDAR_SAVE_KEY);
 for(const command of [{type:'waterPlots',plotIds:['tile-10-15','tile-11-15']},{type:'plant',plotId:'tile-11-15',crop:'carrot'},{type:'tillSoil',plotIds:['tile-12-15','tile-10-15']}]){assert.throws(()=>store.commit(command));assert.equal(storage.getItem(m.FARM_CALENDAR_SAVE_KEY),raw);}
});
test('rain wets all tilled ground, including empty soil, and stops at the next dry day',async()=>{
 const {store,storage,m}=await setup();let save=store.commit({type:'tillSoil',plotIds:['tile-10-15','tile-11-15']});save.calendar.day=5;storage.setItem(m.FARM_CALENDAR_SAVE_KEY,JSON.stringify(save));
 save=store.commit({type:'advanceDay'});assert.equal(save.calendar.day,6);assert.equal(save.soil.watered.length,2);
 save=store.commit({type:'plant',plotId:'tile-10-15',crop:'carrot'});assert.equal(save.plots['tile-10-15'].wateredToday,true);
 save=store.commit({type:'advanceDay'});assert.equal(save.plots['tile-10-15'].watered,1);assert.deepEqual(save.soil.watered,[]);
});
test('legacy inputs remain read-only; their observed changes reject new writes',async()=>{
 const {store,storage,m}=await setup(),{FARM_TERRAIN_SAVE_KEY}=await import('../game/farm-terrain.mjs');const old=JSON.stringify({schemaVersion:1,revision:3,tiles:['tile-10-15']});storage.setItem(FARM_TERRAIN_SAVE_KEY,old);
 assert.deepEqual(store.soilView().soil.tiles,['tile-10-15']);assert.equal(storage.getItem(m.FARM_CALENDAR_SAVE_KEY),null);
 let save=store.commit({type:'water',plotId:'tile-10-15'});assert.equal(storage.getItem(FARM_TERRAIN_SAVE_KEY),old);
 const raw=storage.getItem(m.FARM_CALENDAR_SAVE_KEY);storage.setItem(FARM_TERRAIN_SAVE_KEY,old+' ');
 assert.throws(()=>store.commit({type:'advanceDay'}),{code:'LEGACY_SOIL_CONFLICT'});assert.equal(storage.getItem(m.FARM_CALENDAR_SAVE_KEY),raw);
 storage.setItem(FARM_TERRAIN_SAVE_KEY,old);save.soil.watered=[];storage.setItem(m.FARM_CALENDAR_SAVE_KEY,JSON.stringify(save));
 assert.throws(()=>m.createFarmCalendarStore({storage,supportsCropLifecycle:true}).load(),{code:'UNIFIED_SOIL_NOT_READY'});
});
test('terrain compatibility views write one authority and reject occupied reclamation',async()=>{
 const {store}=await setup(),{createUnifiedSoilStores}=await import('../game/unified-soil.mjs');let committed=0;const facade=createUnifiedSoilStores({store,onCommit(){committed++}});
 const view=facade.terrain.till('tile-10-15',{expectedRevision:0});assert.equal(committed,1);assert.deepEqual(view.tiles,['tile-10-15']);assert.equal(view.revision,store.load().revision);
 store.commit({type:'plant',plotId:'tile-10-15',crop:'carrot'});
 assert.throws(()=>facade.terrain.reclaim('tile-10-15',{expectedRevision:store.load().revision,occupiedPlotIds:[]}),{code:'PLOT_OCCUPIED'});
});
test('failed unified planting writes neither seeds nor terrain nor health data',async()=>{
 const {m,storage}=await setup(),{FARM_TERRAIN_SAVE_KEY}=await import('../game/farm-terrain.mjs');
 const raw=JSON.stringify({schemaVersion:1,revision:1,tiles:['tile-10-15']});storage.setItem(FARM_TERRAIN_SAVE_KEY,raw);
 const before=[...storage.data],attempts=[];
 const failing={getItem:storage.getItem,setItem(key){attempts.push(key);throw Error('quota')}};
 const store=m.createFarmCalendarStore({storage:failing,supportsCropLifecycle:true,supportsUnifiedSoil:true});
 assert.throws(()=>store.commit({type:'plant',plotId:'tile-10-15',crop:'carrot'}),{code:'STORAGE_WRITE'});
 assert.deepEqual([...storage.data],before);assert.deepEqual(attempts,[m.FARM_CALENDAR_SAVE_KEY]);
});
test('pre-cutover terrain revisions remain observable and map to the current farm revision',async()=>{
 const {m,store,storage}=await setup(),{FARM_TERRAIN_SAVE_KEY}=await import('../game/farm-terrain.mjs'),{createUnifiedSoilStores}=await import('../game/unified-soil.mjs');
 storage.setItem(FARM_TERRAIN_SAVE_KEY,JSON.stringify({schemaVersion:1,revision:7,tiles:['tile-10-15']}));
 const facade=createUnifiedSoilStores({store});const expected=facade.terrain.load().revision;assert.equal(expected,7);
 storage.setItem(FARM_TERRAIN_SAVE_KEY,JSON.stringify({schemaVersion:1,revision:8,tiles:['tile-10-15']}));
 assert.throws(()=>facade.terrain.reclaim('tile-10-15',{expectedRevision:expected,occupiedPlotIds:[]}),{code:'REVISION_CONFLICT'});assert.equal(storage.getItem(m.FARM_CALENDAR_SAVE_KEY),null);
 const done=facade.terrain.reclaim('tile-10-15',{expectedRevision:8,occupiedPlotIds:[]});assert.deepEqual(done.tiles,[]);assert.equal(done.revision,store.load().revision);
});
test('source moisture core separates wetness, growth need, paddy and retention',async()=>{
 const s=await import('../game/ported/farming/soil-water.mjs');assert.equal(s.isSoilWatered(1),true);assert.equal(s.isSoilWatered(2),false);
 assert.equal(s.soilNeedsWatering({hasCrop:false}),false);assert.equal(s.soilNeedsWatering({hasCrop:true,ready:true}),false);assert.equal(s.soilNeedsWatering({hasCrop:true,ready:true,regrows:true}),true);
 assert.equal(s.overnightSoilWater(0,{paddy:true}),1);assert.equal(s.overnightSoilWater(2,{paddy:true}),2);assert.equal(s.overnightSoilWater(1),0);
 assert.equal(s.overnightSoilWater(1,{retentionChance:0.5,rng:()=>0.49}),1);assert.equal(s.overnightSoilWater(1,{retentionChance:0.5,rng:()=>0.5}),0);assert.throws(()=>s.overnightSoilWater(1,{retentionChance:0.5,rng:()=>1}));
});
