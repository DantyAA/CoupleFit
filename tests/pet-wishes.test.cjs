const {test}=require('node:test');
const assert=require('node:assert/strict');
const modules=Promise.all([import('../game/pet-wishes.mjs'),import('../game/save-store.mjs')]);
const code=expected=>error=>error.code===expected;
async function setup(){
 const [wish,world]=await modules;let at=1000,quota=false;
 const map=new Map();const storage={getItem:key=>map.has(key)?map.get(key):null,setItem:(key,value)=>{if(quota&&key===wish.PET_WISHES_KEY)throw new Error('QuotaExceeded');map.set(key,value);}};
 const store=world.createWorldStore({storage,now:()=>at}),book=wish.createPetWishBook({storage,now:()=>at});
 const packet=command=>{const before=store.load(),after=store.commit(command,{expectedRevision:before.revision});return{before,after,command};};
 return{...wish,...world,map,storage,store,book,packet,advance:n=>at+=n,quota:value=>quota=value};
}
test('complete branched picnic uses saved plant/harvest/feed/pet events and persists one keepsake',async()=>{
 const x=await setup();let b=x.book.start('moonberry-picnic','shady',{worldRevision:x.store.load().revision});
 assert.equal(b.active.ready,false);assert.equal(b.chapters.length,0);
 for(const command of [{type:'pet'},{type:'plant',plotId:'plot-1'}])x.book.recordWorldCommit(x.packet(command));
 assert.throws(()=>x.store.commit({type:'harvest',plotId:'plot-1'}),code('CROP_NOT_READY'));
 x.advance(x.WORLD_RULES.growthMs);
 x.book.recordWorldCommit(x.packet({type:'harvest',plotId:'plot-1'}));
 const feed=x.packet({type:'feed'});b=x.book.recordWorldCommit(feed);
 assert.equal(b.active.ready,true);assert.deepEqual(b.active.progress,{plant:1,harvest:1,feed:1,pet:1});
 assert.equal(b.chapters.length,0);
 const worldBeforeClaim=x.map.get(x.WORLD_SAVE_KEY);
 b=x.book.claim({expectedRevision:b.revision});assert.equal(b.chapters.length,1);
 assert.equal(b.chapters[0].choice,'shady');assert.equal(b.chapters[0].keepsake,'月莓野餐页');
 assert.match(b.chapters[0].story,/树荫/);assert.equal(b.chapters[0].events.length,4);
 assert.equal(x.map.get(x.WORLD_SAVE_KEY),worldBeforeClaim);
 const raw=x.map.get(x.PET_WISHES_KEY);assert.deepEqual(x.book.claim(),b);assert.equal(x.map.get(x.PET_WISHES_KEY),raw);
 assert.deepEqual(x.createPetWishBook({storage:x.storage}).load(),b);
});
test('historical events, replays and invalid alternative histories cannot inflate progress',async()=>{
 const x=await setup();const old=x.packet({type:'pet'});
 x.book.start('moonberry-picnic','sunny',{worldRevision:old.after.revision});
 let b=x.book.recordWorldCommit(old);assert.equal(b.active.events.length,0);
 const event=x.packet({type:'plant',plotId:'plot-1'});b=x.book.recordWorldCommit(event);
 const raw=x.map.get(x.PET_WISHES_KEY);assert.deepEqual(x.book.recordWorldCommit(event),b);assert.equal(x.map.get(x.PET_WISHES_KEY),raw);
 const forkStorage={raw:JSON.stringify(event.before),getItem(){return this.raw;},setItem(_,value){this.raw=value;}};
 const fork=x.createWorldStore({storage:forkStorage,now:()=>event.after.updatedAt});
 const alternate={before:event.before,after:fork.commit({type:'pet'}),command:{type:'pet'}};
 assert.throws(()=>x.book.recordWorldCommit(alternate),code('EVENT_CONFLICT'));
 const forged=structuredClone(event);forged.after.inventory.berry=999;
 assert.throws(()=>x.book.recordWorldCommit(forged),code('INVALID_WORLD_EVENT'));
 assert.equal(x.map.get(x.PET_WISHES_KEY),raw);
 assert.throws(()=>x.book.claim(),code('WISH_NOT_READY'));
 assert.throws(()=>x.book.start('quiet-company','nearby',{worldRevision:2}),code('WISH_LOCKED'));
});
test('deferring and long offline absence preserve progress without generating events or penalties',async()=>{
 const x=await setup();x.book.defer();
 assert.equal(x.book.load().deferred,true);assert.equal(x.book.load().active,null);
 x.book.start('moonberry-picnic','sunny',{worldRevision:0});
 x.book.recordWorldCommit(x.packet({type:'pet'}));let b=x.book.defer();
 assert.equal(b.active.paused,true);
 x.book.recordWorldCommit(x.packet({type:'plant',plotId:'plot-1'}));
 assert.equal(x.book.load().active.events.length,1);
 const raw=x.map.get(x.PET_WISHES_KEY),worldRaw=x.map.get(x.WORLD_SAVE_KEY);
 x.advance(30*86400000);
 b=x.book.load();assert.equal(x.map.get(x.PET_WISHES_KEY),raw);assert.equal(x.map.get(x.WORLD_SAVE_KEY),worldRaw);
 assert.equal(b.active.events.length,1);assert.equal(b.active.progress.pet,1);
 b=x.book.start('moonberry-picnic','shady',{worldRevision:x.store.load().revision});
 assert.equal(b.active.paused,false);assert.equal(b.active.choice,'shady');assert.equal(b.active.events.length,1);
});
test('all three authored chapters unlock sequentially with bounded progress and recorded branches',async()=>{
 const x=await setup();
 const act=command=>x.book.recordWorldCommit(x.packet(command));
 x.book.start('moonberry-picnic','sunny',{worldRevision:0});
 act({type:'plant',plotId:'plot-1'});x.advance(x.WORLD_RULES.growthMs);act({type:'harvest',plotId:'plot-1'});act({type:'feed'});act({type:'pet'});x.book.claim();
 x.book.start('little-garden','free',{worldRevision:x.store.load().revision});
 for(const n of[1,2,3])act({type:'plant',plotId:'plot-'+n});x.advance(x.WORLD_RULES.growthMs);
 for(const n of[1,2,3])act({type:'harvest',plotId:'plot-'+n});act({type:'pet'});x.book.claim();
 x.book.start('quiet-company','space',{worldRevision:x.store.load().revision});
 for(let i=0;i<5;i++)act({type:'pet'});act({type:'feed'});
 assert.equal(x.book.load().active.events.length,3);
 const b=x.book.claim();assert.equal(b.chapters.length,3);assert.equal(b.offer,null);assert.equal(b.active,null);
 assert.deepEqual(b.chapters.map(c=>c.choice),['sunny','free','space']);
 assert.equal(new Set(b.chapters.flatMap(c=>c.events.map(e=>e.worldRevision))).size,14);
});
test('wish quota failure leaves the separately committed world saved and can retry exactly once',async()=>{
 const x=await setup();x.book.start('moonberry-picnic','sunny',{worldRevision:0});
 const event=x.packet({type:'pet'});const worldRaw=x.map.get(x.WORLD_SAVE_KEY),bookRaw=x.map.get(x.PET_WISHES_KEY);
 x.quota(true);assert.throws(()=>x.book.recordWorldCommit(event),error=>error.code==='STORAGE_WRITE'&&/已保存的游戏进度不受影响/.test(error.message));
 assert.equal(x.map.get(x.WORLD_SAVE_KEY),worldRaw);assert.equal(x.map.get(x.PET_WISHES_KEY),bookRaw);
 x.quota(false);x.book.recordWorldCommit(event);x.book.recordWorldCommit(event);assert.equal(x.book.load().active.events.length,1);
 assert.throws(()=>x.book.defer({expectedRevision:0}),code('REVISION_CONFLICT'));
});
test('bad saves stay intact, invalid starts fail, and proof packets are never mutated',async()=>{
 const x=await setup();assert.throws(()=>x.book.start('moonberry-picnic','missing',{worldRevision:0}),code('INVALID_CHOICE'));
 assert.throws(()=>x.book.start('moonberry-picnic','sunny'),code('INVALID_WORLD_REVISION'));
 x.book.start('moonberry-picnic','sunny',{worldRevision:0});const event=x.packet({type:'pet'}),before=JSON.stringify(event);
 x.book.recordWorldCommit(event);assert.equal(JSON.stringify(event),before);
 for(const raw of['{broken','{"schemaVersion":99}',JSON.stringify({...JSON.parse(x.map.get(x.PET_WISHES_KEY)),revision:-1}),JSON.stringify({...JSON.parse(x.map.get(x.PET_WISHES_KEY)),active:0})]){
  x.map.set(x.PET_WISHES_KEY,raw);assert.throws(()=>x.book.load());assert.throws(()=>x.book.defer());assert.equal(x.map.get(x.PET_WISHES_KEY),raw);
 }
});
