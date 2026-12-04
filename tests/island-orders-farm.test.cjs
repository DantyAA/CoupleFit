const {test}=require('node:test');
const assert=require('node:assert/strict');
test('real multi-objective order commits harvest, gathering, fish and one reward in the farm snapshot',async()=>{
 const {createFarmCalendarStore,FARM_CALENDAR_SAVE_KEY}=await import('../game/farm-calendar-store.mjs');
 const {createFarmFishingStore}=await import('../game/fish-facility-host.mjs');
 const {expireIslandOrders,applyIslandOrderAction,islandOrderBoard,islandOrderView}=await import('../game/special-order-host.mjs');
 const data=new Map([['synthetic-health-sentinel','untouched']]);let failWrite=false;
 const storage={getItem:k=>data.get(k)??null,setItem(k,v){if(failWrite)throw Error('full');data.set(k,v);}};
 const flags={supportsIslandOrders:true,supportsCropLifecycle:true,supportsUnifiedSoil:true,supportsIndoorPots:true,supportsGrass:true,supportsGiantCrops:true,supportsFishery:true};
 const store=createFarmCalendarStore({storage,...flags});let s=store.load();const act=c=>s=store.commit(c,{expectedRevision:s.revision,indoorPotRooms:[],grassContext:{buildingRevision:0,pathRevision:0}});
 assert.equal(s.islandOrders,undefined);const board=islandOrderBoard(undefined,s.calendar);assert.equal(board.state.buttons.left.visible,true);assert.equal(board.state.buttons.right.visible,false);assert.equal(board.team.availableSpecialOrders.length,1);
 failWrite=true;assert.throws(()=>act({type:'islandOrderAction',id:'weekend_table',action:'accept'}),{code:'STORAGE_WRITE'});assert.equal(data.get(FARM_CALENDAR_SAVE_KEY),undefined);failWrite=false;
 act({type:'islandOrderAction',id:'weekend_table',action:'accept'});const coins=s.coins;
 assert.equal(islandOrderView(s.islandOrders,s.calendar).canAccept,false);const acceptedRaw=data.get(FARM_CALENDAR_SAVE_KEY);assert.throws(()=>act({type:'islandOrderAction',id:'weekend_table',action:'accept'}),{code:'ORDER_ALREADY_ACCEPTED'});assert.equal(data.get(FARM_CALENDAR_SAVE_KEY),acceptedRaw);
 assert.deepEqual(s.islandOrders.entry.counts,[0,0,0]);assert.throws(()=>act({type:'islandOrderAction',id:'weekend_table',action:'claim'}),{code:'ORDER_REWARD_UNAVAILABLE'});
 act({type:'tillSoil',plotIds:['tile-10-15']});act({type:'plant',plotId:'tile-10-15',crop:'carrot'});act({type:'water',plotId:'tile-10-15'});act({type:'explorationGather',node:'meadow_wood'});assert.deepEqual(s.islandOrders.entry.counts,[0,2,0]);
 act({type:'advanceDay'});act({type:'water',plotId:'tile-10-15'});act({type:'explorationGather',node:'meadow_wood'});act({type:'advanceDay'});act({type:'harvest',plotId:'tile-10-15'});assert.deepEqual(s.islandOrders.entry.counts,[3,4,0]);assert.equal(s.inventory.carrot,3);assert.equal(s.exploration.inventory.driftwood,4);assert.equal(s.coins,coins);
 const fish=createFarmFishingStore({farmStore:store,storage});fish.commit({type:'cast'},{expectedRevision:fish.load().revision,now:1000,weather:'clear'});s=store.load();assert.equal(s.islandOrders.entry.status,0);
 // Only force synthetic species, keeping the real cast/readiness/reel protocol.
 s.fishery.pending.fish='silverMinnow';data.set(FARM_CALENDAR_SAVE_KEY,JSON.stringify(s));const now=s.fishery.pending.readyAt;fish.commit({type:'reel'},{expectedRevision:s.fishery.revision,now,weather:'clear'});s=store.load();assert.deepEqual(s.islandOrders.entry.counts,[3,4,1]);assert.equal(s.islandOrders.entry.status,1);assert.equal(s.fishery.inventory.silverMinnow,1);assert.equal(s.coins,coins);
 const late=islandOrderView(s.islandOrders,{year:1,season:'spring',day:8});assert.equal(late.status,'complete');assert.equal(late.canAccept,false);
 const raw=data.get(FARM_CALENDAR_SAVE_KEY);failWrite=true;assert.throws(()=>act({type:'islandOrderAction',id:'weekend_table',action:'claim'}),{code:'STORAGE_WRITE'});assert.equal(data.get(FARM_CALENDAR_SAVE_KEY),raw);failWrite=false;
 act({type:'islandOrderAction',id:'weekend_table',action:'claim'});assert.equal(s.coins,coins+60);assert.equal(s.islandOrders.entry.claimed,true);const claimed=data.get(FARM_CALENDAR_SAVE_KEY);assert.throws(()=>act({type:'islandOrderAction',id:'weekend_table',action:'claim'}),{code:'ORDER_REWARD_UNAVAILABLE'});assert.equal(data.get(FARM_CALENDAR_SAVE_KEY),claimed);
 assert.throws(()=>createFarmCalendarStore({storage,...flags,supportsIslandOrders:false}).load(),{code:'ISLAND_ORDERS_NOT_READY'});assert.deepEqual(store.load(),s);assert.equal(data.size,2);assert.equal(data.get('synthetic-health-sentinel'),'untouched');
 assert.equal(islandOrderView(s.islandOrders,s.calendar).canAccept,false);while(s.calendar.day<8)act({type:'advanceDay'});
 const nextWeek=islandOrderView(s.islandOrders,s.calendar);assert.equal(nextWeek.canAccept,true);assert.equal(nextWeek.previouslyCompleted,true);assert.deepEqual(nextWeek.objectives.map(o=>o.count),[0,0,0]);assert.equal(s.coins,coins+60);
 act({type:'islandOrderAction',id:'weekend_table',action:'accept'});assert.equal(s.islandOrders.entry.attempt,2);assert.deepEqual(s.islandOrders.entry.counts,[0,0,0]);assert.equal(s.coins,coins+60);assert.equal(s.islandOrders.entry.claimed,false);
 const first=applyIslandOrderAction({schemaVersion:1,revision:0,entry:null},'accept',{year:1,season:'spring',day:7},0).ledger;assert.equal(first.entry.dueDate,7);const expired=expireIslandOrders(first,{year:1,season:'spring',day:8});assert.equal(expired.entry.status,2);const retry=applyIslandOrderAction(expired,'accept',{year:1,season:'spring',day:8},0);assert.equal(retry.coins,0);assert.equal(retry.ledger.entry.attempt,2);assert.deepEqual(retry.ledger.entry.counts,[0,0,0]);
});
