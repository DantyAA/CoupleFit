const {test}=require('node:test');
const assert=require('node:assert/strict');
const modules=Promise.all([
  import('../game/build-preview.mjs'),
  import('../game/player-paths.mjs'),
  import('../game/cottage-layout.mjs'),
]);
const actors=()=>({player:{x:100,y:1900,radius:20},partner:{x:200,y:1900,radius:20},cat:{x:300,y:1900,radius:18}});
const buildings=(extra={})=>({revision:0,nextId:1,materials:{wood:100,stone:100},objects:[],trees:[],...extra});
const preview=async(tileId,extra={},kind='lantern')=>{
  const [{previewBuildPlacement}]=await modules;
  return previewBuildPlacement({command:{type:'place',kind,tileId},buildings:buildings(extra),occupiedPlots:[],actors:actors()});
};
const memoryStorage=()=>{
  const entries=new Map();
  return {getItem:key=>entries.get(key)??null,setItem:(key,value)=>entries.set(key,value)};
};

test('furniture preview reserves the relocated cottage, including protruding furniture feet',async()=>{
  assert.equal((await preview('tile-58-23')).ok,true,'remote grass is otherwise usable');
  for(const schemaVersion of [6,7]){
    const moved={schemaVersion,cottage:{x:2830,y:1222}};
    assert.equal((await preview('tile-58-23',moved)).code,'INVALID_GROUND');
    assert.equal((await preview('tile-65-23',moved)).ok,true,'narrow lantern stays clear');
    assert.equal((await preview('tile-65-23',moved,'bench')).code,'INVALID_GROUND','bench feet protrude into cottage clearance');
  }
});

test('old snapshots and schema-less preview fixtures retain the original cottage rules',async()=>{
  for(const extra of [{},{schemaVersion:5},{schemaVersion:5,cottage:{x:2830,y:1222}}]){
    assert.equal((await preview('tile-58-23',extra)).ok,true);
    assert.equal((await preview('tile-13-8',extra)).code,'INVALID_GROUND');
  }
  for(const schemaVersion of [6,7]){
    for(const cottage of [undefined,{x:2830},{x:2830,y:'1222'},{x:0,y:0}]){
      assert.equal((await preview('tile-58-23',{schemaVersion,...(cottage===undefined?{}:{cottage})})).code,'INVALID_OCCUPANCY','missing or invalid relocated anchor cannot silently use default');
    }
  }
  assert.equal((await preview('tile-58-23',{schemaVersion:8,cottage:{x:2830,y:1222}})).code,'INVALID_OCCUPANCY','unsupported future layouts fail closed');
});

test('road commits forward cottage layout and leave storage unchanged on rejection',async()=>{
  const [,{createPlayerPathStore,PLAYER_PATHS_SAVE_KEY},{cottageLayoutAt}]=await modules;
  const storage=memoryStorage(),store=createPlayerPathStore({storage});
  const occupancy={plots:[],furniture:[],obstacles:[]};
  const command={type:'place',tileId:'tile-58-23',style:'stone'};
  assert.throws(()=>store.commit(command,{...occupancy,cottageLayout:cottageLayoutAt(2830,1222)}),error=>error.code==='INVALID_GROUND');
  assert.equal(storage.getItem(PLAYER_PATHS_SAVE_KEY),null);
  assert.equal(store.commit(command,occupancy).tiles[0].tileId,command.tileId,'omitted layout retains original cottage and permits distant grass');
  const before=storage.getItem(PLAYER_PATHS_SAVE_KEY);
  assert.throws(()=>store.commit({...command,tileId:'tile-13-8'},occupancy),error=>error.code==='INVALID_GROUND');
  assert.equal(storage.getItem(PLAYER_PATHS_SAVE_KEY),before);
});

test('cottage entrance stays clear for people while allowing walkable paving',async()=>{
 const {canTill,tileFromId}=await import('../game/farm-geometry.mjs');
 const [,{createPlayerPathStore},{cottageLayoutAt}]=await modules;
 const cottageLayout=cottageLayoutAt(2808,1222),tile=tileFromId('tile-58-26');
 assert.equal(canTill(tile,undefined,[],cottageLayout),false,'kitchen corridor cannot become soil');
 for(const schemaVersion of [6,7])assert.equal((await preview(tile.id,{schemaVersion,cottage:{x:2808,y:1222}})).code,'INVALID_GROUND');
 const store=createPlayerPathStore({storage:memoryStorage()});
 const result=store.commit({type:'place',tileId:tile.id,style:'stone'},
  {plots:[],furniture:[],obstacles:[],removedOriginalTiles:[],cottageLayout});
 assert.equal(result.tiles[0].tileId,tile.id,'paving does not obstruct the entrance');
});
