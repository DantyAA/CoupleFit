const {test}=require('node:test');
const assert=require('node:assert/strict');
const modulePromise=Promise.all([import('../game/farm-calendar-store.mjs'),import('../game/overworld-systems.mjs'),import('../game/calendar.mjs')]);
function memory(){const data=new Map();return {data,getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)};}

test('saving seeds consumes produce and credits seeds in one saved revision',async()=>{
 const [{createFarmCalendarStore,FARM_CALENDAR_SAVE_KEY}]=await modulePromise;
 const storage=memory(),store=createFarmCalendarStore({storage}),state=store.load();
 state.inventory.carrot=1;storage.setItem(FARM_CALENDAR_SAVE_KEY,JSON.stringify(state));
 const result=store.commit({type:'saveSeeds',crop:'carrot'},{expectedRevision:state.revision});
 assert.equal(result.inventory.carrot,0);assert.equal(result.inventory.carrotSeed,8);
 assert.deepEqual(store.load(),result);
 const saved=storage.getItem(FARM_CALENDAR_SAVE_KEY);
 assert.throws(()=>store.commit({type:'saveSeeds',crop:'carrot'},{expectedRevision:result.revision}),{code:'INSUFFICIENT_INGREDIENTS'});
 assert.throws(()=>store.commit({type:'saveSeeds',crop:'carrot'},{expectedRevision:state.revision}),{code:'REVISION_CONFLICT'});
 assert.equal(storage.getItem(FARM_CALENDAR_SAVE_KEY),saved);
 result.inventory.carrot=1;result.inventory.carrotSeed=Number.MAX_SAFE_INTEGER-1;
 const full=JSON.stringify(result);storage.setItem(FARM_CALENDAR_SAVE_KEY,full);
 assert.throws(()=>store.commit({type:'saveSeeds',crop:'carrot'}),{code:'INVENTORY_LIMIT'});
 assert.equal(storage.getItem(FARM_CALENDAR_SAVE_KEY),full);
});

test('exhausted inventory or interaction counters refuse mutation without misreporting a corrupt save',async()=>{
 const [{createFarmCalendarStore,FARM_CALENDAR_SAVE_KEY}]=await modulePromise;
 const storage=memory(),store=createFarmCalendarStore({storage});
 const state=store.load();state.plots.field={crop:'carrot',watered:2,wateredToday:false};
 for(const [field,value] of [['carrot',Number.MAX_SAFE_INTEGER-1],['carrotSeed',Number.MAX_SAFE_INTEGER]]){
  const snapshot=structuredClone(state);snapshot.inventory[field]=value;const raw=JSON.stringify(snapshot);storage.setItem(FARM_CALENDAR_SAVE_KEY,raw);
  assert.throws(()=>store.commit({type:'harvest',plotId:'field'}),{code:'INVENTORY_LIMIT'});assert.equal(storage.getItem(FARM_CALENDAR_SAVE_KEY),raw);
 }
 state.pet.interactions=Number.MAX_SAFE_INTEGER;state.inventory.carrot=1;const raw=JSON.stringify(state);storage.setItem(FARM_CALENDAR_SAVE_KEY,raw);
 for(const type of ['pet','feed','play','gift']) assert.throws(()=>store.commit({type}),{code:'INTERACTION_LIMIT'});
 assert.equal(storage.getItem(FARM_CALENDAR_SAVE_KEY),raw);
});

test('watering once per day and advancing days grows and harvests crops',async()=>{
 const [{createFarmCalendarStore}]=await modulePromise, storage=memory(), store=createFarmCalendarStore({storage});
 store.commit({type:'plant',plotId:'tile-2-2',crop:'carrot'});
 store.commit({type:'water',plotId:'tile-2-2'});
 assert.throws(()=>store.commit({type:'water',plotId:'tile-2-2'}),{code:'ALREADY_WATERED'});
 assert.throws(()=>store.commit({type:'harvest',plotId:'tile-2-2'}),{code:'CROP_NOT_READY'});
 let s=store.commit({type:'advanceDay'});assert.equal(s.plots['tile-2-2'].watered,1);assert.equal(s.plots['tile-2-2'].wateredToday,false);
 s=store.commit({type:'advanceDay'});assert.equal(s.plots['tile-2-2'].watered,1);
 store.commit({type:'water',plotId:'tile-2-2'});s=store.commit({type:'advanceDay'});assert.equal(s.plots['tile-2-2'].watered,2);
 s=store.commit({type:'harvest',plotId:'tile-2-2'});assert.equal(s.inventory.carrot,3);assert.equal(s.calendar.day,4);
 assert.deepEqual(createFarmCalendarStore({storage}).load(),s);
});

