const test=require('node:test'),assert=require('node:assert/strict');
const modules=Promise.all([import('../game/interior-layout.mjs'),import('../game/building-store.mjs'),import('../game/interior-kitchen-stations.mjs')]);
const clone=o=>JSON.parse(JSON.stringify(o)),home='main-cottage';
const actor=[{id:'local-player',x:5,y:7}];
function memory(value){let raw=value===undefined?null:JSON.stringify(value),writes=0,quota=false;return {getItem:()=>raw,setItem:(k,v)=>{if(quota)throw Error('quota');raw=v;writes++},raw:()=>raw,writes:()=>writes,fail:()=>{quota=true}};}
const outer=room=>({schemaVersion:7,revision:4,nextId:1,materials:{wood:80,stone:60},objects:[],resourceReadyDays:{},resourceLastDay:0,trees:[],originalTrees:{version:1,removed:[]},removedOriginalTiles:[],cottage:{x:525,y:505},interiors:{[home]:room}});
const capabilities={supportsCottageLayout:true,supportsInteriorLayout:true,supportsInteriorDecorations:true,supportsKitchenStations:true};

test('station crafting upgrades only on success and preserves furniture, decorations and both material ledgers',async()=>{
 const [layout,building,stations]=await modules;let room=layout.createInteriorLayout({homeId:home});room={...room,schemaVersion:2,decorationInventory:{wooden_cup:1,flower_vase:2,fruit_bowl:0},surfaceItems:[]};room.inventory.chair=2;
 const storage=memory(outer(room)),store=building.createBuildingStore({storage,...capabilities}),before=storage.raw();assert.equal(store.load().interiors[home].schemaVersion,2);assert.equal(storage.raw(),before);
 const s=store.commit({type:'craftInterior',homeId:home,kind:'kitchen_sink',quantity:1},{expectedRevision:4,expectedInteriorRevision:0,interiorActors:actor});
 assert.equal(storage.writes(),1);assert.equal(s.revision,5);assert.equal(s.interiors[home].revision,1);assert.equal(s.interiors[home].schemaVersion,3);assert.deepEqual(s.materials,{wood:76,stone:57});
 assert.deepEqual(s.interiors[home].decorationInventory,room.decorationInventory);assert.equal(s.interiors[home].inventory.chair,2);for(const kind of Object.keys(stations.KITCHEN_STATIONS))assert.equal(s.interiors[home].inventory[kind],kind==='kitchen_sink'?1:0);
 assert.deepEqual(store.load(),s);assert.deepEqual(room.decorationInventory,{wooden_cup:1,flower_vase:2,fruit_bowl:0});
 const placed=store.commit({type:'interiorAction',homeId:home,command:{type:'place',kind:'kitchen_sink',x:1,y:1,rotation:0}},{expectedRevision:5,expectedInteriorRevision:1,interiorActors:actor});
 const kept=storage.raw();assert.throws(()=>store.commit({type:'interiorAction',homeId:home,command:{type:'reclaim',id:'interior-1'}},{expectedRevision:6,expectedInteriorRevision:2,interiorActors:actor}),e=>e.code==='INVALID_KITCHEN_OCCUPANCY');assert.equal(storage.raw(),kept);
 const reclaimed=store.commit({type:'interiorAction',homeId:home,command:{type:'reclaim',id:'interior-1'}},{expectedRevision:6,expectedInteriorRevision:2,interiorActors:actor,kitchenOccupiedFurnitureIds:[]});assert.deepEqual(reclaimed.materials,s.materials);assert.equal(reclaimed.interiors[home].inventory.kitchen_sink,1);assert.equal(reclaimed.interiors[home].furniture.length,0);assert.equal(placed.interiors[home].inventory.kitchen_sink,0);
});

test('room3 strict validation and old-client capability guards never rewrite or reset newer saves',async()=>{
 const [layout,building,stations]=await modules,room=stations.upgradeInteriorKitchenStations(layout.createInteriorLayout({homeId:home}));assert.equal(layout.validateInteriorLayout(room).ok,true);
 const bad=clone(room);delete bad.inventory.kitchen_prep;assert.equal(layout.validateInteriorLayout(bad).ok,false);const disguised=clone(room);disguised.schemaVersion=2;assert.equal(layout.validateInteriorLayout(disguised).ok,false);
 const storage=memory(outer(room)),raw=storage.raw(),store=building.createBuildingStore({storage,...capabilities,supportsKitchenStations:false});assert.throws(()=>store.load(),e=>e.code==='KITCHEN_STATIONS_NOT_READY');assert.throws(()=>store.commit({type:'craftInterior',homeId:home,kind:'chair',quantity:1},{expectedRevision:4}),e=>e.code==='KITCHEN_STATIONS_NOT_READY');assert.equal(storage.raw(),raw);assert.equal(storage.writes(),0);
});

