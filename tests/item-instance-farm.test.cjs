const {test}=require('node:test');
const assert=require('node:assert/strict');
test('variant machine collection persists exact metadata once, and full bank refuses without clearing output',async()=>{
 const {createFarmCalendarStore,FARM_CALENDAR_SAVE_KEY}=await import('../game/farm-calendar-store.mjs');
 const {createItemInstanceBank}=await import('../game/item-instance-bank.mjs');
 const data=new Map([['health-sentinel','untouched']]),storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)};
 const store=createFarmCalendarStore({storage,supportsItemInstances:true});
 let state=store.load();state.inventory.strawberry=2;storage.setItem(FARM_CALENDAR_SAVE_KEY,JSON.stringify(state));
 state=store.commit({type:'workshopStart',id:'jar',recipe:'strawberry_preserve'});
 assert.equal(state.inventory.strawberry,0);
 const job=state.workshop.stations.jar.machine.job;
 // Synthetic ready output exercises the real collect host; this is not a claim
 // that current recipes already produce flavored/colored quality variants.
 job.remainingDays=0;job.ready=true;Object.assign(job.item,{quality:2,color:{r:215,g:115,b:135},preserveType:'Jelly',preserveId:'strawberry',modData:{note:'kept'},customMetadata:{origin:['farm']},tempData:{ephemeral:true}});
 const expected=structuredClone(job.item);delete expected.tempData;
 storage.setItem(FARM_CALENDAR_SAVE_KEY,JSON.stringify(state));
 state=store.commit({type:'workshopCollect',id:'jar'},{expectedRevision:state.revision});
 assert.deepEqual(state.itemInstances.slots,[expected]);assert.equal(state.itemInstances.capacity,24);
 assert.equal(state.workshop.products.strawberry_preserve,0);assert.equal(state.workshop.stations.jar.machine.job,null);
 assert.deepEqual(store.load(),state);let raw=storage.getItem(FARM_CALENDAR_SAVE_KEY);
 assert.throws(()=>store.commit({type:'workshopCollect',id:'jar'}),{code:'NO_JOB'});assert.equal(storage.getItem(FARM_CALENDAR_SAVE_KEY),raw);
 assert.throws(()=>createFarmCalendarStore({storage}).commit({type:'pet'}),{code:'ITEM_INSTANCES_NOT_READY'});assert.equal(storage.getItem(FARM_CALENDAR_SAVE_KEY),raw);
 state.workshop.stations.jar.machine.job={...job,item:{...expected,quality:1}};
 state.itemInstances={...createItemInstanceBank(1),slots:[expected]};raw=JSON.stringify(state);storage.setItem(FARM_CALENDAR_SAVE_KEY,raw);
 assert.throws(()=>store.commit({type:'workshopCollect',id:'jar'}),{code:'INSTANCE_BANK_FULL'});assert.equal(storage.getItem(FARM_CALENDAR_SAVE_KEY),raw);
 assert.equal(storage.getItem('health-sentinel'),'untouched');
 // The existing ordinary path still credits the count stock, without minting
 // another physical copy in the instance bank.
 state.workshop.stations.jar.machine.job={...job,item:{itemId:'strawberry_preserve',count:1,quality:0,objectType:true,maxStack:999}};
 storage.setItem(FARM_CALENDAR_SAVE_KEY,JSON.stringify(state));state=store.commit({type:'workshopCollect',id:'jar'});
 assert.equal(state.workshop.products.strawberry_preserve,1);assert.deepEqual(state.itemInstances.slots,[expected]);
});

test('real recipe produces flavored jelly, then sells the physical instance once',async()=>{
 const {createFarmCalendarStore,FARM_CALENDAR_SAVE_KEY}=await import('../game/farm-calendar-store.mjs');
 const data=new Map([['health-sentinel','unchanged']]),storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)},store=createFarmCalendarStore({storage,supportsItemInstances:true});
 let state=store.load();state.inventory.strawberry=2;storage.setItem(FARM_CALENDAR_SAVE_KEY,JSON.stringify(state));
 state=store.commit({type:'workshopStart',id:'jar',recipe:'strawberry_preserve'});assert.equal(state.inventory.strawberry,0);
 assert.equal(state.workshop.stations.jar.machine.job.item.price,86);
 state=store.commit({type:'advanceDay'});state=store.commit({type:'advanceDay'});state=store.commit({type:'workshopCollect',id:'jar'});
 assert.equal(state.workshop.products.strawberry_preserve,0);assert.equal(state.itemInstances.slots[0].preservedParentSheetIndex,'strawberry');assert.equal(state.itemInstances.slots[0].edibility,24);
 const coins=state.coins,bankRevision=state.itemInstances.revision;
 state=store.commit({type:'instanceSell',slot:0,quantity:1,bankRevision});assert.equal(state.coins,coins+86);assert.equal(state.itemInstances.slots[0],null);
 const raw=storage.getItem(FARM_CALENDAR_SAVE_KEY);
 assert.throws(()=>store.commit({type:'instanceSell',slot:0,quantity:1,bankRevision}),{code:'REVISION_CONFLICT'});assert.equal(storage.getItem(FARM_CALENDAR_SAVE_KEY),raw);assert.equal(data.get('health-sentinel'),'unchanged');
});