test('migration preserves old plots, inventory, pet and date without modifying legacy saves',async()=>{
 const [{createFarmCalendarStore,FARM_CALENDAR_SAVE_KEY},{createOverworldStore,OVERWORLD_SAVE_KEY},{createCalendarStore,CALENDAR_SAVE_KEY}]=await modulePromise;
 const storage=memory(), old=createOverworldStore({storage}), cal=createCalendarStore({storage});
 old.commit({type:'plant',plotId:'field-4',crop:'carrot'});old.commit({type:'water',plotId:'field-4'});old.commit({type:'pet'});cal.advanceDay();
 const beforeWorld=storage.getItem(OVERWORLD_SAVE_KEY), beforeCalendar=storage.getItem(CALENDAR_SAVE_KEY);
 const store=createFarmCalendarStore({storage});let s=store.load();
 assert.equal(storage.getItem(FARM_CALENDAR_SAVE_KEY),null);assert.equal(s.plots['field-4'].watered,1);assert.equal(s.pet.affection,1);assert.equal(s.calendar.day,2);
 s=store.commit({type:'water',plotId:'field-4'},{expectedRevision:s.revision});s=store.commit({type:'advanceDay'});s=store.commit({type:'harvest',plotId:'field-4'});
 assert.equal(s.inventory.carrot,3);assert.equal(storage.getItem(OVERWORLD_SAVE_KEY),beforeWorld);assert.equal(storage.getItem(CALENDAR_SAVE_KEY),beforeCalendar);
});

test('old ready crops stay ready; year transition moves in one saved mutation',async()=>{
 const [{createFarmCalendarStore},{createOverworldStore},{createCalendarStore}]=await modulePromise;
 const storage=memory(), old=createOverworldStore({storage});old.commit({type:'plant',plotId:'field',crop:'carrot'});old.commit({type:'water',plotId:'field'});old.commit({type:'water',plotId:'field'});
 const calendar=createCalendarStore({storage});for(let i=0;i<111;i++)calendar.advanceDay();
 const store=createFarmCalendarStore({storage});let s=store.commit({type:'advanceDay'});
 assert.deepEqual(s.calendar,{year:2,season:'spring',day:1});s=store.commit({type:'harvest',plotId:'field'});assert.equal(s.inventory.carrot,3);
});

test('conflicts, failed writes and malformed old data never overwrite old or new saves',async()=>{
 const [{createFarmCalendarStore,FARM_CALENDAR_SAVE_KEY},{OVERWORLD_SAVE_KEY}]=await modulePromise;
 const storage=memory();storage.setItem(OVERWORLD_SAVE_KEY,'{bad');const store=createFarmCalendarStore({storage});
 assert.throws(()=>store.commit({type:'advanceDay'}),{code:'CORRUPT_SAVE'});assert.equal(storage.getItem(OVERWORLD_SAVE_KEY),'{bad');assert.equal(storage.getItem(FARM_CALENDAR_SAVE_KEY),null);
 storage.data.delete(OVERWORLD_SAVE_KEY);let s=store.commit({type:'advanceDay'});const saved=storage.getItem(FARM_CALENDAR_SAVE_KEY);
 assert.throws(()=>store.commit({type:'advanceDay'},{expectedRevision:s.revision-1}),{code:'REVISION_CONFLICT'});assert.equal(storage.getItem(FARM_CALENDAR_SAVE_KEY),saved);
 const broken=createFarmCalendarStore({storage:{getItem:k=>storage.getItem(k),setItem(){throw Error('quota')}}});
 assert.throws(()=>broken.commit({type:'advanceDay'}),{code:'STORAGE_WRITE'});assert.equal(storage.getItem(FARM_CALENDAR_SAVE_KEY),saved);
 storage.setItem(FARM_CALENDAR_SAVE_KEY,'{"schemaVersion":99}');assert.throws(()=>store.load(),{code:'UNSUPPORTED_SCHEMA'});
});

test('migration detects a legacy write observed before its first write',async()=>{
 const [{createFarmCalendarStore,FARM_CALENDAR_SAVE_KEY},{OVERWORLD_SAVE_KEY}]=await modulePromise;let oldReads=0,written=false;
 const storage={getItem(key){if(key===OVERWORLD_SAVE_KEY)return ++oldReads===1 ? null : '{changed';return null;},setItem(key){if(key===FARM_CALENDAR_SAVE_KEY)written=true;}};
 assert.throws(()=>createFarmCalendarStore({storage}).commit({type:'advanceDay'}),{code:'REVISION_CONFLICT'});assert.equal(written,false);
});

