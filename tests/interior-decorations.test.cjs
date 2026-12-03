const {test}=require('node:test');
const assert=require('node:assert/strict');
const modules=Promise.all([import('../game/interior-layout.mjs'),import('../game/interior-decorations.mjs'),import('../game/building-store.mjs'),import('../game/garden-rules.mjs'),import('../game/house-design.mjs'),import('../game/cottage-layout.mjs')]);
const actors=[{id:'visitor',x:0,y:1}],homeId='main-cottage';
const options=room=>({homeId,expectedRevision:room.revision,actors});
const apply=(api,room,command,extra={})=>api.applyInteriorLayout(room,command,{...options(room),...extra});
const success=result=>{assert.equal(result.ok,true,JSON.stringify(result));return result.next;};
function fixture(api,decor){let room=api.createInteriorLayout({homeId,inventory:{table:1}});room=success(apply(api,room,{type:'place',kind:'table',x:1,y:1,rotation:0}));room=decor.upgradeInteriorDecorations(room);room.decorationInventory={wooden_cup:2,flower_vase:1,fruit_bowl:1};return room;}

test('surface placement, table movement/rotation and reclaim conserve decoration and furniture inventory',async()=>{
 const [api,decor]=await modules;let room=fixture(api,decor),original=JSON.stringify(room);
 assert.deepEqual(decor.getInteriorSurfaceSlots({...room.furniture[0],rotation:Infinity}),[]);
 room=success(apply(api,room,{type:'surfacePlace',furnitureId:'interior-1',slot:0,kind:'wooden_cup'}));
 room=success(apply(api,room,{type:'surfacePlace',furnitureId:'interior-1',slot:3,kind:'flower_vase'}));
 const attached=structuredClone(room.surfaceItems);
 room=success(apply(api,room,{type:'move',id:'interior-1',x:4,y:2}));room=success(apply(api,room,{type:'rotate',id:'interior-1',rotation:90}));
 assert.deepEqual(room.surfaceItems,attached);assert.deepEqual(decor.getInteriorSurfaceSlots(room.furniture[0])[0],{slot:0,x:5.5,y:2.5});
 room=success(apply(api,room,{type:'reclaim',id:'interior-1'}));assert.deepEqual(room.surfaceItems,[]);assert.equal(room.inventory.table,1);assert.deepEqual(room.decorationInventory,JSON.parse(original).decorationInventory);assert.equal(room.schemaVersion,2);
 assert.equal(fixture(api,decor).revision,1,'previews never mutate the caller');
});

test('surface commands reject distant, missing, duplicate and blocked actors and preserve the source',async()=>{
 const [api,decor]=await modules,room=fixture(api,decor),raw=JSON.stringify(room),command={type:'surfacePlace',furnitureId:'interior-1',slot:0,kind:'wooden_cup'};
 for(const invalid of [[],undefined,[{id:'visitor',x:1,y:1}],[actors[0],actors[0]]])assert.equal(apply(api,room,command,{actors:invalid}).code,'INVALID_ACTORS');
 assert.equal(apply(api,room,command,{actors:[{id:'visitor',x:5,y:7}]}).code,'TOO_FAR');
 assert.equal(apply(api,room,{...command,slot:4}).code,'INVALID_COMMAND');assert.equal(apply(api,room,{...command,extra:true}).code,'INVALID_COMMAND');
 let next=success(apply(api,room,command));assert.equal(apply(api,next,command).code,'OCCUPIED');
 next=success(apply(api,next,{type:'surfaceTake',furnitureId:'interior-1',slot:0}));assert.deepEqual(next.decorationInventory,room.decorationInventory);assert.equal(next.surfaceItems.length,0);
 assert.equal(apply(api,next,{type:'surfaceTake',furnitureId:'interior-1',slot:0}).code,'NOT_FOUND');assert.equal(JSON.stringify(room),raw);
});

