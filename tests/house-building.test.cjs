const test=require('node:test'),assert=require('node:assert/strict');
const modules=Promise.all([import('../game/building-store.mjs'),import('../game/interior-layout.mjs'),import('../game/interior-kitchen-stations.mjs'),import('../game/house-design.mjs'),import('../game/cottage-layout.mjs'),import('../game/cottage-building-transition.mjs')]);
const home='main-cottage',clone=o=>JSON.parse(JSON.stringify(o));
const flags={supportsCottageLayout:true,supportsInteriorLayout:true,supportsInteriorDecorations:true,supportsKitchenStations:true,supportsHouseDesign:true};
function memory(state){let raw=JSON.stringify(state),writes=0,quota=false;return {getItem:()=>raw,setItem:(k,v)=>{if(quota)throw Error('quota');raw=v;writes++},raw:()=>raw,writes:()=>writes,fail:()=>{quota=true}};}
async function fixture(){const [building,layout,stations,design]=await modules;const room=stations.upgradeInteriorKitchenStations(layout.createInteriorLayout({homeId:home,inventory:{chair:2}}));room.revision=9;room.nextId=3;room.furniture=[{id:'interior-1',kind:'table',x:1,y:1,rotation:0},{id:'interior-2',kind:'kitchen_prep',x:8,y:1,rotation:0}];room.decorationInventory.wooden_cup=1;room.surfaceItems=[{furnitureId:'interior-1',slot:0,kind:'flower_vase'}];const state={schemaVersion:7,revision:4,nextId:1,materials:{wood:100,stone:100},objects:[],resourceReadyDays:{},resourceLastDay:0,trees:[],originalTrees:{version:1,removed:[]},removedOriginalTiles:[],cottage:{x:2808,y:1500},interiors:{[home]:room}};const storage=memory(state),store=building.createBuildingStore({storage,...flags});return {building,layout,stations,design,room,state,storage,store};}
function occupancy(buildings,plots=[]){return {plots,buildings,paths:{tiles:[],removedOriginalTiles:[]},actors:[{x:3250,y:2100,radius:20},{x:3350,y:2100,radius:20},{x:3400,y:2150,radius:18}],resources:[]};}
function options(a,state=a.store.load()){return {expectedRevision:state.revision,expectedInteriorRevision:state.interiors?.[home]?.revision??0,interiorActors:[],kitchenOccupiedFurnitureIds:['interior-2'],cottageOccupancy:occupancy(a.building.prepareBuildingSnapshotForCottage(state))};}

test('house expansion is one paid write and keeps all furniture, station attachments, inventory and room revisions',async()=>{
 const a=await fixture(),nextDesign={...a.design.HOUSE_TEMPLATES.family,roof:'slate',wall:'blush'},before=clone(a.room),s=a.store.commit({type:'buildHouse',design:nextDesign},options(a));
 assert.equal(a.storage.writes(),1);assert.equal(s.schemaVersion,8);assert.equal(s.revision,5);assert.deepEqual(s.materials,{wood:85,stone:92});assert.deepEqual(s.houseDesign,nextDesign);const room=s.interiors[home];assert.equal(room.revision,10);assert.equal(room.width,12);assert.equal(room.height,10);assert.deepEqual(room.doorway,{x:6,y:9});
 for(const key of ['furniture','inventory','surfaceItems','decorationInventory','nextId','wallFinish','floorFinish','schemaVersion'])assert.deepEqual(room[key],before[key]);assert.deepEqual(a.room,before);assert.deepEqual(a.store.load(),s);
});

test('schema8 survives later furniture/kitchen crafting and cottage relocation without extra house payment',async()=>{
 const a=await fixture(),design={...a.design.HOUSE_TEMPLATES.family},s=a.store.commit({type:'buildHouse',design},options(a));
 const crafted=a.store.commit({type:'craftInterior',homeId:home,kind:'kitchen_sink',quantity:1},{expectedRevision:s.revision,expectedInteriorRevision:s.interiors[home].revision,interiorActors:[{id:'builder',x:6,y:9}]});
 assert.equal(crafted.schemaVersion,8);assert.deepEqual(crafted.houseDesign,design);assert.deepEqual(crafted.materials,{wood:86,stone:92});
 const moved=a.store.commit({type:'moveCottage',anchor:{x:2808,y:1750}},{expectedRevision:crafted.revision,cottageOccupancy:occupancy(a.building.prepareBuildingSnapshotForCottage(crafted))});
 assert.equal(moved.schemaVersion,8);assert.deepEqual(moved.houseDesign,design);assert.deepEqual(moved.interiors,crafted.interiors);assert.deepEqual(moved.materials,crafted.materials);assert.equal(moved.revision,crafted.revision+1);
});

