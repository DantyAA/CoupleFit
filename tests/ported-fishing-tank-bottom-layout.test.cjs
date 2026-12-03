const assert = require('node:assert/strict');
const test = require('node:test');

const layoutModule = import('../game/ported/fishing/tank-bottom-layout.mjs');

// Synthetic fixture entries only. The real host supplies its approved art catalog.
const bottom = Object.freeze({id:'bed-left',category:'bottom',x:.125,y:.5,width:.375,height:.5});
const decoration = Object.freeze({id:'bed-right',category:'decoration',x:.5,y:.5,width:.375,height:.5});
const sleeper = Object.freeze({slotId:bottom.id,itemId:'test-sleeper'});
const stone = Object.freeze({slotId:decoration.id,itemId:'test-stone'});
const fixture = Object.freeze({
  homeId:'home',furnitureId:'tank',bounds:Object.freeze({x:20,y:40,width:160,height:48}),depth:27,
  slots:Object.freeze([bottom,decoration]),contents:Object.freeze([stone,sleeper]),
  catalog:Object.freeze({
    'test-sleeper':Object.freeze({category:'bottom',textureKey:'critter-texture',width:100,height:50}),
    'test-stone':Object.freeze({category:'decoration',textureKey:'decor-atlas',frame:'pebble',width:50,height:100})
  })
});

test('approved bottom occupants and decorations use fixed distinct slots, aspect ratios and draw order', async () => {
  const {layoutTankBottomItems} = await layoutModule;
  const result = layoutTankBottomItems(fixture);
  const [left,right] = result.placements;
  assert.deepEqual([result.homeId,result.furnitureId],['home','tank']);
  assert.deepEqual(result.placements.map(item => item.slotId),[bottom.id,decoration.id]);
  assert.deepEqual([left.x,left.y,left.width,left.height,left.depth],[70,88,48,24,27]);
  assert.deepEqual([right.x,right.y,right.width,right.height,right.frame],[130,88,12,24,'pebble']);
  assert.ok(left.x + left.width/2 < right.x - right.width/2);
  assert.deepEqual(layoutTankBottomItems({...fixture,contents:[sleeper,stone]}),result);
  assert.deepEqual(layoutTankBottomItems({...fixture,contents:[stone]}).placements,[right]);
  assert.deepEqual(layoutTankBottomItems({...fixture,contents:[]}).placements,[]);
});

test('moving and mirroring a facility keep its slot identity and keep art within the projected water', async () => {
  const {layoutTankBottomItems} = await layoutModule;
  const bounds = {x:220,y:340,width:80,height:24};
  const {homeId,furnitureId,placements:[left,right]} = layoutTankBottomItems({...fixture,bounds,flipX:true});
  assert.deepEqual([homeId,furnitureId,left.slotId,right.slotId],['home','tank',bottom.id,decoration.id]);
  assert.deepEqual([left.x,left.y,left.width,left.height],[275,364,24,12]);
  assert.deepEqual([right.x,right.y,right.width,right.height],[245,364,6,12]);
  for (const item of [left,right]) {
    assert.equal(item.flipX,true);
    assert.ok(item.x-item.width/2 >= bounds.x && item.x+item.width/2 <= bounds.x+bounds.width);
    assert.ok(item.y-item.height >= bounds.y && item.y <= bounds.y+bounds.height);
  }
});

test('overlapping, occupied or wrong-category slots and unregistered art fail closed', async () => {
  const {layoutTankBottomItems} = await layoutModule;
  assert.throws(() => layoutTankBottomItems({...fixture,slots:[bottom,{...decoration,x:.4}],contents:[]}),{code:'BOTTOM_SLOT_OVERLAP'});
  assert.throws(() => layoutTankBottomItems({...fixture,slots:[bottom,{...decoration,x:.9}],contents:[]}),{code:'INVALID_BOTTOM_SLOT'});
  assert.throws(() => layoutTankBottomItems({...fixture,contents:[stone,stone]}),{code:'BOTTOM_SLOT_OCCUPIED'});
  assert.throws(() => layoutTankBottomItems({...fixture,contents:[{...stone,slotId:bottom.id}]}),{code:'BOTTOM_CATEGORY_MISMATCH'});
  assert.throws(() => layoutTankBottomItems({...fixture,contents:[{...stone,slotId:'not-present'}]}),{code:'UNKNOWN_BOTTOM_SLOT'});
  assert.throws(() => layoutTankBottomItems({...fixture,catalog:Object.create(fixture.catalog)}),{code:'UNKNOWN_BOTTOM_ART'});
});
