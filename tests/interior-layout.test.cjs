const {test}=require('node:test');
const assert=require('node:assert/strict');
const mod=import('../game/interior-layout.mjs');
const initial=api=>api.createInteriorLayout({homeId:'home-one',width:8,height:8,inventory:{bench:4,chair:8,table:2,bed:1,planter:3,lantern:2,rug:2}});
const opts=s=>({homeId:s.homeId,expectedRevision:s.revision,actors:[{id:'person-a',x:4,y:7},{id:'person-b',x:5,y:7}]});
const apply=(api,s,c,o=opts(s))=>api.applyInteriorLayout(s,c,o);
function success(r){assert.equal(r.ok,true,JSON.stringify(r));return r.next;}
const place=(kind,x,y,rotation=0)=>({type:'place',kind,x,y,rotation});
function totals(s){return Object.fromEntries(Object.keys(s.inventory).map(k=>[k,s.inventory[k]+s.furniture.filter(f=>f.kind===k).length]));}

test('empty homes grant no items; interaction metadata and finite finish catalogs are reused',async()=>{
 const api=await mod,{INTERACTION_CAPABILITIES}=await import('../game/furniture-interactions.mjs');
 const s=api.createInteriorLayout({homeId:'home-one',width:4,height:4});
 assert.equal(s.doorway.y,3);assert.deepEqual(Object.values(s.inventory),[0,0,0,0,0,0,0]);
 assert.equal(apply(api,s,place('chair',0,0),{homeId:s.homeId,expectedRevision:0,actors:[]}).code,'ITEM_UNAVAILABLE');
 for(const kind of ['bench','chair','table'])for(const key of ['seats','slots'])assert.equal(api.INTERIOR_CATALOG[kind][key],INTERACTION_CAPABILITIES[kind][key]);
 let finished=success(apply(api,s,{type:'wall',finish:'sage'},{homeId:s.homeId,expectedRevision:0}));
 finished=success(apply(api,finished,{type:'floor',finish:'stone'},{homeId:s.homeId,expectedRevision:1}));
 assert.equal(finished.wallFinish,'sage');assert.equal(finished.floorFinish,'stone');assert.deepEqual(finished.inventory,s.inventory);
 assert.equal(apply(api,finished,{type:'wall',finish:'unlisted'}).code,'INVALID_FINISH');
});
test('place move rotate reclaim conserve all items and monotonic IDs without mutating any input',async()=>{
 const api=await mod;let s=initial(api);const before=JSON.stringify(s),original=totals(s),command=place('bench',1,1),options=opts(s),commandBefore=JSON.stringify(command),optionsBefore=JSON.stringify(options);
 let next=success(apply(api,s,command,options));assert.equal(JSON.stringify(s),before);assert.equal(JSON.stringify(command),commandBefore);assert.equal(JSON.stringify(options),optionsBefore);
 assert.equal(next.inventory.bench,3);assert.equal(next.furniture[0].id,'interior-1');assert.equal(next.revision,1);
 next=success(apply(api,next,{type:'move',id:'interior-1',x:3,y:2}));
 next=success(apply(api,next,{type:'rotate',id:'interior-1',rotation:90}));assert.equal(next.furniture[0].rotation,90);
 next=success(apply(api,next,{type:'reclaim',id:'interior-1'}));assert.deepEqual(next.inventory,s.inventory);assert.deepEqual(next.furniture,[]);assert.deepEqual(totals(next),original);
 next=success(apply(api,next,place('bench',1,1)));assert.equal(next.furniture[0].id,'interior-2');assert.deepEqual(totals(next),original);
 // Discarding a successful preview is cancellation: original state is untouched.
 assert.equal(JSON.stringify(s),before);
});
test('rotated footprints respect bounds, solid overlap, independent rug layer and doorway',async()=>{
 const api=await mod;let s=initial(api);
 s=success(apply(api,s,place('bed',6,1,0)));
 assert.equal(apply(api,s,{type:'rotate',id:s.furniture[0].id,rotation:90}).code,'OUT_OF_BOUNDS');
 assert.equal(apply(api,s,place('chair',6,2)).code,'OVERLAP');
 s=success(apply(api,s,place('rug',5,1))); // rug underneath bed is allowed
 assert.equal(apply(api,s,place('rug',4,1)).code,'OVERLAP');
 assert.equal(apply(api,s,place('chair',4,7)).code,'DOORWAY_BLOCKED');
 assert.equal(apply(api,s,place('rug',3,6)).code,'DOORWAY_BLOCKED');
 assert.equal(apply(api,s,place('table',7,5)).code,'OUT_OF_BOUNDS');
 s=success(apply(api,s,place('bench',1,1,270)));assert.equal(s.furniture.at(-1).rotation,270);
});
test('room partitions and trapped actor tiles are rejected even with a clear doorway',async()=>{
 const api=await mod;let s=initial(api);
 // Build a nearly complete horizontal wall; last chair would cut off half room.
 for(let x=0;x<7;x++)s=success(apply(api,s,place('chair',x,3)));
 const before=JSON.stringify(s);assert.equal(apply(api,s,place('chair',7,3)).code,'ROOM_PARTITIONED');assert.equal(JSON.stringify(s),before);
 assert.equal(apply(api,initial(api),place('chair',5,7)).code,'ACTOR_BLOCKED');
 // A 1-cell pocket is invalid even when both actors remain in the main area.
 let pocket=initial(api);pocket=success(apply(api,pocket,place('chair',1,0)));
 assert.equal(apply(api,pocket,place('chair',0,1)).code,'ROOM_PARTITIONED');
});
test('single revision and explicit home scope reject stale or cross-home edits',async()=>{
 const api=await mod,s=initial(api),next=success(apply(api,s,place('chair',1,1)));
 assert.equal(apply(api,next,place('chair',2,1),{...opts(next),expectedRevision:0}).code,'REVISION_CONFLICT');
 assert.equal(apply(api,next,{type:'floor',finish:'maple'},{...opts(next),homeId:'home-two'}).code,'HOME_MISMATCH');
 assert.equal(apply(api,next,place('chair',2,1),{homeId:s.homeId,expectedRevision:1}).code,'INVALID_ACTORS');
 assert.equal(apply(api,next,place('chair',2,1),{...opts(next),actors:[{id:'person-a',x:1,y:1}]}).code,'INVALID_ACTORS');
 assert.equal(apply(api,s,{type:'move',id:'interior-404',x:1,y:1}).code,'NOT_FOUND');
});
test('malformed states and commands, count and ID limits fail without mutation',async()=>{
 const api=await mod,s=initial(api),raw=JSON.stringify(s);
 for(const command of [null,{},place('unknown',1,1),place('chair',-1,1),place('chair',1,1,45),{...place('chair',1,1),extra:1}])assert.equal(apply(api,s,command).ok,false);
 const invalid=[{...s,homeId:''},{...s,width:33},{...s,revision:-1},{...s,inventory:{...s.inventory,chair:NaN}},{...s,inventory:{...s.inventory,extra:1}},{...s,doorway:{x:3,y:3}}];
 for(const bad of invalid)assert.equal(apply(api,bad,place('chair',1,1)).code,'INVALID_STATE');
 assert.equal(apply(api,{...s,revision:Number.MAX_SAFE_INTEGER},place('chair',1,1),{...opts(s),expectedRevision:Number.MAX_SAFE_INTEGER}).code,'REVISION_LIMIT');
 assert.equal(apply(api,{...s,nextId:999999999},place('chair',1,1)).code,'ITEM_LIMIT');
 let placed=success(apply(api,s,place('chair',1,1)));placed.inventory.chair=999;
 assert.equal(apply(api,placed,{type:'reclaim',id:'interior-1'}).code,'INVENTORY_LIMIT');
 const repeated={...placed,nextId:3,furniture:[placed.furniture[0],{...placed.furniture[0],x:2}]};
 assert.equal(apply(api,repeated,{type:'floor',finish:'oak'}).code,'INVALID_STATE');
 assert.equal(JSON.stringify(s),raw);
 assert.throws(()=>api.createInteriorLayout({homeId:'home-one',inventory:{chair:-1}}),TypeError);
 assert.throws(()=>api.createInteriorLayout({homeId:'home-one',inventory:{unknown:1}}),TypeError);
 assert.throws(()=>api.createInteriorLayout({homeId:'home-one',inventory:{chair:null}}),TypeError);
 assert.equal(api.createInteriorLayout({homeId:'home-one',inventory:Object.create({chair:99})}).inventory.chair,0);
});

test('room item limit and duplicate fresh actors cannot be bypassed',async()=>{
 const api=await mod,s=api.createInteriorLayout({homeId:'home-one',width:32,height:32,inventory:{chair:1}});
 s.nextId=257;s.furniture=Array.from({length:256},(_,i)=>({id:`interior-${i+1}`,kind:'chair',x:i%16,y:Math.floor(i/16),rotation:0}));
 assert.equal(apply(api,s,place('chair',20,20),{homeId:s.homeId,expectedRevision:0,actors:[]}).code,'ITEM_LIMIT');
 const small=initial(api),actor={id:'person-a',x:4,y:7};
 assert.equal(apply(api,small,place('chair',1,1),{...opts(small),actors:[actor,actor]}).code,'INVALID_ACTORS');
 assert.equal(apply(api,small,place('chair',1,1),{...opts(small),actors:[{...actor,x:100}]}).code,'INVALID_ACTORS');
 assert.equal(apply(api,small,place('chair',1,1),{...opts(small),actors:[]}).ok,true,'empty actors are editor-preview only');
});
