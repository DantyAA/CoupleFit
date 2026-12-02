const {test} = require('node:test');
const assert = require('node:assert/strict');
test('walking follows displacement and settles when blocked or released', async () => {
  const {createCharacterMotion} = await import('../game/character-motion.mjs');
  const motion = createCharacterMotion();
  motion.reset({x:0,y:0});
  assert.equal(motion.update({position:{x:2,y:0},movingIntent:true,delta:16}).walking,true);
  assert.equal(motion.update({position:{x:2,y:0},movingIntent:true,delta:16}).walking,true);
  assert.equal(motion.update({position:{x:2,y:0},movingIntent:true,delta:90}).walking,false);
  assert.equal(motion.update({position:{x:2,y:0},movingIntent:false,delta:16}).walking,false);
});
test('facing follows horizontal travel and persists on vertical travel or an action', async () => {
  const {createCharacterMotion} = await import('../game/character-motion.mjs');
  const motion = createCharacterMotion();
  motion.reset({x:10,y:0});
  assert.equal(motion.update({position:{x:8,y:0},movingIntent:true,delta:16}).facingLeft,true);
  assert.equal(motion.update({position:{x:8,y:3},movingIntent:true,delta:16}).facingLeft,true);
  motion.face(false);
  assert.equal(motion.update({position:{x:8,y:3},movingIntent:false,delta:16}).facingLeft,false);
});
test('blocked input and external repositioning do not start a walking pose', async () => {
  const {createCharacterMotion} = await import('../game/character-motion.mjs');
  const motion = createCharacterMotion();
  motion.reset({x:0,y:0});
  assert.equal(motion.update({position:{x:0,y:0},movingIntent:true,delta:16}).walking,false);
  assert.equal(motion.update({position:{x:5,y:0},movingIntent:false,delta:16}).walking,false);
  assert.equal(motion.update({position:{x:5,y:0},movingIntent:true,delta:16}).walking,false);
  assert.equal(motion.update({position:{x:6,y:0},movingIntent:true,delta:16}).walking,true);
  assert.equal(motion.update({position:{x:6,y:0},movingIntent:false,delta:16}).walking,false);
  assert.equal(motion.update({position:{x:6,y:0},movingIntent:true,delta:16}).walking,false);
});
test('reset clears the walking grace period', async () => {
  const {createCharacterMotion} = await import('../game/character-motion.mjs');
  const motion = createCharacterMotion();
  motion.reset({x:0,y:0});
  motion.update({position:{x:1,y:0},movingIntent:true,delta:16});
  motion.reset({x:1,y:0});
  assert.equal(motion.update({position:{x:1,y:0},movingIntent:true,delta:16}).walking,false);
});
test('stride speed tracks displacement smoothly and resets after stopping', async () => {
  const {createCharacterMotion} = await import('../game/character-motion.mjs');
  const motion = createCharacterMotion();
  motion.reset({x:0,y:0});
  const slow = motion.update({position:{x:0.5,y:0},movingIntent:true,delta:20}).speed;
  let fast;
  for (let i=1;i<=20;i++) fast = motion.update({position:{x:0.5+i*3.5,y:0},movingIntent:true,delta:20}).speed;
  assert.ok(slow > 0 && fast > slow && fast <= 175);
  assert.equal(motion.update({position:{x:70.5,y:0},movingIntent:false,delta:20}).speed,0);
  motion.reset({x:0,y:0});
  assert.equal(motion.update({position:{x:0,y:0},movingIntent:true,delta:20}).speed,0);
});
test('uses the back view for upward movement and avoids diagonal flicker', async () => {
  const {createCharacterMotion} = await import('../game/character-motion.mjs');
  const motion = createCharacterMotion(); motion.reset({x:0,y:0});
  assert.equal(motion.update({position:{x:0,y:-2},movingIntent:true,delta:16}).direction,'back');
  assert.equal(motion.update({position:{x:1,y:-3},movingIntent:true,delta:16}).direction,'back');
  assert.equal(motion.update({position:{x:4,y:-3},movingIntent:true,delta:16}).direction,'side');
  assert.equal(motion.update({position:{x:4,y:0},movingIntent:true,delta:16}).direction,'front');
  motion.reset({x:4,y:0});
  assert.equal(motion.update({position:{x:4,y:0},movingIntent:false,delta:16}).direction,'front');
});

test('vertical path corrections do not reverse the remembered side facing', async () => {
  const {createCharacterMotion} = await import('../game/character-motion.mjs');
  const motion = createCharacterMotion(); motion.reset({x:0,y:0});
  motion.update({position:{x:-3,y:0},movingIntent:true,delta:16});
  const correction = motion.update({position:{x:-2.8,y:-3},movingIntent:true,delta:16});
  assert.equal(correction.direction,'back');
  assert.equal(correction.facingLeft,true);
  const right = motion.update({position:{x:0,y:-3},movingIntent:true,delta:16});
  assert.equal(right.direction,'side');
  assert.equal(right.facingLeft,false);
});

