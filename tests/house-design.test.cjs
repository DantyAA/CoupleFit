const {test}=require('node:test');const assert=require('node:assert/strict');
const modules=Promise.all([import('../game/house-design.mjs'),import('../game/house-interior-resize.mjs'),import('../game/interior-layout.mjs'),import('../game/interior-kitchen-stations.mjs')]);
test('house plans validate exact dimensions and palettes, with immutable matching templates',async()=>{
 const [api]=await modules,d=api.DEFAULT_HOUSE_DESIGN;assert.deepEqual(d,{schemaVersion:1,width:10,depth:8,roof:'terracotta',wall:'cream'});
 for(const [name,width,depth] of [['legacy',10,8],['snug',8,6],['family',12,10]]){assert.equal(api.validateHouseDesign(api.HOUSE_TEMPLATES[name]),true);assert.equal(api.HOUSE_TEMPLATES[name].width,width);assert.equal(api.HOUSE_TEMPLATES[name].depth,depth);assert.equal(Object.isFrozen(api.HOUSE_TEMPLATES[name]),true);}
 for(const bad of [null,[],{},Object.create(d),{...d,extra:true},{...d,width:5},{...d,width:17},{...d,width:6.5},{...d,depth:5},{...d,depth:13},{...d,depth:NaN},{...d,roof:'unknown'},{...d,wall:'unknown'},{...d,schemaVersion:2}])assert.equal(api.validateHouseDesign(bad),false);
 assert.equal(api.validateHouseDesign({...d,width:6,depth:6}),true);assert.equal(api.validateHouseDesign({...d,width:16,depth:12}),true);
});
test('construction charges only positive expansion plus actual style changes and never refunds shrink',async()=>{
 const [api]=await modules,d=api.DEFAULT_HOUSE_DESIGN,before=JSON.stringify(d);
 assert.deepEqual(api.houseConstructionCost(d,d),{wood:0,stone:0});assert.deepEqual(api.houseConstructionCost(d,api.HOUSE_TEMPLATES.family),{wood:10,stone:5});assert.deepEqual(api.houseConstructionCost(d,api.HOUSE_TEMPLATES.snug),{wood:0,stone:0});
 assert.deepEqual(api.houseConstructionCost(d,{...d,roof:'slate',wall:'blush'}),{wood:5,stone:3});assert.deepEqual(api.houseConstructionCost(null,d),{wood:20,stone:10});
 assert.deepEqual(api.houseConstructionCost(d,{...api.HOUSE_TEMPLATES.snug,roof:'sage'}),{wood:3,stone:2});assert.throws(()=>api.houseConstructionCost(undefined,d),TypeError);assert.throws(()=>api.houseConstructionCost(d,{...d,width:Infinity}),TypeError);assert.equal(JSON.stringify(d),before);
});
test('expansion preserves room versions, objects, surfaces, stock and finishes without moving actors',async()=>{
 const [house,resize,layout,stations]=await modules;
 for(const version of [1,2,3]){
  let room=layout.createInteriorLayout({homeId:'main-cottage',inventory:{table:1,chair:2}});
  room.furniture=[{id:'interior-1',kind:'table',x:1,y:1,rotation:90}];room.inventory.table=0;room.nextId=2;room.wallFinish='blush';room.floorFinish='maple';room.revision=7;
  if(version>=2){room.schemaVersion=2;room.decorationInventory={wooden_cup:2,flower_vase:1,fruit_bowl:0};room.surfaceItems=[{furnitureId:'interior-1',slot:2,kind:'wooden_cup'}];}
  if(version===3){room=stations.upgradeInteriorKitchenStations(room);room.furniture.push({id:'interior-2',kind:'kitchen_stove',x:5,y:2,rotation:0});room.nextId=3;}
  const actors=[{id:'builder',x:0,y:7}],original=JSON.stringify(room),actorJSON=JSON.stringify(actors),result=resize.resizeInteriorForHouse(room,house.HOUSE_TEMPLATES.family,{actors});assert.equal(result.ok,true,JSON.stringify(result));
  assert.deepEqual(result.next,{...room,width:12,height:10,doorway:{x:6,y:9}});assert.equal(result.next.schemaVersion,version);assert.equal(result.next.revision,7);assert.equal(JSON.stringify(room),original);assert.equal(JSON.stringify(actors),actorJSON);
 }
});
test('shrinking rejects out-of-bounds objects and actors, new blocked doors and disconnected floor without repairs',async()=>{
 const [house,resize,layout]=await modules,small={...house.DEFAULT_HOUSE_DESIGN,width:6,depth:6};
 const empty=()=>layout.createInteriorLayout({homeId:'main-cottage'}),place=(room,x,y)=>{room.furniture.push({id:`interior-${room.nextId++}`,kind:'chair',x,y,rotation:0});return room;};
 const beyond=place(empty(),8,1),raw=JSON.stringify(beyond);assert.equal(resize.resizeInteriorForHouse(beyond,small,{actors:[]}).code,'OUT_OF_BOUNDS');assert.equal(JSON.stringify(beyond),raw);
 const blocked=place(empty(),3,5);assert.equal(resize.resizeInteriorForHouse(blocked,small,{actors:[]}).code,'DOORWAY_BLOCKED');
 const partition=empty();for(let x=0;x<6;x++)place(partition,x,3);assert.equal(layout.validateInteriorLayout(partition).ok,true);assert.equal(resize.resizeInteriorForHouse(partition,small,{actors:[]}).code,'ROOM_PARTITIONED');
 assert.equal(resize.resizeInteriorForHouse(empty(),small,{actors:[{id:'builder',x:7,y:7}]}).code,'INVALID_ACTORS');assert.equal(resize.resizeInteriorForHouse(empty(),small,{}).code,'INVALID_ACTORS');assert.equal(resize.resizeInteriorForHouse(empty(),small,{actors:[]}).ok,true);
 assert.equal(resize.resizeInteriorForHouse({...empty(),inventory:{}},small,{actors:[]}).code,'INVALID_STATE');assert.equal(resize.resizeInteriorForHouse(empty(),{...small,roof:'bad'},{actors:[]}).code,'INVALID_HOUSE_DESIGN');
});