test('starter supply recovers a stranded farm without allowing duplicate claims',async()=>{
 const [{createFarmCalendarStore,FARM_CALENDAR_SAVE_KEY}]=await modulePromise;
 const storage=memory(),store=createFarmCalendarStore({storage}),state=store.load();
 for(const key of Object.keys(state.inventory))state.inventory[key]=0;
 const checkBlocked=(change)=>{const snapshot=structuredClone(state);change(snapshot);const raw=JSON.stringify(snapshot);storage.setItem(FARM_CALENDAR_SAVE_KEY,raw);assert.throws(()=>store.commit({type:'starterSeeds'}),{code:'SUPPLY_NOT_NEEDED'});assert.equal(storage.getItem(FARM_CALENDAR_SAVE_KEY),raw)};
 checkBlocked(s=>s.inventory.strawberrySeed=1);
 checkBlocked(s=>s.inventory.pumpkin=1);
 checkBlocked(s=>s.plots.field={crop:'carrot',watered:0,wateredToday:false});
 storage.setItem(FARM_CALENDAR_SAVE_KEY,JSON.stringify(state));
 const recovered=store.commit({type:'starterSeeds'},{expectedRevision:state.revision});
 assert.equal(recovered.inventory.carrotSeed,3);assert.deepEqual(store.load(),recovered);
 assert.throws(()=>store.commit({type:'starterSeeds'},{expectedRevision:recovered.revision}),{code:'SUPPLY_NOT_NEEDED'});
});

test('clearing a crop preserves the rest of the farm and rejects a stale revision',async()=>{
 const [{createFarmCalendarStore,FARM_CALENDAR_SAVE_KEY}]=await modulePromise;
 const storage=memory(),store=createFarmCalendarStore({storage}),state=store.load();
 state.plots.field={crop:'carrot',watered:1,wateredToday:true};storage.setItem(FARM_CALENDAR_SAVE_KEY,JSON.stringify(state));
 assert.throws(()=>store.commit({type:'clearCrop',plotId:'field'},{expectedRevision:state.revision+1}),{code:'REVISION_CONFLICT'});
 const cleared=store.commit({type:'clearCrop',plotId:'field'},{expectedRevision:state.revision});
 assert.equal(cleared.plots.field,undefined);assert.deepEqual(cleared.inventory,state.inventory);
 assert.throws(()=>store.commit({type:'clearCrop',plotId:'field'}),{code:'EMPTY_PLOT'});assert.deepEqual(store.load(),cleared);
});

test('seed exchange atomically spends the specified harvest and rejects invalid exchanges',async()=>{
 const [{createFarmCalendarStore,FARM_CALENDAR_SAVE_KEY}]=await modulePromise;
 const storage=memory(),store=createFarmCalendarStore({storage}),state=store.load();state.inventory.carrot=2;state.inventory.strawberrySeed=0;storage.setItem(FARM_CALENDAR_SAVE_KEY,JSON.stringify(state));
 const raw=storage.getItem(FARM_CALENDAR_SAVE_KEY);
 assert.throws(()=>store.commit({type:'exchangeSeeds',source:'carrot',target:'carrot'}),{code:'INVALID_COMMAND'});
 assert.throws(()=>store.commit({type:'exchangeSeeds',source:'pumpkin',target:'strawberry'}),{code:'INSUFFICIENT_INGREDIENTS'});
 assert.throws(()=>store.commit({type:'exchangeSeeds',source:'carrot',target:'strawberry'},{expectedRevision:state.revision+1}),{code:'REVISION_CONFLICT'});
 assert.equal(storage.getItem(FARM_CALENDAR_SAVE_KEY),raw);
 const result=store.commit({type:'exchangeSeeds',source:'carrot',target:'strawberry'},{expectedRevision:state.revision});
 assert.equal(result.inventory.carrot,0);assert.equal(result.inventory.strawberrySeed,1);assert.deepEqual(store.load(),result);
 assert.throws(()=>store.commit({type:'exchangeSeeds',source:'carrot',target:'strawberry'}),{code:'INSUFFICIENT_INGREDIENTS'});
});

