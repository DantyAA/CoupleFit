const {test}=require('node:test');const assert=require('node:assert/strict');
const modules=Promise.all([import('../game/cooperative-kitchen.mjs'),import('../game/interior-layout.mjs'),import('../game/interior-kitchen-stations.mjs'),import('../game/farm-calendar-store.mjs')]);
function fixture(layout,stations){const room=stations.upgradeInteriorKitchenStations(layout.createInteriorLayout({homeId:'main-cottage'}));room.furniture=[['kitchen_sink',1,1],['kitchen_prep',3,1],['kitchen_stove',6,1],['kitchen_plating',8,1],['kitchen_counter',1,4],['table',5,4]].map(([kind,x,y],i)=>({id:`interior-${i+1}`,kind,x,y,rotation:0}));room.nextId=7;assert.equal(layout.validateInteriorLayout(room).ok,true);return room;}
function context(room,furnitureId='interior-1',actorId='cook-a'){const item=room.furniture.find(f=>f.id===furnitureId),self={id:actorId,x:item.x,y:item.y+(item.kind==='table'?2:1)};return {room,actorId,actors:[self,{id:actorId==='cook-a'?'cook-b':'cook-a',x:0,y:7}]};}
function runner(api,room){let state={kitchen:undefined,inventory:{carrot:4},dishes:{carrot_soup:2}};return {get state(){return state;},run(command,ctx=context(room)){state=api.applyCooperativeKitchen(state.kitchen,state.inventory,state.dishes,command,{expectedRevision:state.kitchen?.revision??0,context:ctx});return state;}};}
const action=(action,rest={})=>({type:'kitchenAction',action,...rest});

test('two members complete washing chopping cooking plating serving and storing exactly one real soup',async()=>{
 const [api,layout,stations]=await modules,room=fixture(layout,stations),r=runner(api,room);
 r.run(action('takeIngredients',{recipe:'carrot_soup'}));const itemId=r.state.kitchen.items[0].id;assert.equal(r.state.inventory.carrot,2);
 for(const stationId of ['interior-1','interior-2','interior-3','interior-4']){
  const station=room.furniture.find(f=>f.id===stationId),step=api.KITCHEN_PROCESS_STEPS[station.kind],ctx=context(room,stationId);
  r.run(action('put',{furnitureId:stationId}),ctx);r.run(action('start',{furnitureId:stationId}),ctx);
  assert.throws(()=>r.run(action('take',{furnitureId:stationId}),ctx),{code:'BUSY'});
  for(let ms=0;ms<step.durationMs;ms+=1000)r.run({type:'kitchenTick',milliseconds:1000},ctx);
  assert.equal(r.state.kitchen.items[0].stage,step.output);assert.equal(r.state.kitchen.items[0].id,itemId);assert.equal(r.state.kitchen.jobs.length,0);
  r.run(action('take',{furnitureId:stationId}),ctx);
 }
 r.run(action('serve',{furnitureId:'interior-6',slot:1}),context(room,'interior-6'));assert.deepEqual(api.getKitchenOccupiedFurnitureIds(r.state.kitchen),['interior-6']);
 r.run(action('takeServed',{furnitureId:'interior-6',slot:1}),context(room,'interior-6','cook-b'));
 assert.equal(r.state.kitchen.items[0].location.actorId,'cook-b');r.run(action('storeDish'),context(room,'interior-6','cook-b'));
 assert.equal(r.state.dishes.carrot_soup,3);assert.equal(r.state.inventory.carrot,2);assert.equal(r.state.kitchen.items.length,0);assert.deepEqual(api.getKitchenOccupiedFurnitureIds(r.state.kitchen),[]);assert.throws(()=>r.run(action('storeDish'),context(room,'interior-6','cook-b')),{code:'EMPTY_HAND'});
});

test('counter handoff, ownership, raw returns and invalid commands never duplicate food or mutate input',async()=>{
 const [api,layout,stations]=await modules,room=fixture(layout,stations),r=runner(api,room);r.run(action('takeIngredients',{recipe:'carrot_soup'}));const before=JSON.stringify(r.state);
 assert.throws(()=>r.run(action('takeIngredients',{recipe:'carrot_soup'})),{code:'HANDS_FULL'});assert.equal(JSON.stringify(r.state),before);
 assert.throws(()=>r.run({...action('returnIngredients'),actorId:'cook-b'}),{code:'INVALID_COMMAND'});
 r.run(action('put',{furnitureId:'interior-5'}),context(room,'interior-5'));
 r.run(action('take',{furnitureId:'interior-5'}),context(room,'interior-5','cook-b'));
 assert.throws(()=>r.run(action('returnIngredients')),{code:'EMPTY_HAND'});
 r.run(action('returnIngredients'),context(room,'interior-5','cook-b'));assert.equal(r.state.inventory.carrot,4);assert.equal(r.state.kitchen.items.length,0);
 r.run(action('takeIngredients',{recipe:'carrot_soup'}));assert.throws(()=>r.run(action('put',{furnitureId:'interior-3'}),context(room,'interior-3')),{code:'WRONG_STAGE'});
 assert.throws(()=>r.run(action('put',{furnitureId:'interior-1'}),context(room,'interior-4')),{code:'TOO_FAR'});
 r.run(action('put',{furnitureId:'interior-1'}));r.run(action('start',{furnitureId:'interior-1'}));const raw=JSON.stringify(r.state);
 for(const milliseconds of [0,-1,1001,1.5,Infinity])assert.throws(()=>r.run({type:'kitchenTick',milliseconds}),{code:'INVALID_TICK'});
 assert.equal(JSON.stringify(r.state),raw);r.run({type:'kitchenTick',milliseconds:1000});r.run({type:'kitchenTick',milliseconds:1000});r.run(action('take',{furnitureId:'interior-1'}));assert.throws(()=>r.run(action('returnIngredients')),{code:'WRONG_STAGE'});
});

