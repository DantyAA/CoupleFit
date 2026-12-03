const {test}=require('node:test');
const assert=require('node:assert/strict');
test('real harvest and handcraft progress share the farm write; rewards claim once and failed saves mint nothing',async()=>{
 const {createFarmCalendarStore,FARM_CALENDAR_SAVE_KEY}=await import('../game/farm-calendar-store.mjs');
 const data=new Map([['private-health-fixture','synthetic-health-untouched']]);let failWrite=false,writes=0;
 const storage={getItem:k=>data.get(k)??null,setItem(k,v){if(failWrite)throw Error('full');writes++;data.set(k,v);}};
 const store=createFarmCalendarStore({storage,supportsQuestJournal:true});let s=store.load();const act=c=>s=store.commit(c,{expectedRevision:s.revision});
 // Acceptance itself grants no progress or operating coins.
 act({type:'questAction',action:'accept',id:'carrot_basket'});const initialCoins=s.coins;
 assert.equal(s.questJournal.entries.carrot_basket.remaining,2);
 act({type:'plant',plotId:'field',crop:'carrot'});act({type:'water',plotId:'field'});act({type:'advanceDay'});act({type:'water',plotId:'field'});act({type:'advanceDay'});act({type:'harvest',plotId:'field'});
 assert.equal(s.questJournal.entries.carrot_basket.completed,true);assert.equal(s.inventory.carrot,3);assert.equal(s.coins,initialCoins);
 const raw=data.get(FARM_CALENDAR_SAVE_KEY),revision=s.revision;failWrite=true;
 assert.throws(()=>act({type:'questAction',action:'claim',id:'carrot_basket'}),{code:'STORAGE_WRITE'});assert.equal(data.get(FARM_CALENDAR_SAVE_KEY),raw);failWrite=false;
 act({type:'questAction',action:'claim',id:'carrot_basket'});assert.equal(s.coins,initialCoins+20);assert.equal(s.questJournal.entries.carrot_basket.claimed,true);
 const claimed=data.get(FARM_CALENDAR_SAVE_KEY);assert.throws(()=>act({type:'questAction',action:'claim',id:'carrot_basket'}),{code:'QUEST_REWARD_UNAVAILABLE'});assert.equal(data.get(FARM_CALENDAR_SAVE_KEY),claimed);
 assert.throws(()=>store.commit({type:'questAction',action:'accept',id:'strawberry_basket'},{expectedRevision:revision}),{code:'REVISION_CONFLICT'});
 act({type:'questAction',action:'accept',id:'wooden_keepsake'});
 s.exploration.inventory.driftwood=4;data.set(FARM_CALENDAR_SAVE_KEY,JSON.stringify(s));
 act({type:'workshopStart',id:'craft',recipe:'wooden_charm'});assert.equal(s.questJournal.entries.wooden_keepsake.completed,false);act({type:'advanceDay'});act({type:'workshopCollect',id:'craft'});assert.equal(s.questJournal.entries.wooden_keepsake.completed,true);assert.equal(s.workshop.products.wooden_charm,1);act({type:'questAction',action:'claim',id:'wooden_keepsake'});assert.equal(s.coins,initialCoins+45);
 assert.deepEqual(store.load(),s);assert.equal(data.size,2);assert.equal(data.get('private-health-fixture'),'synthetic-health-untouched');
 assert.throws(()=>createFarmCalendarStore({storage}).load(),{code:'QUEST_JOURNAL_NOT_READY'});assert.ok(writes>0);
});
