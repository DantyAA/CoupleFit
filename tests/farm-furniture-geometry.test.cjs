const {test} = require('node:test');
const assert = require('node:assert/strict');
let farmFurnitureOverlap, plotOverlapsFurniture;
test.before(async () => ({farmFurnitureOverlap, plotOverlapsFurniture} = await import('../game/farm-furniture-geometry.mjs')));

const bench = {id:'object-1', kind:'bench', tileId:'tile-10-15'};
const lantern = {id:'object-2', kind:'lantern', tileId:'tile-10-15'};

test('48 pixel plots collide with the furniture footprint, including edge contact', () => {
  // Bench bounds x=474..534, y=735..753; plot half-width is 24.
  for (const plot of [{x:504,y:744}, {x:450,y:744}, {x:558,y:744},
    {x:504,y:711}, {x:504,y:777}, {x:450,y:711}]) {
    assert.equal(plotOverlapsFurniture(plot,[bench]),true,JSON.stringify(plot));
  }
  for (const plot of [{x:449.99,y:744}, {x:558.01,y:744},
    {x:504,y:710.99}, {x:504,y:777.01}]) {
    assert.equal(plotOverlapsFurniture(plot,[bench]),false,JSON.stringify(plot));
  }
});

test('supports non-grid legacy plot coordinates and actual furniture sizes', () => {
  const legacy = {x:458,y:744};
  assert.equal(plotOverlapsFurniture(legacy,[bench]),true);
  assert.equal(plotOverlapsFurniture(legacy,[lantern]),false);
  assert.equal(farmFurnitureOverlap([legacy,{x:100,y:100}],[lantern,bench]),true);
  assert.equal(farmFurnitureOverlap([], [bench]),false);
  assert.equal(farmFurnitureOverlap([legacy], []),false);
});

test('invalid snapshots throw even after an overlapping entry or an empty opposite list', () => {
  for (const plots of [null, {}, [null], [{x:NaN,y:1}], [{x:1,y:Infinity}], [[1,2]], [{x:'1',y:2}]]) {
    assert.throws(() => farmFurnitureOverlap(plots,[]),TypeError);
  }
  for (const bad of [null, [], {id:'x',kind:['bench'],tileId:'tile-10-15'},
    {id:'x',kind:'unknown',tileId:'tile-10-15'}, {id:'x',kind:'bench',tileId:['tile-10-15']},
    {id:'',kind:'bench',tileId:'tile-10-15'}, {id:'x',kind:'bench',tileId:'tile-9999-1'}]) {
    assert.throws(() => farmFurnitureOverlap([], [bad]),TypeError);
    assert.throws(() => farmFurnitureOverlap([{x:504,y:744}], [bench,bad]),TypeError);
  }
  assert.throws(() => farmFurnitureOverlap([],null),TypeError);
});
