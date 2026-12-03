const {test}=require('node:test');
const assert=require('node:assert/strict');
const modulePromise=import('../game/cottage-placement.mjs');
const anchor={x:2808,y:1222};
function occupancy(){
 return {plots:[],buildings:{objects:[],trees:[],originalTrees:{version:1,removed:[]},removedOriginalTiles:[]},
  paths:{tiles:[],removedOriginalTiles:[]},actors:[{x:2800,y:1800,radius:20},
   {x:2900,y:1800,radius:20},{x:3000,y:1800,radius:20}],resources:[]};
}
test('cottage preview accepts accessible ground without changing any supplied state',async()=>{
 const {previewCottagePlacement}=await modulePromise,world=occupancy(),before=JSON.stringify(world);
 assert.equal(previewCottagePlacement(anchor,world).ok,true);
 assert.equal(JSON.stringify(world),before);
});
test('clear doorway does not permit an obstructed kitchen interaction point',async()=>{
 const {previewCottagePlacement}=await modulePromise,world=occupancy();
 world.buildings.objects.push({id:'object-1',kind:'bench',tileId:'tile-58-26'});
 assert.equal(previewCottagePlacement(anchor,world).code,'KITCHEN_UNREACHABLE');
});
test('both people must be able to reach the cottage, regardless of actor order',async()=>{
 const {previewCottagePlacement}=await modulePromise;
 for(const blockedIndex of [0,1]){
  const world=occupancy();
  world.buildings.objects.push({id:'object-1',kind:'bench',tileId:'tile-50-35'});
  world.actors[blockedIndex]={x:2424,y:1704,radius:20};
  assert.equal(previewCottagePlacement(anchor,world).code,'ENTRANCE_UNREACHABLE');
 }
});
test('kitchen accessibility uses each persons collision radius',async()=>{
 const {previewCottagePlacement}=await modulePromise,world=occupancy();
 // This bench is clear of the kitchen for radius 8, but its expanded footprint
 // covers that same point for radius 32. Neither actor starts inside a blocker.
 world.buildings.objects.push({id:'object-1',kind:'bench',tileId:'tile-59-26'});
 world.actors[0].radius=8;world.actors[1].radius=8;
 assert.equal(previewCottagePlacement(anchor,world).ok,true);
 world.actors[1].radius=32;
 assert.equal(previewCottagePlacement(anchor,world).code,'KITCHEN_UNREACHABLE');
});
