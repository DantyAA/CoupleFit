const {test} = require('node:test');
const assert = require('node:assert/strict');
const modulePromise = import('../game/body-profile.mjs');
function fakeStorage() {
  const map = new Map([['couplefit-world-v1', 'existing world']]);
  return {map, getItem: key => map.has(key) ? map.get(key) : null, setItem: (key, value) => map.set(key, value)};
}
const code = expected => error => error.code === expected;

test('BMI uses kilograms and centimeters without inventing missing measurements', async () => {
  const {calculateBMI} = await modulePromise;
  assert.equal(calculateBMI({heightCm: 200, weightKg: 80}), 20);
  assert.equal(calculateBMI({heightCm: 160, weightKg: 64}), 64 / (1.6 ** 2));
  for (const input of [{}, {heightCm: 170}, {weightKg: 60}, {heightCm: null, weightKg: null}]) assert.equal(calculateBMI(input), null);
  assert.equal(calculateBMI({heightCm: 50, weightKg: 10}), 40);
  assert.equal(calculateBMI({heightCm: 250, weightKg: 500}), 80);
});

test('invalid numbers, types and unsupported input fields are rejected', async () => {
  const {calculateBMI, shapeFromBMI} = await modulePromise;
  for (const heightCm of [0, -1, 49.9, 250.1, NaN, Infinity, '170', '', true, {}]) {
    assert.throws(() => calculateBMI({heightCm, weightKg: 60}), code('INVALID_HEIGHT'));
  }
  for (const weightKg of [0, -1, 9.9, 500.1, NaN, -Infinity, '60', '', false, []]) {
    assert.throws(() => calculateBMI({heightCm: 170, weightKg}), code('INVALID_WEIGHT'));
  }
  assert.throws(() => calculateBMI({heightCm: 170, weightKg: 60, bmi: 10}), code('INVALID_MEASUREMENTS'));
  for (const bmi of [0, -2, NaN, Infinity, '22', {}]) assert.throws(() => shapeFromBMI(bmi), code('INVALID_BMI'));
});

test('cartoon proportions are continuous, bounded, monotonic and never change head size', async () => {
  const {shapeFromBMI} = await modulePromise;
  const neutral = {bodyWidth: 1, waistScale: 1, hipScale: 1, limbScale: 1, headScale: 1};
  assert.deepEqual(shapeFromBMI(null), neutral);
  assert.deepEqual(shapeFromBMI(22), neutral);
  assert.deepEqual(shapeFromBMI(1), shapeFromBMI(12));
  assert.deepEqual(shapeFromBMI(1000), shapeFromBMI(45));
  for (let bmi = 12; bmi < 45; bmi += 0.5) {
    const a = shapeFromBMI(bmi), b = shapeFromBMI(bmi + 0.5);
    for (const key of ['bodyWidth', 'waistScale', 'hipScale', 'limbScale']) {
      assert.ok(b[key] > a[key]);
      assert.ok(b[key] - a[key] < 0.03);
    }
    assert.equal(a.headScale, 1);
  }
});

test('two profiles persist independently, clear explicitly and preserve existing world saves', async () => {
  const {createBodyProfiles, BODY_PROFILES_KEY} = await modulePromise;
  const storage = fakeStorage(), repo = createBodyProfiles({storage});
  assert.equal(repo.load().self.bmi, null);
  assert.equal(repo.load().partner.bmi, null);
  let state = repo.save('self', {heightCm: 200, weightKg: 80});
  assert.equal(state.self.bmi, 20);
  state = repo.save('partner', {heightCm: 160, weightKg: 64});
  assert.equal(state.self.bmi, 20);
  assert.equal(state.partner.bmi, 64 / 1.6 ** 2);
  state.self.weightKg = 1;
  assert.equal(createBodyProfiles({storage}).load().self.weightKg, 80);
  assert.equal(Object.hasOwn(JSON.parse(storage.getItem(BODY_PROFILES_KEY)).self, 'bmi'), false);
  repo.save('self', {heightCm: null, weightKg: null});
  assert.equal(repo.load().self.bmi, null);
  assert.equal(repo.load().partner.weightKg, 64);
  assert.equal(storage.getItem('couplefit-world-v1'), 'existing world');
  assert.throws(() => repo.save('stranger', {}), code('INVALID_ROLE'));
});

test('corrupt and future saves are preserved rather than overwritten', async () => {
  const {createBodyProfiles, BODY_PROFILES_KEY} = await modulePromise;
  const storage = fakeStorage(), repo = createBodyProfiles({storage});
  for (const raw of ['{broken', '{"schemaVersion":2}', JSON.stringify({schemaVersion: 1, self: {heightCm: 0, weightKg: 60}, partner: {heightCm: null, weightKg: null}})]) {
    storage.setItem(BODY_PROFILES_KEY, raw);
    assert.throws(() => repo.load());
    assert.throws(() => repo.save('self', {heightCm: 170, weightKg: 70}));
    assert.equal(storage.getItem(BODY_PROFILES_KEY), raw);
  }
});

test('storage failures never report a saved profile', async () => {
  const {createBodyProfiles, BODY_PROFILES_KEY} = await modulePromise;
  const storage = fakeStorage();
  createBodyProfiles({storage}).save('self', {heightCm: 170, weightKg: 70});
  const before = storage.getItem(BODY_PROFILES_KEY);
  const blocked = createBodyProfiles({storage: {...storage, setItem() {throw new Error('QuotaExceeded');}}});
  assert.throws(() => blocked.save('partner', {heightCm: 165, weightKg: 60}), code('STORAGE_WRITE'));
  assert.equal(storage.getItem(BODY_PROFILES_KEY), before);
  const unreadable = createBodyProfiles({storage: {getItem() {throw new Error('Denied');}, setItem() {}}});
  assert.throws(() => unreadable.load(), code('STORAGE_READ'));
});
