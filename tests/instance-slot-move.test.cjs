const {test}=require('node:test');
const assert=require('node:assert/strict');
test('source inventory gestures atomically move/split/merge/swap exact variants without cursor loss',async()=>{
 const {createFarmCalendarStore,FARM_CALENDAR_SAVE_KEY}=await import('../game/farm-calendar-store.mjs');
 const data=new Map([['health-sentinel','unchanged']]);let reject=false;
 const storage={getItem:k=>data.get(k)??null,setItem(k,v){if(reject)throw Error('synthetic write failure');data.set(k,v);}};
 const store=createFarmCalendarStore({storage,supportsItemInstances:true});let state=store.load();
 const pink={itemId:'strawberry_preserve',quality:2,count:7,maxStack:999,modData:{flavor:'strawberry'},color:{r:210,g:120,b:130}},gold={...pink,quality:4,count:2};
 state.itemInstances={schemaVersion:1,revision:0,capacity:24,slots:[pink,gold],lastTickSlotChanged:'0'};storage.setItem(FARM_CALENDAR_SAVE_KEY,JSON.stringify(state));
 const move=(from,to,mode='all',bankRevision=state.itemInstances.revision)=>store.commit({type:'instanceMove',from,to,mode,bankRevision},{expectedRevision:state.revision});
 const coins=state.coins;state=move(0,3,'half');assert.equal(state.itemInstances.slots[0].count,3);assert.deepEqual(state.itemInstances.slots[3],{...pink,count:4});
 state=move(3,0,'one');assert.equal(state.itemInstances.slots[0].count,4);assert.equal(state.itemInstances.slots[3].count,3);
 let raw=data.get(FARM_CALENDAR_SAVE_KEY);assert.throws(()=>move(0,1,'half'),{code:'INSTANCE_MOVE_TARGET_INCOMPATIBLE'});assert.equal(data.get(FARM_CALENDAR_SAVE_KEY),raw);
 state=move(0,1);assert.deepEqual(state.itemInstances.slots[0],gold);assert.deepEqual(state.itemInstances.slots[1],{...pink,count:4});
 const oldRevision=state.itemInstances.revision;state=move(3,1);assert.equal(state.itemInstances.slots[1].count,7);assert.equal(state.itemInstances.slots[3],null);raw=data.get(FARM_CALENDAR_SAVE_KEY);
 assert.throws(()=>move(1,2,'all',oldRevision),{code:'REVISION_CONFLICT'});assert.equal(data.get(FARM_CALENDAR_SAVE_KEY),raw);
 reject=true;assert.throws(()=>move(1,5));assert.equal(data.get(FARM_CALENDAR_SAVE_KEY),raw);reject=false;
 assert.deepEqual(store.load(),state);assert.equal(state.coins,coins);assert.equal(data.get('health-sentinel'),'unchanged');
});