test('room2 validation is exact and corrupt surfaces or overflow reclaim fail without item loss',async()=>{
 const [api,decor]=await modules,room=fixture(api,decor);
 for(const bad of [{...room,extra:1},{...room,decorationInventory:{wooden_cup:1}},{...room,decorationInventory:{...room.decorationInventory,wooden_cup:-1}},{...room,surfaceItems:[{furnitureId:'missing',slot:0,kind:'wooden_cup'}]},{...room,surfaceItems:[{furnitureId:'interior-1',slot:4,kind:'wooden_cup'}]}])assert.equal(api.validateInteriorLayout(bad).ok,false);
 const next=success(apply(api,room,{type:'surfacePlace',furnitureId:'interior-1',slot:0,kind:'wooden_cup'}));
 assert.equal(api.validateInteriorLayout({...next,surfaceItems:[...next.surfaceItems,...next.surfaceItems]}).ok,false);
 next.decorationInventory.wooden_cup=999;const raw=JSON.stringify(next);
 assert.equal(apply(api,next,{type:'reclaim',id:'interior-1'}).code,'INVENTORY_LIMIT');assert.equal(apply(api,next,{type:'surfaceTake',furnitureId:'interior-1',slot:0}).code,'INVENTORY_LIMIT');assert.equal(JSON.stringify(next),raw);
 const old=api.createInteriorLayout({homeId});assert.equal(success(apply(api,old,{type:'wall',finish:'sage'})).schemaVersion,1);assert.equal(old.decorationInventory,undefined);
});

test('decoration craft atomically upgrades legacy room, debits exact materials and requires capabilities and fresh actors/revisions',async()=>{
 const [api,decor,storeApi,gardenApi,houseApi,cottageApi]=await modules,values=new Map();let writes=0;
 const storage={getItem:key=>values.get(key)??null,setItem:(key,value)=>{writes++;values.set(key,value);}},flags={storage,supportsCottageLayout:true,supportsInteriorLayout:true,supportsInteriorDecorations:true,supportsHouseDesign:true,supportsGarden:true},store=storeApi.createBuildingStore(flags);
 // Existing harvested-cut-flower fixture; the end-to-end garden test covers acquisition.
 const garden=gardenApi.createGarden({year:1,season:'spring',day:1});garden.inventory.gazania=2;garden.inventory.heliophila=1;
 const bouquet=gardenApi.applyGardenCommand(garden,{type:'craftBouquet'},{calendar:{year:1,season:'spring',day:1},playerPosition:{x:0,y:0}});assert.equal(bouquet.ok,true);
 const base=storeApi.prepareBuildingSnapshotForCottage(store.load());values.set(storeApi.BUILDING_SAVE_KEY,JSON.stringify({...base,schemaVersion:9,cottage:{x:cottageApi.COTTAGE_LAYOUT.sprite.x,y:cottageApi.COTTAGE_LAYOUT.sprite.y},interiors:{[homeId]:api.createInteriorLayout({homeId})},houseDesign:{...houseApi.DEFAULT_HOUSE_DESIGN},garden:bouquet.next}));
 const opts=s=>({expectedRevision:s.revision,expectedInteriorRevision:s.interiors?.[homeId]?.revision??0,interiorActors:actors,expectedGardenRevision:s.garden?.revision});
 const command=kind=>({type:'craftInteriorDecoration',homeId,kind,quantity:1});let state=store.load();const initial=structuredClone(state);
 for(const overrides of [{interiorActors:[]},{interiorActors:[{id:'visitor',x:999,y:0}]},{expectedInteriorRevision:undefined},{expectedInteriorRevision:5},{expectedRevision:undefined}])assert.throws(()=>store.commit(command('wooden_cup'),{...opts(state),...overrides}));
 assert.equal(writes,0);state=store.commit(command('wooden_cup'),opts(state));assert.equal(writes,1);let room=state.interiors[homeId];assert.equal(room.schemaVersion,2);assert.equal(room.decorationInventory.wooden_cup,1);assert.deepEqual(room.surfaceItems,[]);assert.deepEqual(state.materials,{wood:initial.materials.wood-2,stone:initial.materials.stone});
 const old=storeApi.createBuildingStore({...flags,supportsInteriorDecorations:false}),raw=storage.getItem(storeApi.BUILDING_SAVE_KEY);assert.throws(()=>old.load(),{code:'INTERIOR_DECORATIONS_NOT_READY'});assert.throws(()=>old.commit({type:'craftInterior',homeId,kind:'chair',quantity:1},opts(state)));assert.equal(storage.getItem(storeApi.BUILDING_SAVE_KEY),raw);
 for(const kind of ['flower_vase','fruit_bowl'])state=store.commit(command(kind),opts(state));assert.deepEqual(state.materials,{wood:initial.materials.wood-5,stone:initial.materials.stone-3});assert.equal(writes,3);assert.equal(state.garden.inventory.bouquet,0);assert.equal(state.garden.revision,initial.garden.revision+1);
 assert.throws(()=>store.commit({...command('wooden_cup'),quantity:2},opts(state)));assert.equal(writes,3);
 const before=storage.getItem(storeApi.BUILDING_SAVE_KEY);assert.throws(()=>store.commit(command('wooden_cup'),{...opts(state),expectedRevision:state.revision-1}));assert.equal(storage.getItem(storeApi.BUILDING_SAVE_KEY),before);
 assert.deepEqual(store.load(),state);assert.deepEqual(decor.INTERIOR_DECORATION_RECIPES,storeApi.INTERIOR_DECORATION_RECIPES);
});