test('house version capability and exact design-room agreement fail closed without rewriting saves',async()=>{
 const a=await fixture(),s=a.store.commit({type:'buildHouse',design:a.design.HOUSE_TEMPLATES.family},options(a)),raw=a.storage.raw(),old=a.building.createBuildingStore({storage:a.storage,...flags,supportsHouseDesign:false});
 assert.throws(()=>old.load(),e=>e.code==='HOUSE_DESIGN_NOT_READY');assert.equal(a.storage.raw(),raw);
 for(const malformed of [(()=>{const n=clone(s);n.houseDesign.extra=1;return n})(),(()=>{const n=clone(s);n.interiors[home].width=13;return n})()]){const storage=memory(malformed);assert.throws(()=>a.building.createBuildingStore({storage,...flags}).load(),e=>e.code==='CORRUPT_SAVE');assert.equal(storage.writes(),0)}
});

test('invalid shrinking, occupied expansion, stale snapshots, indoors construction and quota failures preserve the exact original',async()=>{
 for(const failure of ['shrink','plot','room-revision','outer-revision','snapshot','actors','kitchen','funds','quota']){
  const a=await fixture(),command={type:'buildHouse',design:failure==='shrink'?a.design.HOUSE_TEMPLATES.snug:a.design.HOUSE_TEMPLATES.family};
  if(failure==='funds'){a.state.materials={wood:0,stone:0};a.storage=memory(a.state);a.store=a.building.createBuildingStore({storage:a.storage,...flags});}
  const opts=options(a),raw=a.storage.raw();if(failure==='plot')opts.cottageOccupancy.plots=[{x:3000,y:1300}];if(failure==='room-revision')opts.expectedInteriorRevision--;if(failure==='outer-revision')opts.expectedRevision--;if(failure==='snapshot')opts.cottageOccupancy.buildings.materials.wood--;if(failure==='actors')opts.interiorActors=[{id:'inside',x:5,y:7}];if(failure==='kitchen')delete opts.kitchenOccupiedFurnitureIds;if(failure==='quota')a.storage.fail();
  assert.throws(()=>a.store.commit(command,opts));assert.equal(a.storage.raw(),raw,failure);assert.equal(a.storage.writes(),0,failure);
 }
});

test('legacy style-only renovation preserves historical land while changed footprints still require clear land',async()=>{
 const a=await fixture();a.state.cottage={x:525,y:505};a.storage=memory(a.state);a.store=a.building.createBuildingStore({storage:a.storage,...flags});
 const style={...a.design.DEFAULT_HOUSE_DESIGN,roof:'sage'},s=a.store.commit({type:'buildHouse',design:style},options(a));assert.deepEqual(s.materials,{wood:97,stone:98});assert.deepEqual(s.removedOriginalTiles,[]);
 const raw=a.storage.raw();assert.throws(()=>a.store.commit({type:'buildHouse',design:{...a.design.DEFAULT_HOUSE_DESIGN,width:12}},options(a)),e=>['OCCUPIED','ROAD_OCCUPIED'].includes(e.code));assert.equal(a.storage.raw(),raw);
});

test('house geometry scales linked render, land reservation, blocker and entry offsets together',async()=>{
 const [, , ,design,geometry,transition]=await modules,plan=design.HOUSE_TEMPLATES.family,layout=geometry.cottageLayoutAt(2808,1500,plan);
 assert.equal(layout.sprite.width,660);assert.equal(layout.sprite.height,458.75);assert.equal(layout.blocker.width,360);assert.equal(layout.blocker.height,47.5);assert.equal(layout.kitchen.y,1562.5);assert.equal(layout.approach.y,1643.75);assert.equal(layout.protectedArea.left,2478);assert.equal(layout.protectedArea.top,993.75);
 const a=await fixture(),s=a.store.commit({type:'buildHouse',design:plan},options(a));assert.deepEqual(transition.cottageLayoutFromBuilding(s),layout);assert.deepEqual(geometry.cottageLayoutAt(525,505),geometry.COTTAGE_LAYOUT);assert.throws(()=>geometry.cottageLayoutAt(525,505,{...plan,depth:999}));
});

test('a legal smaller home preserves owned inventory and never refunds construction materials',async()=>{
 const a=await fixture();a.state.interiors[home]=a.layout.createInteriorLayout({homeId:home,inventory:{chair:2}});a.storage=memory(a.state);a.store=a.building.createBuildingStore({storage:a.storage,...flags});const opts=options(a);opts.kitchenOccupiedFurnitureIds=[];
 const s=a.store.commit({type:'buildHouse',design:a.design.HOUSE_TEMPLATES.snug},opts);assert.deepEqual(s.materials,{wood:100,stone:100});assert.equal(s.interiors[home].schemaVersion,1);assert.equal(s.interiors[home].inventory.chair,2);assert.equal(s.interiors[home].width,8);assert.equal(s.interiors[home].height,6);assert.equal(s.interiors[home].revision,1);assert.equal(a.storage.writes(),1);
});
