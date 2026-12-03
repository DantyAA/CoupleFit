const test=require('node:test'),assert=require('node:assert/strict');
const mods=Promise.all([import('../game/building-store.mjs'),import('../game/interior-layout.mjs'),import('../game/interior-decorations.mjs'),import('../game/garden-rules.mjs'),import('../game/house-design.mjs')]);
const homeId='main-cottage',actors=[{id:'visitor',x:0,y:1}],calendar=day=>({year:1,season:'spring',day});
const flags={supportsCottageLayout:true,supportsInteriorLayout:true,supportsInteriorDecorations:true,supportsHouseDesign:true,supportsGarden:true};
async function fixture({bouquet=1,stone=8,legacy=false}={}){
 const [b,l,d,g,h]=await mods;let room=l.createInteriorLayout({homeId,inventory:{table:1}});
 const placed=l.applyInteriorLayout(room,{type:'place',kind:'table',x:1,y:1,rotation:0},{homeId,expectedRevision:0,actors});assert.equal(placed.ok,true);room=placed.next;
 if(!legacy){room=d.upgradeInteriorDecorations(room);room.decorationInventory.flower_vase=2;}
 const garden=g.createGarden(calendar(1));garden.inventory.bouquet=bouquet;
 const state={schemaVersion:9,revision:0,nextId:1,materials:{wood:12,stone},objects:[],resourceReadyDays:{},resourceLastDay:0,trees:[],originalTrees:{version:1,removed:[]},removedOriginalTiles:[],cottage:{x:2808,y:1000},interiors:{[homeId]:room},houseDesign:{...h.DEFAULT_HOUSE_DESIGN},garden};
 let raw=JSON.stringify(state),writes=0,quota=false,reads=0,race=false;
 const storage={getItem:()=>{if(race&&++reads===2){const other=JSON.parse(raw);other.revision++;raw=JSON.stringify(other)}return raw},setItem:(key,value)=>{assert.equal(key,b.BUILDING_SAVE_KEY);if(quota)throw Error('quota');raw=value;writes++}};
 const store=b.createBuildingStore({storage,...flags});
 return {b,l,g,state,storage,store,raw:()=>raw,writes:()=>writes,quota:()=>quota=true,race:()=>{reads=0;race=true}};
}
const options=s=>({expectedRevision:s.revision,expectedInteriorRevision:s.interiors[homeId].revision,expectedGardenRevision:s.garden.revision,interiorActors:actors});
const command={type:'craftInteriorDecoration',homeId,kind:'flower_vase',quantity:1};
test('flower arrangement debits bouquet and stone once, preserves old vases, and reclaims the same table object',async()=>{
 const a=await fixture(),before=a.store.load(),next=a.store.commit(command,options(before));
 assert.equal(a.writes(),1);assert.deepEqual(next.materials,{wood:12,stone:5});assert.equal(next.garden.inventory.bouquet,0);assert.equal(next.garden.revision,before.garden.revision+1);assert.equal(next.revision,before.revision+1);assert.equal(next.interiors[homeId].revision,before.interiors[homeId].revision+1);assert.equal(next.interiors[homeId].decorationInventory.flower_vase,3);assert.equal(next.schemaVersion,9);assert.deepEqual(a.store.load(),next);
 let state=a.store.commit({type:'interiorAction',homeId,command:{type:'surfacePlace',furnitureId:'interior-1',slot:0,kind:'flower_vase'}},options(next));
 const garden=structuredClone(state.garden);state=a.store.commit({type:'interiorAction',homeId,command:{type:'reclaim',id:'interior-1'}},options(state));assert.equal(state.interiors[homeId].decorationInventory.flower_vase,3);assert.deepEqual(state.garden,garden);assert.deepEqual(state.interiors[homeId].surfaceItems,[]);assert.equal(state.interiors[homeId].inventory.table,1);
});
test('missing inventory, stale revisions, unsupported clients and failed writes cannot partly consume flower resources',async()=>{
 for(const mode of ['bouquet','stone','outer','room','garden','missingGardenRevision','actors','flag','quota','gardenLimit','inventoryLimit']){
  const a=await fixture({bouquet:mode==='bouquet'?0:1,stone:mode==='stone'?2:8});
  if(mode==='gardenLimit'||mode==='inventoryLimit'){const altered=JSON.parse(a.raw());if(mode==='gardenLimit')altered.garden.revision=Number.MAX_SAFE_INTEGER;else altered.interiors[homeId].decorationInventory.flower_vase=999;a.storage.setItem(a.b.BUILDING_SAVE_KEY,JSON.stringify(altered))}
  const before=a.store.load(),opts=options(before),raw=a.raw(),writes=a.writes();
  if(mode==='outer')opts.expectedRevision++;if(mode==='room')opts.expectedInteriorRevision++;if(mode==='garden')opts.expectedGardenRevision++;if(mode==='missingGardenRevision')delete opts.expectedGardenRevision;if(mode==='actors')opts.interiorActors=[];if(mode==='quota')a.quota();
  const store=mode==='flag'?a.b.createBuildingStore({storage:a.storage,...flags,supportsGarden:false}):a.store;
  assert.throws(()=>store.commit(command,opts),undefined,mode);assert.equal(a.raw(),raw,mode);assert.equal(a.writes(),writes,mode);
 }
 const a=await fixture(),before=a.store.load();a.race();assert.throws(()=>a.store.commit(command,options(before)),{code:'REVISION_CONFLICT'});assert.equal(a.writes(),0);const concurrent=JSON.parse(a.raw());assert.deepEqual(concurrent.materials,before.materials);assert.deepEqual(concurrent.garden,before.garden);assert.deepEqual(concurrent.interiors,before.interiors);
});
test('seed acquisition, real daily flowers, bouquet and tabletop vase form one conserved playable loop',async()=>{
 const a=await fixture({bouquet:0,legacy:true});let state=a.store.load();
 const action=(cmd,day,position)=>state=a.store.commit({type:'gardenAction',command:cmd},{expectedRevision:state.revision,expectedGardenRevision:state.garden.revision,calendar:calendar(day),playerPosition:position,occupiedPlots:[],roadTiles:[]});
 for(const kind of ['gazania','heliophila'])action({type:'gatherSeeds',kind},1,a.g.GARDEN_SEED_SOURCE);
 const plots=[{kind:'gazania',tileId:'tile-58-31',x:2808,y:1512},{kind:'gazania',tileId:'tile-60-31',x:2904,y:1512},{kind:'heliophila',tileId:'tile-58-33',x:2808,y:1608}];
 for(const p of plots)action({type:'plant',kind:p.kind,tileId:p.tileId},1,p);
 for(let day=1;day<=4;day++)for(let i=0;i<plots.length;i++)if(day<= (i===2?4:3))action({type:'water',id:`flower-${i+1}`},day,plots[i]);
 for(let i=0;i<plots.length;i++)action({type:'harvest',id:`flower-${i+1}`},5,plots[i]);
 assert.equal(state.garden.inventory.gazania,2);assert.equal(state.garden.inventory.heliophila,1);action({type:'craftBouquet'},5,plots[0]);assert.equal(state.garden.inventory.bouquet,1);
 const count=a.writes(),roomRevision=state.interiors[homeId].revision;state=a.store.commit(command,options(state));assert.equal(a.writes(),count+1);assert.equal(state.interiors[homeId].schemaVersion,2);assert.equal(state.interiors[homeId].revision,roomRevision+1);assert.equal(state.interiors[homeId].decorationInventory.flower_vase,1);assert.equal(state.garden.inventory.bouquet,0);assert.equal(state.garden.inventory.gazania,0);assert.equal(state.garden.inventory.heliophila,0);assert.equal(state.materials.stone,5);assert.equal(state.garden.plants.length,3);
 state=a.store.commit({type:'interiorAction',homeId,command:{type:'surfacePlace',furnitureId:'interior-1',slot:0,kind:'flower_vase'}},options(state));assert.deepEqual(state.interiors[homeId].surfaceItems,[{furnitureId:'interior-1',slot:0,kind:'flower_vase'}]);assert.equal(state.interiors[homeId].decorationInventory.flower_vase,0);
});
test('pre-garden houses retain existing vases and surface use, but cannot craft free new arrangements',async()=>{
 const a=await fixture(),legacy=JSON.parse(a.raw());legacy.schemaVersion=8;delete legacy.garden;a.storage.setItem(a.b.BUILDING_SAVE_KEY,JSON.stringify(legacy));
 const store=a.b.createBuildingStore({storage:a.storage,...flags,supportsGarden:false}),before=store.load(),opts={expectedRevision:before.revision,expectedInteriorRevision:before.interiors[homeId].revision,interiorActors:actors},raw=a.raw(),writes=a.writes();
 assert.equal(before.interiors[homeId].decorationInventory.flower_vase,2);assert.throws(()=>store.commit(command,opts),{code:'GARDEN_NOT_READY'});assert.equal(a.raw(),raw);assert.equal(a.writes(),writes);
 const current=a.b.createBuildingStore({storage:a.storage,...flags});assert.throws(()=>current.commit(command,opts),{code:'INSUFFICIENT_FLOWERS'});assert.equal(a.raw(),raw);
 let state=store.commit({type:'interiorAction',homeId,command:{type:'surfacePlace',furnitureId:'interior-1',slot:1,kind:'flower_vase'}},opts);assert.equal(state.interiors[homeId].decorationInventory.flower_vase,1);assert.equal(state.garden,undefined);
 state=store.commit({type:'interiorAction',homeId,command:{type:'surfaceTake',furnitureId:'interior-1',slot:1}},{expectedRevision:state.revision,expectedInteriorRevision:state.interiors[homeId].revision,interiorActors:actors});assert.equal(state.interiors[homeId].decorationInventory.flower_vase,2);assert.equal(state.schemaVersion,8);assert.equal(state.garden,undefined);
});