test('kitchen validation and table decoration conflicts fail closed, including overflow and stale jobs',async()=>{
 const [api,layout,stations]=await modules,room=fixture(layout,stations),r=runner(api,room);r.run(action('takeIngredients',{recipe:'carrot_soup'}));
 const k=r.state.kitchen,raw=JSON.stringify(k);
 for(const bad of [{...k,extra:1},{...k,members:['cook-a','cook-a']},{...k,items:[...k.items,...k.items]},{...k,jobs:[{itemId:k.items[0].id,stationId:'interior-1',remainingMs:1000}]}])assert.throws(()=>api.validateCooperativeKitchen(bad),{code:'INVALID_KITCHEN'});
 assert.throws(()=>api.applyCooperativeKitchen(k,r.state.inventory,r.state.dishes,action('returnIngredients'),{expectedRevision:0,context:context(room)}),{code:'REVISION_CONFLICT'});assert.equal(JSON.stringify(k),raw);
 const plated=structuredClone(k);plated.items[0].stage='plated';room.surfaceItems=[{furnitureId:'interior-6',slot:1,kind:'wooden_cup'}];
 const apply=(command,dishes=r.state.dishes)=>api.applyCooperativeKitchen(plated,r.state.inventory,dishes,command,{expectedRevision:plated.revision,context:context(room,'interior-6')});
 assert.throws(()=>apply(action('serve',{furnitureId:'interior-6',slot:1})),{code:'OCCUPIED'});assert.throws(()=>apply(action('storeDish'),{carrot_soup:Number.MAX_SAFE_INTEGER}),{code:'INVENTORY_LIMIT'});
 const station=structuredClone(k);station.items[0].location={type:'station',furnitureId:'missing'};assert.throws(()=>api.applyCooperativeKitchen(station,r.state.inventory,r.state.dishes,{type:'kitchenTick',milliseconds:1000},{expectedRevision:station.revision,context:context(room)}),{code:'INVALID_KITCHEN_CONTEXT'});
});

test('farm cooking uses a single snapshot, explicit capabilities and revisions while preserving legacy cook',async()=>{
 const [api,layout,stations,farm]=await modules,room=fixture(layout,stations),data=new Map();let writes=0;const storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>{writes++;data.set(k,v);}},store=farm.createFarmCalendarStore({storage,supportsCooperativeKitchen:true});
 let s=store.load();assert.equal(Object.hasOwn(s,'kitchen'),false);s.inventory.carrot=4;storage.setItem(farm.FARM_CALENDAR_SAVE_KEY,JSON.stringify(s));writes=0;
 const opts=()=>({expectedRevision:s.revision,expectedKitchenRevision:s.kitchen?.revision??0,kitchenContext:context(room)});
 for(const extra of [{expectedRevision:undefined},{expectedKitchenRevision:undefined},{kitchenContext:{...context(room),actorId:'intruder'}}])assert.throws(()=>store.commit(action('takeIngredients',{recipe:'carrot_soup'}),{...opts(),...extra}));assert.equal(writes,0);
 s=store.commit(action('takeIngredients',{recipe:'carrot_soup'}),opts());assert.equal(writes,1);assert.equal(s.inventory.carrot,2);assert.equal(s.kitchen.items.length,1);assert.equal(data.size,1);
 const raw=storage.getItem(farm.FARM_CALENDAR_SAVE_KEY),old=farm.createFarmCalendarStore({storage});assert.throws(()=>old.load(),{code:'COOPERATIVE_KITCHEN_NOT_READY'});assert.throws(()=>old.commit({type:'pet'},{expectedRevision:s.revision}),{code:'COOPERATIVE_KITCHEN_NOT_READY'});assert.equal(storage.getItem(farm.FARM_CALENDAR_SAVE_KEY),raw);
 const preserved=structuredClone(s.kitchen);s=store.commit({type:'cook',recipe:'carrot_soup'},{expectedRevision:s.revision});assert.deepEqual(s.kitchen,preserved);assert.equal(s.dishes.carrot_soup,1);assert.equal(s.inventory.carrot,0);
 const before=storage.getItem(farm.FARM_CALENDAR_SAVE_KEY);assert.throws(()=>store.commit(action('returnIngredients'),{...opts(),expectedKitchenRevision:0}),{code:'REVISION_CONFLICT'});assert.equal(storage.getItem(farm.FARM_CALENDAR_SAVE_KEY),before);
 s=store.commit(action('returnIngredients'),opts());assert.equal(s.inventory.carrot,2);assert.equal(s.kitchen.items.length,0);assert.deepEqual(store.load(),s);
});
