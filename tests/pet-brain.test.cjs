const {test} = require('node:test');
const assert = require('node:assert/strict');
const modulePromise = import('../game/pet-brain.mjs');
const frame = (distance, extra = {}) => ({dt: 0.1, position: {x: distance, z: 0}, owner: {x: 0, z: 0}, ownerMoving: false, ...extra});
function seeded(seed) { return () => { seed = (1664525 * seed + 1013904223) >>> 0; return seed / 4294967296; }; }

test('follow distance hysteresis avoids jitter and brakes as the pet approaches', async () => {
  const {createPetBrain} = await modulePromise;
  const brain = createPetBrain({rng: () => 0.2});
  assert.equal(brain.step(frame(2.1)).speed, 0);
  let result = brain.step(frame(2.3));
  assert.equal(result.state, 'walk');
  assert.ok(result.speed > 0);
  assert.equal(result.target.x, 1.4);
  const fast = result.speed;
  result = brain.step(frame(1.8));
  assert.equal(result.following, true);
  assert.ok(result.speed < fast);
  assert.equal(brain.step(frame(1.53)).speed, 0);
  assert.equal(brain.step(frame(1.9)).speed, 0);
  assert.equal(brain.step(frame(2.21)).following, true);
});

test('falling behind triggers trot and a separate threshold returns to walking', async () => {
  const {createPetBrain} = await modulePromise;
  const brain = createPetBrain({rng: () => 0.2});
  const far = brain.step(frame(6));
  assert.equal(far.state, 'trot');
  assert.equal(far.speed, 4.2);
  assert.equal(brain.step(frame(4)).state, 'trot');
  assert.equal(brain.step(frame(3)).state, 'walk');
  assert.equal(brain.step(frame(4)).state, 'walk');
});

test('stationary owner permits sniff, look, rest and idle without any orbit targets', async () => {
  const {createPetBrain} = await modulePromise;
  const brain = createPetBrain({rng: seeded(4321)});
  const states = new Set();
  for (let i = 0; i < 2000; i++) {
    const result = brain.step(frame(1.6, {dt: 0.2}));
    states.add(result.state);
    assert.equal(result.speed, 0);
    assert.deepEqual(result.target, {x: 1.6, z: 0});
    assert.equal(result.following, false);
  }
  for (const state of ['idle', 'sniff', 'look', 'rest']) assert.ok(states.has(state), state);
});

test('free wander walks to a stable target, pauses on arrival, and catches up when far', async () => {
  const {createPetBrain} = await modulePromise;
  const brain = createPetBrain({rng: () => 0.1});
  const a = brain.step(frame(1.6, {mode: 'wander', dt: 1}));
  assert.equal(a.state, 'walk');
  assert.equal(a.following, false);
  const b = brain.step(frame(1.6, {mode: 'wander'}));
  assert.deepEqual(b.target, a.target);
  const arrived = brain.step(frame(1.6, {mode: 'wander', position: {...a.target}}));
  assert.equal(arrived.speed, 0);
  assert.equal(arrived.state, 'sniff');
  const catchup = brain.step(frame(10, {mode: 'wander'}));
  assert.equal(catchup.state, 'trot');
  assert.equal(catchup.following, true);
});

test('reactions briefly hold pose, expire, and large background gaps cause no penalty', async () => {
  const {createPetBrain} = await modulePromise;
  const brain = createPetBrain({rng: () => 0.2});
  brain.react('sniff', 0.4);
  assert.equal(brain.step(frame(6)).state, 'sniff');
  assert.equal(brain.step(frame(6)).speed, 0);
  brain.step(frame(6));
  assert.equal(brain.step(frame(6, {dt: 3600})).state, 'trot');
  const output = brain.step(frame(0, {dt: 86400}));
  assert.equal(output.speed, 0);
  assert.equal(Object.hasOwn(output, 'health'), false);
  assert.equal(Object.hasOwn(output, 'resources'), false);
});

test('identical injected randomness produces identical behavior and does not mutate positions', async () => {
  const {createPetBrain} = await modulePromise;
  const a = createPetBrain({rng: seeded(99)}), b = createPetBrain({rng: seeded(99)});
  for (let i = 0; i < 200; i++) {
    const input = frame(1.6, {dt: 0.2});
    const before = JSON.stringify(input);
    assert.deepEqual(a.step(input), b.step(input));
    assert.equal(JSON.stringify(input), before);
  }
  assert.throws(() => a.step(frame(1, {dt: NaN})), TypeError);
  assert.throws(() => a.step(frame(1, {position: {x: Infinity, z: 0}})), TypeError);
  assert.throws(() => createPetBrain({stopDistance: 5}), TypeError);
  assert.throws(() => a.react('walk'), TypeError);
});
