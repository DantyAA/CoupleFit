const {test} = require('node:test');
const assert = require('node:assert/strict');
let furnitureObstacles, furnitureOverlapsActor, createFurnitureNavigation;
test.before(async () => ({furnitureObstacles, furnitureOverlapsActor, createFurnitureNavigation} = await import('../game/furniture-collision.mjs')));
const bench = {id:'object-1',kind:'bench',tileId:'tile-10-15'}; // centre 504,744
const make = objects => createFurnitureNavigation({width:2400,height:1800,cellSize:12,radius:20,objects,obstacles:[]});
test('furniture footprints align with tile centre and distinguish object types', () => {
  assert.deepEqual(furnitureObstacles([bench]),[{id:'object-1',x:474,y:735,width:60,height:18}]);
  assert.notDeepEqual(furnitureObstacles([{...bench,kind:'lantern'}])[0].width,60);
  assert.throws(() => furnitureObstacles([{...bench,kind:'unknown'}]), TypeError);
  assert.throws(() => furnitureObstacles([{...bench,tileId:'tile-9999-9999'}]), TypeError);
});
test('new furniture blocks the direct path and the navigator routes around it safely', () => {
  const {navigator} = make([bench]), a={x:400,y:744}, b={x:600,y:744};
  assert.equal(navigator.segmentClear(a,b),false);
  const path=navigator.findPath(a,b); assert.ok(path); assert.deepEqual(path.at(-1),b);
  let prev=a; for(const point of path){assert.ok(navigator.segmentClear(prev,point));prev=point;}
  assert.ok(path.length>1);
});
test('moving and removing furniture replace collision snapshots', () => {
  const a={x:400,y:744}, b={x:600,y:744};
  const old=make([bench]), moved=make([{...bench,tileId:'tile-10-20'}]), removed=make([]);
  assert.equal(old.navigator.segmentClear(a,b),false);
  assert.equal(moved.navigator.segmentClear(a,b),true);
  assert.equal(moved.navigator.isWalkable({x:504,y:984}),false);
  assert.equal(removed.navigator.segmentClear(a,b),true);
  assert.equal(old.navigator.segmentClear(a,b),false); // previous snapshot is unchanged
});
test('proposed placement rejects actor overlap, including expanded edge contact', () => {
  assert.equal(furnitureOverlapsActor([bench],{x:504,y:744}),true);
  assert.equal(furnitureOverlapsActor([bench],{x:454,y:744},20),true);
  assert.equal(furnitureOverlapsActor([bench],{x:453,y:744},20),false);
  assert.throws(()=>furnitureOverlapsActor([bench],{x:NaN,y:0}),TypeError);
});
test('static obstacles remain in the rebuilt navigator', () => {
  const {navigator}=createFurnitureNavigation({width:2400,height:1800,radius:20,objects:[],obstacles:[{x:300,y:600,width:50,height:50}]});
  assert.equal(navigator.isWalkable({x:325,y:625}),false);
});