test('a selected crop is spent as a gift without consuming a different harvest',async()=>{
 const [{createFarmCalendarStore,FARM_CALENDAR_SAVE_KEY}]=await modulePromise;
 const storage=memory(),store=createFarmCalendarStore({storage}),state=store.load();state.inventory.strawberry=2;state.inventory.carrot=1;
 storage.setItem(FARM_CALENDAR_SAVE_KEY,JSON.stringify(state));
 const result=store.commit({type:'gift',item:'carrot'},{expectedRevision:state.revision});
 assert.equal(result.inventory.carrot,0);assert.equal(result.inventory.strawberry,2);assert.equal(result.pet.lastAction,'gift');
 const raw=storage.getItem(FARM_CALENDAR_SAVE_KEY);assert.throws(()=>store.commit({type:'gift',item:'carrot'}),{code:'NO_HARVEST'});assert.throws(()=>store.commit({type:'gift',item:'toString'}),{code:'INVALID_COMMAND'});assert.equal(storage.getItem(FARM_CALENDAR_SAVE_KEY),raw);
});

test('seasonal harvest bonus follows the harvest day and preserves safe limits',async()=>{
 const [{createFarmCalendarStore,FARM_CALENDAR_SAVE_KEY,harvestYield}]=await modulePromise;
 assert.equal(harvestYield('strawberry','spring'),3);assert.equal(harvestYield('strawberry','winter'),2);assert.equal(harvestYield('pumpkin','autumn'),3);assert.equal(harvestYield('carrot','summer'),2);assert.throws(()=>harvestYield('unknown','spring'));
 const storage=memory(),store=createFarmCalendarStore({storage}),state=store.load();state.calendar.season='spring';state.calendar.day=28;state.plots.a={crop:'strawberry',watered:2,wateredToday:false};
 storage.setItem(FARM_CALENDAR_SAVE_KEY,JSON.stringify(state));let result=store.commit({type:'advanceDay'});assert.equal(result.calendar.season,'summer');result=store.commit({type:'harvest',plotId:'a'});assert.equal(result.inventory.strawberry,2);
 result.calendar.season='autumn';result.plots.b={crop:'pumpkin',watered:3,wateredToday:false};result.inventory.pumpkin=Number.MAX_SAFE_INTEGER-2;const raw=JSON.stringify(result);storage.setItem(FARM_CALENDAR_SAVE_KEY,raw);assert.throws(()=>store.commit({type:'harvest',plotId:'b'}),{code:'INVENTORY_LIMIT'});assert.equal(storage.getItem(FARM_CALENDAR_SAVE_KEY),raw);
});

test('a prepared dish makes a picnic memory in the same farm transaction',async()=>{
 const [{createFarmCalendarStore,FARM_CALENDAR_SAVE_KEY}]=await modulePromise;const storage=memory(),store=createFarmCalendarStore({storage}),state=store.load();
 state.inventory.carrot=2;state.inventory.strawberry=1;storage.setItem(FARM_CALENDAR_SAVE_KEY,JSON.stringify(state));
 const cooked=store.commit({type:'cook',recipe:'carrot_soup'},{expectedRevision:0});assert.equal(cooked.dishes.carrot_soup,1);
 const result=store.commit({type:'gift',item:'carrot_soup'},{expectedRevision:cooked.revision});assert.equal(result.dishes.carrot_soup,0);assert.equal(result.inventory.strawberry,1);assert.equal(result.pet.interactions,1);assert.equal(result.pet.affection,2);
 const saved=storage.getItem(FARM_CALENDAR_SAVE_KEY);assert.throws(()=>store.commit({type:'gift',item:'carrot_soup'},{expectedRevision:result.revision}),{code:'NO_HARVEST'});assert.equal(storage.getItem(FARM_CALENDAR_SAVE_KEY),saved);
});

test('rain waters existing and newly planted crops once without changing old snapshots',async()=>{
 const [{createFarmCalendarStore,FARM_CALENDAR_SAVE_KEY}]=await modulePromise;
 const storage=memory(),store=createFarmCalendarStore({storage}),state=store.load();state.calendar.day=5;
 state.plots.a={crop:'carrot',watered:0,wateredToday:false};state.plots.b={crop:'carrot',watered:2,wateredToday:false};storage.setItem(FARM_CALENDAR_SAVE_KEY,JSON.stringify(state));
 let s=store.commit({type:'advanceDay'});assert.equal(s.calendar.day,6);assert.equal(s.plots.a.wateredToday,true);assert.equal(s.plots.a.watered,0);assert.equal(s.plots.b.wateredToday,false);
 s=store.commit({type:'plant',plotId:'c',crop:'carrot'});assert.equal(s.plots.c.wateredToday,true);assert.throws(()=>store.commit({type:'water',plotId:'c'}),{code:'ALREADY_WATERED'});
 s=store.commit({type:'advanceDay'});assert.equal(s.calendar.day,7);assert.equal(s.plots.a.watered,1);assert.equal(s.plots.c.watered,1);assert.equal(s.plots.a.wateredToday,false);assert.deepEqual(store.load(),s);
});

