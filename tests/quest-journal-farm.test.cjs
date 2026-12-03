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

test('v1 journal upgrades read-only; real gathering and successful reels require reporting before one-time rewards',async()=>{
 const {createFarmCalendarStore,FARM_CALENDAR_SAVE_KEY}=await import('../game/farm-calendar-store.mjs');
 const {createFarmFishingStore}=await import('../game/fish-facility-host.mjs');
 const {createQuestJournal,validateQuestJournal}=await import('../game/quest-journal-host.mjs');
 const data=new Map(),storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)};
 const flags={supportsQuestJournal:true,supportsCropLifecycle:true,supportsUnifiedSoil:true,supportsIndoorPots:true,supportsGrass:true,supportsGiantCrops:true,supportsFishery:true};
 const store=createFarmCalendarStore({storage,...flags});let s=store.load(),j=createQuestJournal();
 j={schemaVersion:1,revision:4,entries:Object.fromEntries(['carrot_basket','strawberry_basket','wooden_keepsake'].map(id=>[id,j.entries[id]]))};j.entries.carrot_basket={accepted:true,completed:true,claimed:true,remaining:0};s.questJournal=j;const legacy=JSON.stringify(s);data.set(FARM_CALENDAR_SAVE_KEY,legacy);
 s=store.load();assert.equal(data.get(FARM_CALENDAR_SAVE_KEY),legacy);assert.equal(s.questJournal.schemaVersion,3);assert.equal(s.questJournal.entries.carrot_basket.claimed,true);assert.equal(s.questJournal.entries.wood_for_home.remaining,4);validateQuestJournal(s.questJournal);
 const act=c=>s=store.commit(c,{expectedRevision:s.revision});
 act({type:'questAction',action:'accept',id:'wood_for_home'});act({type:'explorationGather',node:'meadow_wood'});assert.equal(s.questJournal.entries.wood_for_home.remaining,2);const cooldown=data.get(FARM_CALENDAR_SAVE_KEY);assert.throws(()=>act({type:'explorationGather',node:'meadow_wood'}));assert.equal(data.get(FARM_CALENDAR_SAVE_KEY),cooldown);
 s=store.commit({type:'advanceDay'},{expectedRevision:s.revision,indoorPotRooms:[]});act({type:'explorationGather',node:'meadow_wood'});assert.equal(s.exploration.inventory.driftwood,4);assert.equal(s.questJournal.entries.wood_for_home.remaining,0);assert.equal(s.questJournal.entries.wood_for_home.completed,false);assert.throws(()=>act({type:'questAction',action:'claim',id:'wood_for_home'}),{code:'QUEST_REWARD_UNAVAILABLE'});
 act({type:'questAction',action:'report',id:'wood_for_home'});const before=s.coins;act({type:'questAction',action:'claim',id:'wood_for_home'});assert.equal(s.coins,before+18);assert.equal(s.exploration.inventory.driftwood,4);
 act({type:'questAction',action:'accept',id:'waterside_memory'});const fish=createFarmFishingStore({farmStore:store,storage});let now=1000;
 for(let i=0;i<2;i++){
  fish.commit({type:'cast'},{expectedRevision:fish.load().revision,now,weather:'clear'});s=store.load();assert.equal(s.questJournal.entries.waterside_memory.remaining,2-i);
  // Synthetic caught species only; keep the actual cast/reel ready-time protocol.
  s.fishery.pending.fish='silverMinnow';data.set(FARM_CALENDAR_SAVE_KEY,JSON.stringify(s));now=s.fishery.pending.readyAt;fish.commit({type:'reel'},{expectedRevision:s.fishery.revision,now,weather:'clear'});s=store.load();now++;
 }
 assert.equal(s.fishery.inventory.silverMinnow,2);assert.equal(s.questJournal.entries.waterside_memory.remaining,0);assert.equal(s.questJournal.entries.waterside_memory.completed,false);
 const caught=data.get(FARM_CALENDAR_SAVE_KEY);assert.throws(()=>fish.commit({type:'reel'},{expectedRevision:s.fishery.revision,now,weather:'clear'}),{code:'NO_CAST'});assert.equal(data.get(FARM_CALENDAR_SAVE_KEY),caught);
 act({type:'questAction',action:'report',id:'waterside_memory'});act({type:'questAction',action:'claim',id:'waterside_memory'});assert.equal(s.coins,before+43);assert.equal(s.fishery.inventory.silverMinnow,2);assert.deepEqual(store.load(),s);assert.equal(data.size,1);
});

