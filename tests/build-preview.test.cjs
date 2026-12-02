const {test}=require('node:test');
const assert=require('node:assert/strict');
let preview,geometry;
test.before(async()=>{({previewBuildPlacement:preview}=await import('../game/build-preview.mjs'));geometry=await import('../game/farm-geometry.mjs');});
const actors=()=>({player:{x:0,y:0,radius:20},partner:{x:0,y:0,radius:20},cat:{x:0,y:0,radius:18}});
const state=()=>({revision:0,nextId:2,materials:{wood:12,stone:8},objects:[{id:'object-1',kind:'bench',tileId:'tile-7-20'}]});
const run=(command,changes={})=>preview({command,buildings:state(),occupiedPlots:[],actors:actors(),...changes});
const place=(tileId='tile-10-20',kind='lantern')=>({type:'place',kind,tileId});
test('placement validates ground, objects and all tilled or planted plots',()=>{
  assert.equal(run(place()).ok,true);
  assert.equal(run(place('tile-13-12')).code,'INVALID_GROUND');
  assert.equal(run(place('tile-7-20')).code,'OCCUPIED');
  const p=geometry.tileFromId('tile-10-20');
  assert.equal(run(place(),{occupiedPlots:[{x:p.x,y:p.y}]}).code,'FARM_OCCUPIED');
});
test('each actor blocks the candidate footprint including edge contact',()=>{
  const p=geometry.tileFromId('tile-10-20');
  for(const name of ['player','partner','cat']){
    const positions=actors();positions[name]={x:p.x+11+20,y:p.y,radius:20};
    assert.equal(run(place(),{actors:positions}).code,'ACTOR_OCCUPIED',name);
  }
});
test('moving ignores its own tile and does not charge materials',()=>{
  const buildings=state();buildings.materials={wood:0,stone:0};
  assert.equal(run(place(),{buildings}).code,'INSUFFICIENT_MATERIALS');
  assert.equal(run({type:'move',id:'object-1',tileId:'tile-7-20'},{buildings}).ok,true);
  assert.equal(run({type:'move',id:'object-1',tileId:'tile-10-20'},{buildings}).ok,true);
  assert.equal(run({type:'move',id:'object-2',tileId:'tile-10-20'},{buildings}).code,'NOT_FOUND');
});
test('preview respects furniture footprints while allowing a narrow adjacent object',()=>{
  assert.equal(run(place('tile-8-20','bench')).code,'OCCUPIED');
  assert.equal(run(place('tile-8-20','lantern')).ok,true);
  assert.equal(run({type:'move',id:'object-1',tileId:'tile-8-20'}).ok,true);
});
test('missing and malformed snapshots fail closed and input is not modified',()=>{
  const buildings=state(),positions=actors(),plots=[];
  const before=JSON.stringify({buildings,positions,plots});
  assert.equal(preview({command:place(),buildings,occupiedPlots:plots,actors:positions}).ok,true);
  assert.equal(JSON.stringify({buildings,positions,plots}),before);
  assert.equal(run(place(),{occupiedPlots:undefined}).code,'INVALID_OCCUPANCY');
  assert.equal(run(place(),{actors:{player:positions.player}}).code,'INVALID_OCCUPANCY');
  assert.equal(run(place(),{occupiedPlots:[{x:NaN,y:1}]}).code,'INVALID_OCCUPANCY');
  assert.equal(run(place(),{buildings:{...buildings,objects:[{id:'bad',kind:'bench',tileId:'tile-7-20'}]}}).code,'INVALID_OCCUPANCY');
});