test('strawberries regrow after harvest without duplicating seeds or losing old save compatibility',async()=>{
 const [{createFarmCalendarStore,FARM_CALENDAR_SAVE_KEY}]=await modulePromise;
 const storage=memory(),store=createFarmCalendarStore({storage});
 store.commit({type:'plant',plotId:'tile-10-15',crop:'strawberry'});
 store.commit({type:'water',plotId:'tile-10-15'});store.commit({type:'advanceDay'});
 store.commit({type:'water',plotId:'tile-10-15'});let state=store.commit({type:'advanceDay'});
 const old=JSON.stringify(state);assert.equal(state.plots['tile-10-15'].watered,2);
 state=store.commit({type:'harvest',plotId:'tile-10-15'},{expectedRevision:state.revision});
 assert.equal(state.inventory.strawberry,3);assert.equal(state.inventory.strawberrySeed,2);
 assert.deepEqual(state.plots['tile-10-15'],{crop:'strawberry',watered:1,wateredToday:false});
 const raw=storage.getItem(FARM_CALENDAR_SAVE_KEY);
 assert.throws(()=>store.commit({type:'harvest',plotId:'tile-10-15'}),{code:'CROP_NOT_READY'});
 assert.throws(()=>store.commit({type:'harvest',plotId:'tile-10-15'},{expectedRevision:state.revision-1}),{code:'REVISION_CONFLICT'});
 assert.equal(storage.getItem(FARM_CALENDAR_SAVE_KEY),raw);
 store.commit({type:'water',plotId:'tile-10-15'});state=store.commit({type:'advanceDay'});
 state=store.commit({type:'harvest',plotId:'tile-10-15'});assert.equal(state.inventory.strawberry,6);assert.equal(state.inventory.strawberrySeed,2);
 assert.deepEqual(store.load(),state);assert.notEqual(raw,old);
 // Existing mature plants on rainy days enter the watered regrowth state.
 state.calendar.day=6;state.plots['tile-10-15'].watered=2;state.plots['tile-10-15'].wateredToday=false;
 storage.setItem(FARM_CALENDAR_SAVE_KEY,JSON.stringify(state));state=store.commit({type:'harvest',plotId:'tile-10-15'});
 assert.equal(state.plots['tile-10-15'].wateredToday,true);
 state=store.commit({type:'advanceDay'});assert.equal(state.plots['tile-10-15'].watered,2);
});

test('migrated ripe strawberry keeps legacy data intact, and full inventory prevents partial harvest',async()=>{
 const [{createFarmCalendarStore,FARM_CALENDAR_SAVE_KEY,LEGACY_FARM_CALENDAR_SAVE_KEY}]=await modulePromise;
 const storage=memory();const old={schemaVersion:2,revision:7,inventory:{carrotSeed:6,strawberrySeed:2,pumpkinSeed:2,carrot:0,strawberry:Number.MAX_SAFE_INTEGER,pumpkin:0},plots:{'tile-10-15':{crop:'strawberry',watered:2,wateredToday:false}},pet:{affection:4,interactions:4,lastAction:'pet'},calendar:{year:1,season:'spring',day:1}};
 const raw=JSON.stringify(old);storage.setItem(LEGACY_FARM_CALENDAR_SAVE_KEY,raw);
 const store=createFarmCalendarStore({storage});assert.throws(()=>store.commit({type:'harvest',plotId:'tile-10-15'},{expectedRevision:7}),{code:'INVENTORY_LIMIT'});
 assert.equal(storage.getItem(FARM_CALENDAR_SAVE_KEY),null);assert.equal(storage.getItem(LEGACY_FARM_CALENDAR_SAVE_KEY),raw);
 old.inventory.strawberry=0;const safeRaw=JSON.stringify(old);storage.setItem(LEGACY_FARM_CALENDAR_SAVE_KEY,safeRaw);
 const harvested=store.commit({type:'harvest',plotId:'tile-10-15'},{expectedRevision:7});
 assert.equal(harvested.inventory.strawberry,3);assert.equal(harvested.plots['tile-10-15'].watered,1);
 assert.equal(harvested.pet.affection,4);assert.equal(storage.getItem(LEGACY_FARM_CALENDAR_SAVE_KEY),safeRaw);
});