test('delivery consumes one source-planned stack once, preserves metadata and never awards coins before claim',async()=>{
 const {createItemDeliveryQuest,planItemDeliveryStack,checkItemDeliveryQuest}=await import('../game/ported/quests/item-delivery-quest.mjs');
 const q=createItemDeliveryQuest({target:'synthetic-recipient',itemId:'(O)carrot',number:3,questDescription:'synthetic',returnDialogue:'synthetic'},{qualifyItemId:id=>id});
 const item={itemId:'carrot',qualifiedItemId:'(O)carrot',typeId:'(O)',count:5,quality:2,modData:{synthetic:'keep'}};
 assert.equal(planItemDeliveryStack(q,item,{probe:true}).consumed,null);
 const split=planItemDeliveryStack(q,item);assert.deepEqual(split.consumed,{...item,count:3});assert.deepEqual(split.remainingItem,{...item,count:2});assert.equal(item.count,5);
 assert.equal(checkItemDeliveryQuest(q,{npc:{Name:'wrong',IsVillager:true},item}).matches,false);
 const original=checkItemDeliveryQuest(q,{npc:{Name:'synthetic-recipient',IsVillager:true},item});assert.equal(original.completed,true);assert.deepEqual(original.remainingItem,{...item,count:2});assert.equal(checkItemDeliveryQuest(original.state,{npc:{Name:'synthetic-recipient',IsVillager:true},item}).consumed,null);
 const {createFarmCalendarStore,FARM_CALENDAR_SAVE_KEY}=await import('../game/farm-calendar-store.mjs');
 const data=new Map();let failWrite=false;const storage={getItem:k=>data.get(k)??null,setItem(k,v){if(failWrite)throw Error('full');data.set(k,v);}};const store=createFarmCalendarStore({storage,supportsQuestJournal:true});let s=store.load();const act=c=>s=store.commit(c,{expectedRevision:s.revision});
 s.inventory.carrot=1005;data.set(FARM_CALENDAR_SAVE_KEY,JSON.stringify(s));
 assert.throws(()=>act({type:'questAction',action:'deliver',id:'pantry_delivery'}),{code:'QUEST_DELIVERY_UNAVAILABLE'});
 act({type:'questAction',action:'accept',id:'pantry_delivery'});const raw=data.get(FARM_CALENDAR_SAVE_KEY),coins=s.coins;
 failWrite=true;assert.throws(()=>act({type:'questAction',action:'deliver',id:'pantry_delivery'}),{code:'STORAGE_WRITE'});assert.equal(data.get(FARM_CALENDAR_SAVE_KEY),raw);failWrite=false;
 act({type:'questAction',action:'deliver',id:'pantry_delivery'});assert.equal(s.inventory.carrot,1002);assert.equal(s.coins,coins);assert.equal(s.questJournal.entries.pantry_delivery.completed,true);
 const delivered=data.get(FARM_CALENDAR_SAVE_KEY);assert.throws(()=>act({type:'questAction',action:'deliver',id:'pantry_delivery'}),{code:'QUEST_DELIVERY_UNAVAILABLE'});assert.equal(data.get(FARM_CALENDAR_SAVE_KEY),delivered);
 act({type:'questAction',action:'claim',id:'pantry_delivery'});assert.equal(s.coins,coins+45);assert.equal(s.inventory.carrot,1002);assert.equal(data.size,1);assert.deepEqual(store.load(),s);
 const legacy={...s.questJournal,schemaVersion:2,entries:Object.fromEntries(Object.entries(s.questJournal.entries).filter(([id])=>id!=='pantry_delivery'))};s.questJournal=legacy;const old=JSON.stringify(s);data.set(FARM_CALENDAR_SAVE_KEY,old);const read=store.load();assert.equal(data.get(FARM_CALENDAR_SAVE_KEY),old);assert.equal(read.questJournal.entries.wood_for_home.claimed,s.questJournal.entries.wood_for_home.claimed);assert.equal(read.questJournal.entries.pantry_delivery.accepted,false);
});
