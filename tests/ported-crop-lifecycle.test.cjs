const {test}=require('node:test');
const assert=require('node:assert/strict');
const modules=Promise.all([import('../game/ported/farming/crop-lifecycle.mjs'),import('../game/ported/farming/crop-data.mjs')]);
test('all lifecycle operations consistently accept omitted CropData defaults',async()=>{
 const [c]=await modules,raw={RegrowDays:-1},state=c.createCropLifecycle(raw);
 assert.equal(c.cropLifecycleReady(state,raw),true);
 assert.equal(c.cropLifecycleProgress(state,raw),0);
 assert.deepEqual(c.cropPhaseDays(raw),[99999]);
 assert.equal(c.regrowCropAfterHarvest(state,raw),null);
});
test('source phase transitions include terminal sentinel and zero-length phase handling',async()=>{
 const [c,{normalizeCropData}]=await modules,data=normalizeCropData({DaysInPhase:[0,2,0,1]});
 assert.deepEqual(c.cropPhaseDays(data),[0,2,0,1,99999]);
 let state=c.createCropLifecycle(data);const before=structuredClone(state);
 assert.deepEqual(c.advanceCropLifecycle(state,data),before);
 for(const [phase,dayOfPhase]of [[1,0],[1,1],[3,0],[4,0]]){
  const previous=state,old=structuredClone(state);Object.freeze(state);
  state=c.advanceCropLifecycle(state,data,{watered:true});
  assert.equal(state.phase,phase);assert.equal(state.dayOfPhase,dayOfPhase);assert.deepEqual(previous,old);
 }
 assert.equal(c.cropLifecycleReady(state,data),true);assert.equal(c.cropLifecycleProgress(state,data),3);
});
test('regrowth retains mature phase and supports cycles longer than original growth',async()=>{
 const [c,{normalizeCropData}]=await modules,data=normalizeCropData({DaysInPhase:[1,2],RegrowDays:5});
 const initial=c.createCropLifecycle(data);
 assert.throws(()=>c.regrowCropAfterHarvest(initial,data));
 let state=c.growCropCompletely(initial,data);
 assert.equal(state.fullyGrown,true);assert.equal(c.cropLifecycleReady(state,data),true);
 state=c.regrowCropAfterHarvest(state,data);
 assert.equal(state.phase,2);assert.equal(state.dayOfPhase,5);assert.equal(c.cropLifecycleProgress(state,data),0);
 assert.deepEqual(c.advanceCropLifecycle(state,data),state);
 for(let left=4;left>=0;left--){state=c.advanceCropLifecycle(state,data,{watered:true});assert.equal(state.dayOfPhase,left);assert.equal(state.phase,2);assert.equal(c.cropLifecycleReady(state,data),left===0);}
 const next=c.advanceCropLifecycle(state,data,{watered:true});assert.equal(next.dayOfPhase,-1);assert.equal(c.cropLifecycleReady(next,data),true);
 assert.equal(c.regrowCropAfterHarvest(next,data).dayOfPhase,5);
 const annual=normalizeCropData({DaysInPhase:[1]});assert.equal(c.regrowCropAfterHarvest(c.growCropCompletely(c.createCropLifecycle(annual),annual),annual),null);
});
test('watering, season, protected locations and dead state follow source branches',async()=>{
 const [c,{normalizeCropData}]=await modules,data=normalizeCropData({DaysInPhase:[2],Seasons:[0]});
 const initial=c.createCropLifecycle(data);
 assert.equal(c.cropIsInSeason(data,{season:'spring'}),true);
 assert.equal(c.cropIsInSeason(data,{season:'winter'}),false);
 assert.equal(c.cropIsInSeason(data,{season:'winter',ignoreSeasons:true}),true);
 const dead=c.advanceCropLifecycle(initial,data,{watered:true,inSeason:false});assert.equal(dead.dead,true);assert.equal(dead.dayOfPhase,0);assert.equal(c.cropLifecycleReady(dead,data),false);
 assert.deepEqual(c.advanceCropLifecycle(dead,data,{watered:true}),dead);
 const indoors=c.advanceCropLifecycle(initial,data,{watered:true,outdoors:false,inSeason:false});assert.equal(indoors.dead,false);assert.equal(indoors.dayOfPhase,1);
 const noWater=normalizeCropData({DaysInPhase:[1],NeedsWatering:false});assert.equal(c.cropLifecycleReady(c.advanceCropLifecycle(c.createCropLifecycle(noWater),noWater),noWater),true);
});
test('invalid phase state is rejected rather than repaired',async()=>{
 const [c,{normalizeCropData}]=await modules,data=normalizeCropData({DaysInPhase:[2],RegrowDays:1}),state=c.createCropLifecycle(data);
 for(const invalid of [{...state,phase:2},{...state,dayOfPhase:-1},{...state,fullyGrown:true},{...state,extra:0},{...state,dead:'yes'}])assert.throws(()=>c.validateCropLifecycle(invalid,data),TypeError);
 assert.throws(()=>c.createCropLifecycle(data,{completedDays:3}),TypeError);
});
function memory(){const data=new Map([['synthetic-health','unchanged']]);return {data,getItem:key=>data.get(key)??null,setItem:(key,value)=>data.set(key,value)}}
test('live farm upgrades only on successful crop mutation and persists real regrowth state',async()=>{
 const {createFarmCalendarStore,FARM_CALENDAR_SAVE_KEY}=await import('../game/farm-calendar-store.mjs');
 const storage=memory(),store=createFarmCalendarStore({storage,supportsCropLifecycle:true});
 const legacy=store.load();storage.setItem(FARM_CALENDAR_SAVE_KEY,JSON.stringify(legacy));const raw=storage.getItem(FARM_CALENDAR_SAVE_KEY);
 assert.equal(store.load().schemaVersion,3);assert.equal(storage.getItem(FARM_CALENDAR_SAVE_KEY),raw);
 assert.throws(()=>store.commit({type:'plant',plotId:'field',crop:'invalid'}));assert.equal(storage.getItem(FARM_CALENDAR_SAVE_KEY),raw);
 let save=store.commit({type:'plant',plotId:'field',crop:'strawberry'});assert.equal(save.schemaVersion,4);assert.deepEqual(save.plots.field.lifecycle,{phase:0,dayOfPhase:0,fullyGrown:false,dead:false});
 for(let i=0;i<2;i++){if(!save.plots.field.wateredToday)store.commit({type:'water',plotId:'field'});save=store.commit({type:'advanceDay'});}
 assert.equal(save.plots.field.watered,2);
 save=store.commit({type:'harvest',plotId:'field'});assert.equal(save.plots.field.lifecycle.fullyGrown,true);assert.equal(save.plots.field.lifecycle.phase,2);assert.equal(save.plots.field.lifecycle.dayOfPhase,1);
 assert.deepEqual(createFarmCalendarStore({storage,supportsCropLifecycle:true}).load(),save);
 assert.throws(()=>createFarmCalendarStore({storage}).load(),{code:'CROP_LIFECYCLE_NOT_READY'});
 for(let i=0;i<1;i++){if(!save.plots.field.wateredToday)store.commit({type:'water',plotId:'field'});save=store.commit({type:'advanceDay'});}
 const before=save.inventory.strawberry;save=store.commit({type:'harvest',plotId:'field'});assert.ok(save.inventory.strawberry>before);
 assert.equal(save.plots.field.lifecycle.dayOfPhase,1);assert.equal(storage.getItem('synthetic-health'),'unchanged');assert.equal(storage.data.size,2);
});
test('legacy mature crops remain mature, while inconsistent new state and write failures preserve bytes',async()=>{
 const {createFarmCalendarStore,FARM_CALENDAR_SAVE_KEY}=await import('../game/farm-calendar-store.mjs');
 const storage=memory(),store=createFarmCalendarStore({storage,supportsCropLifecycle:true}),old=store.load();old.plots.field={crop:'carrot',watered:2,wateredToday:false};
 storage.setItem(FARM_CALENDAR_SAVE_KEY,JSON.stringify(old));let save=store.commit({type:'advanceDay'});assert.equal(save.plots.field.lifecycle.phase,2);assert.equal(save.plots.field.watered,2);
 save.plots.field.watered=0;const corrupt=JSON.stringify(save);storage.setItem(FARM_CALENDAR_SAVE_KEY,corrupt);
 assert.throws(()=>store.load(),{code:'CORRUPT_SAVE'});assert.equal(storage.getItem(FARM_CALENDAR_SAVE_KEY),corrupt);
 const raw=JSON.stringify(old);storage.setItem(FARM_CALENDAR_SAVE_KEY,raw);
 const failing={getItem:storage.getItem,setItem(){throw Error('quota')}};
 assert.throws(()=>createFarmCalendarStore({storage:failing,supportsCropLifecycle:true}).commit({type:'harvest',plotId:'field'}),{code:'STORAGE_WRITE'});assert.equal(storage.getItem(FARM_CALENDAR_SAVE_KEY),raw);
});
