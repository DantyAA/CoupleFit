const {test}=require('node:test');
const assert=require('node:assert/strict');
const building=import('../game/building-store.mjs');
const collision=import('../game/furniture-collision.mjs');
const preview=import('../game/build-preview.mjs');
function memory(){let raw=null;return {getItem(){return raw},setItem(_,value){raw=value}}}
const actors={player:{x:0,y:0,radius:20},partner:{x:0,y:0,radius:20},cat:{x:0,y:0,radius:18}};
test('legacy save loads without migration writes; rotate and move preserve orientation and materials',async()=>{
 const {createBuildingStore}=await building,storage=memory(),old={schemaVersion:1,revision:1,nextId:2,materials:{wood:8,stone:8},objects:[{id:'object-1',kind:'bench',tileId:'tile-10-20'}]};
 const original=JSON.stringify(old);storage.setItem('',original);const store=createBuildingStore({storage});
 assert.equal(store.load().objects[0].orientation,undefined);assert.equal(storage.getItem(''),original);
 let state=store.commit({type:'rotate',id:'object-1'},{occupiedPlots:[],expectedRevision:1});
 assert.equal(state.schemaVersion,2);assert.equal(state.objects[0].orientation,'side');assert.deepEqual(state.materials,old.materials);
 assert.equal(store.load().objects[0].orientation,'side');
 state=store.commit({type:'move',id:'object-1',tileId:'tile-8-20'},{occupiedPlots:[],expectedRevision:2});
 assert.equal(state.objects[0].orientation,'side');
 state=store.commit({type:'rotate',id:'object-1'},{occupiedPlots:[],expectedRevision:3});
 assert.equal(state.objects[0].orientation,undefined);assert.equal(state.revision,4);
});
test('rotated footprint applies to actor, farmland, furniture, and preview without mutating save',async()=>{
 const {createBuildingStore}=await building,{furnitureObstacles,furnitureOverlapsActor}=await collision,{previewBuildPlacement}=await preview;
 const store=createBuildingStore({storage:memory()});const state=store.commit({type:'place',kind:'bench',tileId:'tile-10-20'},{occupiedPlots:[]});
 const object=state.objects[0],normal=furnitureObstacles([object])[0],side=furnitureObstacles([{...object,orientation:'side'}])[0];
 assert.deepEqual([normal.width,normal.height,side.width,side.height],[60,18,18,60]);
 assert.equal(furnitureOverlapsActor([{...object,orientation:'side'}],{x:504,y:1007},0),true);
 const plot={x:504,y:1030};
 assert.equal(previewBuildPlacement({command:{type:'rotate',id:object.id},buildings:state,occupiedPlots:[plot],actors}).code,'FARM_OCCUPIED');
 assert.throws(()=>store.commit({type:'rotate',id:object.id},{occupiedPlots:[plot]}),{code:'FARM_OCCUPIED'});
 assert.equal(store.load().objects[0].orientation,undefined);
 const actorOnFoot={...actors,player:{x:504,y:1007,radius:0}};
 assert.equal(previewBuildPlacement({command:{type:'rotate',id:object.id},buildings:state,occupiedPlots:[],actors:actorOnFoot}).code,'ACTOR_OCCUPIED');
});
test('reject invalid orientations, malformed v1, non-rotatable objects and stale revision',async()=>{
 const {createBuildingStore}=await building,storage=memory(),store=createBuildingStore({storage});
 assert.throws(()=>store.commit({type:'place',kind:'lantern',tileId:'tile-10-20',orientation:'side'},{occupiedPlots:[]}),{code:'INVALID_COMMAND'});
 const state=store.commit({type:'place',kind:'lantern',tileId:'tile-10-20'},{occupiedPlots:[]});
 const before=storage.getItem('');assert.throws(()=>store.commit({type:'rotate',id:state.objects[0].id},{occupiedPlots:[]}),{code:'INVALID_COMMAND'});
 assert.throws(()=>store.commit({type:'move',id:state.objects[0].id,tileId:'tile-8-20'},{expectedRevision:0,occupiedPlots:[]}),{code:'REVISION_CONFLICT'});assert.equal(storage.getItem(''),before);
 const malformed={...state,schemaVersion:1,objects:[{id:'object-1',kind:'bench',tileId:'tile-10-20',orientation:'side'}]};storage.setItem('',JSON.stringify(malformed));
 assert.throws(()=>store.load(),{code:'CORRUPT_SAVE'});
});
test('rotation cannot extend furniture into protected ground',async()=>{
 const {createBuildingStore}=await building,storage=memory(),store=createBuildingStore({storage});
 const state=store.commit({type:'place',kind:'bench',tileId:'tile-22-16'},{occupiedPlots:[]}),before=storage.getItem('');
 assert.throws(()=>store.commit({type:'rotate',id:state.objects[0].id},{expectedRevision:state.revision,occupiedPlots:[]}),{code:'INVALID_GROUND'});
 assert.equal(storage.getItem(''),before);
});