test('station crafting refuses missing capabilities, stale room, invalid actors and quota failures atomically',async()=>{
 const [layout,building]=await modules;
 for(const variant of ['flag','actors','revision','quota']){
  const storage=memory(outer(layout.createInteriorLayout({homeId:home}))),raw=storage.raw(),store=building.createBuildingStore({storage,...capabilities,...(variant==='flag'?{supportsKitchenStations:false}:{})});if(variant==='quota')storage.fail();
  assert.throws(()=>store.commit({type:'craftInterior',homeId:home,kind:'kitchen_stove',quantity:1},{expectedRevision:4,expectedInteriorRevision:variant==='revision'?2:0,interiorActors:variant==='actors'?[]:actor}),e=>e.code===({flag:'KITCHEN_STATIONS_NOT_READY',actors:'INVALID_ACTORS',revision:'REVISION_CONFLICT',quota:'STORAGE_WRITE'}[variant]));assert.equal(storage.raw(),raw);assert.equal(storage.writes(),0);
 }
});

test('ordinary legacy editing stays legacy; new station footprints still respect bounds, actors, overlap and doorway',async()=>{
 const [layout,,stations]=await modules,legacy=layout.createInteriorLayout({homeId:home,inventory:{chair:1}}),options={homeId:home,expectedRevision:0,actors:actor};assert.equal(layout.applyInteriorLayout(legacy,{type:'wall',finish:'sage'},options).next.schemaVersion,1);
 let room=stations.upgradeInteriorKitchenStations(legacy);room.inventory.kitchen_prep=2;
 assert.equal(layout.applyInteriorLayout(room,{type:'place',kind:'kitchen_prep',x:9,y:1,rotation:0},options).code,'OUT_OF_BOUNDS');assert.equal(layout.applyInteriorLayout(room,{type:'place',kind:'kitchen_prep',x:5,y:6,rotation:90},options).code,'DOORWAY_BLOCKED');
 const placed=layout.applyInteriorLayout(room,{type:'place',kind:'kitchen_prep',x:1,y:1,rotation:90},options);assert.equal(placed.ok,true);assert.equal(placed.next.furniture[0].rotation,90);
 assert.equal(layout.applyInteriorLayout(placed.next,{type:'place',kind:'kitchen_prep',x:1,y:2,rotation:0},{...options,expectedRevision:1}).code,'OVERLAP');assert.equal(room.inventory.kitchen_prep,2);
});

test('all existing workstation edits require valid fresh kitchen occupancy and reject occupied IDs without mutation',async()=>{
 const [layout,,stations]=await modules,room=stations.upgradeInteriorKitchenStations(layout.createInteriorLayout({homeId:home}));room.nextId=2;room.furniture=[{id:'interior-1',kind:'kitchen_prep',x:2,y:2,rotation:0}];const raw=JSON.stringify(room);
 for(const command of [{type:'move',id:'interior-1',x:4,y:2},{type:'rotate',id:'interior-1',rotation:90},{type:'reclaim',id:'interior-1'}]){
  const options={homeId:home,expectedRevision:0,actors:actor};assert.equal(layout.applyInteriorLayout(room,command,options).code,'INVALID_KITCHEN_OCCUPANCY');assert.equal(layout.applyInteriorLayout(room,command,{...options,kitchenOccupiedFurnitureIds:['interior-1']}).code,'KITCHEN_OCCUPIED');assert.equal(layout.applyInteriorLayout(room,command,{...options,kitchenOccupiedFurnitureIds:['unknown']}).code,'INVALID_KITCHEN_OCCUPANCY');assert.equal(layout.applyInteriorLayout(room,command,{...options,kitchenOccupiedFurnitureIds:[]}).ok,true);
 }assert.equal(JSON.stringify(room),raw);
});

test('food reserves table edits and new decoration placement while existing props can still be taken back',async()=>{
 const [layout,,stations]=await modules,room=stations.upgradeInteriorKitchenStations(layout.createInteriorLayout({homeId:home}));room.nextId=2;room.furniture=[{id:'interior-1',kind:'table',x:2,y:2,rotation:0}];room.decorationInventory.wooden_cup=1;room.surfaceItems=[{furnitureId:'interior-1',slot:0,kind:'flower_vase'}];const options={homeId:home,expectedRevision:0,actors:[{id:'chef',x:2,y:4}],kitchenOccupiedFurnitureIds:['interior-1']};
 for(const command of [{type:'move',id:'interior-1',x:5,y:2},{type:'rotate',id:'interior-1',rotation:90},{type:'reclaim',id:'interior-1'},{type:'surfacePlace',furnitureId:'interior-1',slot:1,kind:'wooden_cup'}])assert.equal(layout.applyInteriorLayout(room,command,options).code,'KITCHEN_OCCUPIED');
 const take=layout.applyInteriorLayout(room,{type:'surfaceTake',furnitureId:'interior-1',slot:0},options);assert.equal(take.ok,true);assert.equal(take.next.decorationInventory.flower_vase,1);
 const storage=memory(outer(room)),raw=storage.raw(),store=(await modules)[1].createBuildingStore({storage,...capabilities});assert.throws(()=>store.commit({type:'interiorAction',homeId:home,command:{type:'reclaim',id:'interior-1'}},{expectedRevision:4,expectedInteriorRevision:0,interiorActors:options.actors,kitchenOccupiedFurnitureIds:['interior-1']}),e=>e.code==='KITCHEN_OCCUPIED');assert.equal(storage.raw(),raw);assert.equal(storage.writes(),0);
});
