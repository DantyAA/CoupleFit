const {test}=require('node:test');
const assert=require('node:assert/strict');
const api=import('../game/movement.mjs');
test('two FPS preserves gesture duration and walking speed instead of accumulating .05 seconds per frame',async()=>{
 const {frameTiming,integrateMovement}=await api;
 for(const fps of [2,5,30,60]){
  let elapsed=0,position={x:0,z:0};
  for(let frame=0;frame<fps*5;frame++){
   const timing=frameTiming(1/fps);elapsed+=timing.elapsed;
   if(elapsed>=1.8)position=integrateMovement(position,{x:5,z:0},timing.movement*3).position;
  }
  assert.ok(Math.abs(elapsed-5)<1e-9);assert.ok(position.x>=4.86,`${fps} FPS failed to arrive`);
 }
});
test('long background gaps expire a pose but cap travel without crossing collisions',async()=>{
 const {frameTiming,integrateMovement}=await api;assert.deepEqual(frameTiming(60),{elapsed:60,movement:.5});
 const samples=[];const result=integrateMovement({x:0,z:0},{x:10,z:0},1.5,{allowed:p=>{samples.push(p);return p.x<.7}});
 assert.ok(result.position.x<.7);assert.ok(samples.length>10);assert.deepEqual(frameTiming(NaN),{elapsed:0,movement:0});
});
test('navigation curves around a stationary companion instead of oscillating or crossing it',async()=>{
 const {integrateMovement}=await api;let position={x:-1,z:0};let arrived=false;
 for(let frame=0;frame<120&&!arrived;frame++){
  const next=integrateMovement(position,{x:1,z:0},.15,{allowed:p=>Math.hypot(p.x,p.z)>=.55});
  position=next.position;arrived=next.arrived;assert.ok(Math.hypot(position.x,position.z)>=.55);
 }
 assert.equal(arrived,true);
});
test('spatial substeps detect a narrow obstacle even when one frame contains 1.5m of movement',async()=>{
 const {integrateMovement}=await api;let checks=0;
 const result=integrateMovement({x:-.75,z:0},{x:.75,z:0},1.5,{allowed:p=>{checks++;return Math.hypot(p.x,p.z)>.2}});
 assert.ok(checks>18);assert.ok(Math.hypot(result.position.x,result.position.z)>.2);
});
