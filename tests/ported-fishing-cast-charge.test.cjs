const {test} = require('node:test');
const assert = require('node:assert/strict');

const range = {minDistance:60,maxDistance:140,fullChargeMs:500};

test('a hold maps elapsed time to rod distance without frame updates or auto-repeat', async () => {
  const {createFishingCastCharge} = await import('../game/ported/fishing/cast-charge.mjs');
  const uninterrupted = createFishingCastCharge(range);
  uninterrupted.dispatch({type:'start',now:100});
  const preciseRelease = uninterrupted.dispatch({type:'release',now:350});
  assert.deepEqual(preciseRelease,{charge:0.5,maxDistance:100});

  const droppedFrames = createFishingCastCharge(range);
  droppedFrames.dispatch({type:'start',now:100});
  droppedFrames.dispatch({type:'start',now:128});
  droppedFrames.dispatch({type:'start',now:247});
  assert.deepEqual(droppedFrames.state(),{phase:'charging',startedAt:100});
  assert.deepEqual(droppedFrames.dispatch({type:'release',now:350}),preciseRelease);
  assert.deepEqual(droppedFrames.state(),{phase:'idle'});
  assert.equal(droppedFrames.dispatch({type:'release',now:350}),null);

  droppedFrames.dispatch({type:'start',now:400});
  assert.deepEqual(droppedFrames.dispatch({type:'release',now:400}),{charge:0,maxDistance:60});
  droppedFrames.dispatch({type:'start',now:401});
  assert.deepEqual(droppedFrames.dispatch({type:'release',now:2401}),{charge:1,maxDistance:140});
});

test('cancelling an active hold or losing focus never releases a cast', async () => {
  const {createFishingCastCharge} = await import('../game/ported/fishing/cast-charge.mjs');
  const charge = createFishingCastCharge(range);
  charge.dispatch({type:'start',now:10});
  charge.dispatch({type:'cancel',now:210});
  assert.deepEqual(charge.state(),{phase:'idle'});
  assert.equal(charge.dispatch({type:'release',now:600}),null);
  assert.equal(charge.dispatch({type:'cancel',now:601}),null);
  assert.throws(() => charge.dispatch({type:'start',now:600}),TypeError);
  charge.dispatch({type:'start',now:700});
  assert.deepEqual(charge.dispatch({type:'release',now:825}),{charge:0.25,maxDistance:80});
});