test('diagonal jitter does not repeatedly switch the walking view', async () => {
  const {createCharacterMotion} = await import('../game/character-motion.mjs');
  const motion = createCharacterMotion(); let x = 0, y = 0;
  motion.reset({x, y});
  y -= 3;
  assert.equal(motion.update({position:{x,y},movingIntent:true,delta:16}).direction,'back');
  for (let i = 0; i < 12; i++) {
    x += i % 2 ? 1 : 1.4; y -= i % 2 ? 1.4 : 1;
    assert.equal(motion.update({position:{x,y},movingIntent:true,delta:16}).direction,'back');
  }
  for (let i = 0; i < 5; i++) {
    x += 1.4; y -= 1;
    var state = motion.update({position:{x,y},movingIntent:true,delta:16});
  }
  assert.equal(state.direction,'side');
  y += 3;
  assert.equal(motion.update({position:{x,y},movingIntent:true,delta:16}).direction,'front');
});

test('sustained diagonal travel converges regardless of the initial direction', async () => {
  const {createCharacterMotion} = await import('../game/character-motion.mjs');
  for (const sign of [-1, 1]) for (const initial of ['side', 'vertical']) {
    const motion = createCharacterMotion(); let x = 0, y = 0;
    motion.reset({x, y});
    if (initial === 'side') x += sign * 3; else y -= 3;
    motion.update({position:{x,y},movingIntent:true,delta:16});
    for (let i = 0; i < 25; i++) {
      x += sign * 2; y -= 2;
      var state = motion.update({position:{x,y},movingIntent:true,delta:16});
    }
    assert.equal(state.direction, 'back');
    x += sign * 3;
    state = motion.update({position:{x,y},movingIntent:true,delta:16});
    assert.equal(state.direction, 'side');
    assert.equal(state.facingLeft, sign < 0);
  }
});

test('direction changes preserve the stride phase without restarting an unchanged animation', async () => {
  const {playWalkDirection} = await import('../game/character-motion.mjs');
  let plays = 0, restored = null;
  const anims = {currentAnim:{key:'walk-male'}, isPlaying:true, getProgress:()=>0.6, setProgress:value=>{restored=value}};
  const sprite = {anims, play:key=>{plays++; anims.currentAnim={key}}};
  playWalkDirection(sprite,'walk-male');
  assert.equal(plays,0);
  playWalkDirection(sprite,'walk-male-back');
  assert.equal(plays,1);
  assert.equal(restored,0.6);
  anims.isPlaying=false; restored=null;
  playWalkDirection(sprite,'walk-male-front');
  assert.equal(restored,null);
});

test('manual steering eases turns, normalizes diagonal input and stops on release', async () => {
  const {steerManualVelocity} = await import('../game/character-motion.mjs');
  const first = steerManualVelocity({x:0,y:0},{x:1,y:1},16);
  assert.ok(first.x > 0 && Math.abs(first.x - first.y) < 0.001);
  let velocity = {x:175,y:0};
  velocity = steerManualVelocity(velocity,{x:-1,y:0},16);
  assert.ok(velocity.x > 0 && velocity.x < 175);
  for (let i=0;i<30;i++) velocity = steerManualVelocity(velocity,{x:-1,y:0},16);
  assert.deepEqual(velocity,{x:-175,y:0});
  assert.deepEqual(steerManualVelocity(velocity,{x:0,y:0},16),{x:0,y:0});
  assert.ok(Math.hypot(...Object.values(steerManualVelocity({x:0,y:0},{x:1,y:0},10000))) <= 70);
});

test('navigation slows at a waypoint and converges under irregular frame intervals',async()=>{
 const {navigationApproachSpeed}=await import('../game/character-motion.mjs');assert.equal(navigationApproachSpeed(100,175),175);assert.equal(navigationApproachSpeed(10,175),40);
 let distance=120;for(const dt of [0.12,0.18,0.08,0.2,0.16,0.1,0.18,0.1,0.12,0.15]){if(distance<=8)break;distance-=navigationApproachSpeed(distance,175)*dt;assert.ok(distance>=0)}assert.ok(distance<=8);
 assert.throws(()=>navigationApproachSpeed(-1,175),TypeError);
});

test('stride slows with actual travel speed and handles invalid inputs', async () => {
  const {strideTimeScale} = await import('../game/character-motion.mjs');
  assert.equal(strideTimeScale(175,175),1);
  assert.equal(strideTimeScale(35,175),0.2);
  assert.equal(strideTimeScale(0,175),0.15);
  assert.equal(strideTimeScale(300,175),1);
  assert.equal(strideTimeScale(NaN,175),0);
  assert.equal(strideTimeScale(10,0),0);
});
