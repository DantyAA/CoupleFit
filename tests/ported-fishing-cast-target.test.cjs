const {test} = require('node:test');
const assert = require('node:assert/strict');

test('a pond cast needs a permitted bank, in-range fishable water and a clear line', async () => {
  const {resolveFishingCastTarget} = await import('../game/ported/fishing/cast-target.mjs');
  const {createNavigator} = await import('../game/pathfinding.mjs');
  const {containsWorldPoint} = await import('../game/world-expansion.mjs');
  const bank = {x:5,y:5,width:6,height:6};
  const water = {x:0,y:20,width:40,height:20};
  const {segmentClear} = createNavigator({width:40,height:40,obstacles:[{x:15,y:17,width:3,height:3}]});
  const request = {
    origin:{x:10,y:10},
    target:{x:10,y:30},
    maxDistance:20,
    isBank:({x,y}) => containsWorldPoint(bank,x,y),
    isFishableWater:({x,y}) => containsWorldPoint(water,x,y),
    isCastPathClear:segmentClear
  };
  const accepted = resolveFishingCastTarget(request);
  assert.deepEqual(accepted,{ok:true,target:{x:10,y:30},distance:20});
  assert.notEqual(accepted.target,request.target);
  assert.deepEqual(request.target,{x:10,y:30});

  const cases = [
    [{origin:{x:12,y:10}},'not-on-bank'],
    [{target:{x:10,y:31}},'out-of-range'],
    [{target:{x:10,y:19}},'not-fishable-water'],
    [{target:{x:22,y:26}},'blocked'],
    [{target:{x:Infinity,y:30}},'invalid-input'],
    [{maxDistance:0},'invalid-input'],
    [{isFishableWater:undefined},'invalid-input']
  ];
  for (const [overrides, reason] of cases)
    assert.deepEqual(resolveFishingCastTarget({...request,...overrides}),{ok:false,reason});
});