test('store surface lifecycle stays in one building snapshot through furniture edits and cottage relocation',async()=>{
 const [,,api]=await modules,values=new Map();let writes=0;
 const storage={getItem:k=>values.get(k)??null,setItem:(k,v)=>{writes++;values.set(k,v);}},store=api.createBuildingStore({storage,supportsCottageLayout:true,supportsInteriorLayout:true,supportsInteriorDecorations:true});
 const opts=s=>({expectedRevision:s.revision,expectedInteriorRevision:s.interiors?.[homeId]?.revision??0,interiorActors:actors,expectedGardenRevision:s.garden?.revision});
 let s=store.commit({type:'craftInterior',homeId,kind:'table',quantity:1},opts(store.load()));
 assert.equal(s.interiors[homeId].schemaVersion,1);
 s=store.commit({type:'interiorAction',homeId,command:{type:'place',kind:'table',x:1,y:1,rotation:0}},opts(s));
 s=store.commit({type:'craftInteriorDecoration',homeId,kind:'wooden_cup',quantity:1},opts(s));
 s=store.commit({type:'interiorAction',homeId,command:{type:'surfacePlace',furnitureId:'interior-1',slot:2,kind:'wooden_cup'}},opts(s));
 const raw=storage.getItem(api.BUILDING_SAVE_KEY),writeCount=writes,room=structuredClone(s.interiors[homeId]);
 assert.throws(()=>store.commit({type:'interiorAction',homeId,command:{type:'surfacePlace',furnitureId:'interior-1',slot:1,kind:'wooden_cup'}},opts(s)),{code:'ITEM_UNAVAILABLE'});assert.equal(storage.getItem(api.BUILDING_SAVE_KEY),raw);assert.equal(writes,writeCount);
 const cottageOccupancy={buildings:api.prepareBuildingSnapshotForCottage(s),plots:[],paths:{tiles:[],removedOriginalTiles:[]},actors:[{x:2800,y:1800,radius:20},{x:2900,y:1800,radius:20},{x:3000,y:1800,radius:18}],resources:[]};
 s=store.commit({type:'moveCottage',anchor:{x:2808,y:1222}},{expectedRevision:s.revision,cottageOccupancy});assert.deepEqual(s.interiors[homeId],room);
 s=store.commit({type:'interiorAction',homeId,command:{type:'floor',finish:'maple'}},opts(s));
 s=store.commit({type:'interiorAction',homeId,command:{type:'rotate',id:'interior-1',rotation:90}},opts(s));assert.deepEqual(s.interiors[homeId].surfaceItems,room.surfaceItems);
 s=store.commit({type:'interiorAction',homeId,command:{type:'reclaim',id:'interior-1'}},opts(s));assert.equal(s.interiors[homeId].decorationInventory.wooden_cup,1);assert.equal(s.interiors[homeId].inventory.table,1);assert.deepEqual(s.interiors[homeId].surfaceItems,[]);assert.equal(values.size,1,'no decoration storage side key');assert.equal(s.interiors[homeId].floorFinish,'maple');
});
