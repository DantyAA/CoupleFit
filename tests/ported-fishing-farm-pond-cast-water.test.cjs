const assert = require('node:assert/strict');
const {test} = require('node:test');

test('only the common water of the fixed public pond accepts target casts across both textures', async () => {
  const {createFarmPondCastWater} = await import('../game/ported/fishing/farm-pond-cast-water.mjs');
  const {resolveFishingCastTarget} = await import('../game/ported/fishing/cast-target.mjs');
  const display = {x:1480,y:475,displayWidth:510,displayHeight:340,originX:.5,originY:.5,rotation:0};
  const worldPoint = (x,y) => ({x:1225 + x * 510/768,y:305 + y * 340/427});
  const origin = {x:1480,y:630};
  const landing = worldPoint(384,236);
  for (const key of ['pond','pond-winter']) {
    const water = createFarmPondCastWater({...display,texture:{key}});
    assert.equal(water(landing),true);
    assert.equal(water(worldPoint(252,220)),true);
    assert.equal(water(worldPoint(445,220)),false);
    assert.equal(water(worldPoint(185,224)),false);
    assert.equal(water(origin),false);
    assert.equal(water({x:Infinity,y:landing.y}),false);
    assert.deepEqual(resolveFishingCastTarget({
      origin,target:landing,maxDistance:140,isBank:() => true,
      isFishableWater:water,isCastPathClear:() => true
    }).target,landing);
  }
  assert.equal(createFarmPondCastWater({...display,x:1800,texture:{key:'pond'}}),null);
  assert.equal(createFarmPondCastWater({...display,texture:{key:'player-fish-pond'}}),null);
});
