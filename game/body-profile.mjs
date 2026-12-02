/** Local cartoon body proportions, not diagnosis or a reconstruction of a body.
 * BMI does not distinguish muscle, fat distribution, age, or pregnancy.
 * No health labels, ideal-weight targets, or game rewards are derived here.
 */
export const BODY_PROFILES_KEY = 'couplefit-body-profiles-v1';
// Supported input limits prevent nonsensical geometry; these are not health targets.
export const BODY_INPUT_LIMITS = Object.freeze({minHeightCm: 50, maxHeightCm: 250, minWeightKg: 10, maxWeightKg: 500});

export class BodyProfileError extends Error {
  constructor(code, message, cause) { super(message, {cause}); this.name = 'BodyProfileError'; this.code = code; }
}
const fail = (code, message) => { throw new BodyProfileError(code, message); };
const exact = (value, keys) => value && typeof value === 'object' && !Array.isArray(value)
  && Object.keys(value).sort().join(',') === [...keys].sort().join(',');

function measurements(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) fail('INVALID_MEASUREMENTS', '请填写身高和体重。');
  if (Object.keys(input).some(key => !['heightCm', 'weightKg'].includes(key))) fail('INVALID_MEASUREMENTS', '身高体重参数无效。');
  const heightCm = input.heightCm ?? null;
  const weightKg = input.weightKg ?? null;
  if (heightCm !== null && (typeof heightCm !== 'number' || !Number.isFinite(heightCm)
    || heightCm < BODY_INPUT_LIMITS.minHeightCm || heightCm > BODY_INPUT_LIMITS.maxHeightCm)) {
    fail('INVALID_HEIGHT', '身高需要是 50–250 厘米之间的数字。');
  }
  if (weightKg !== null && (typeof weightKg !== 'number' || !Number.isFinite(weightKg)
    || weightKg < BODY_INPUT_LIMITS.minWeightKg || weightKg > BODY_INPUT_LIMITS.maxWeightKg)) {
    fail('INVALID_WEIGHT', '体重需要是 10–500 公斤之间的数字。');
  }
  return {heightCm, weightKg};
}

export function calculateBMI(input = {}) {
  const {heightCm, weightKg} = measurements(input);
  if (heightCm === null || weightKg === null) return null;
  return weightKg / ((heightCm / 100) ** 2);
}

export function shapeFromBMI(bmi) {
  if (bmi === null || bmi === undefined) return {bodyWidth: 1, waistScale: 1, hipScale: 1, limbScale: 1, headScale: 1};
  if (typeof bmi !== 'number' || !Number.isFinite(bmi) || bmi <= 0) fail('INVALID_BMI', 'BMI 参数无效。');
  // Continuous visual interpolation avoids category labels and abrupt jumps.
  const clamped = Math.max(12, Math.min(45, bmi));
  const t = clamped < 22 ? (clamped - 22) / 10 : (clamped - 22) / 23;
  const scale = (low, high) => 1 + t * (t < 0 ? 1 - low : high - 1);
  return {
    bodyWidth: scale(0.8, 1.45), waistScale: scale(0.76, 1.55),
    hipScale: scale(0.85, 1.3), limbScale: scale(0.84, 1.35), headScale: 1
  };
}

export function createBodyProfiles({storage} = {}) {
  if (storage === undefined) {
    try { storage = globalThis.localStorage; }
    catch (cause) { throw new BodyProfileError('STORAGE_UNAVAILABLE', '本机体型存档不可用。', cause); }
  }
  if (!storage || typeof storage.getItem !== 'function' || typeof storage.setItem !== 'function') {
    fail('STORAGE_UNAVAILABLE', '本机体型存档不可用。');
  }
  const read = () => {
    let raw;
    try { raw = storage.getItem(BODY_PROFILES_KEY); }
    catch (cause) { throw new BodyProfileError('STORAGE_READ', '无法读取本机体型存档。', cause); }
    if (raw === null) return {schemaVersion: 1, self: {heightCm: null, weightKg: null}, partner: {heightCm: null, weightKg: null}};
    let data;
    try { data = JSON.parse(raw); }
    catch (cause) { throw new BodyProfileError('CORRUPT_PROFILE', '体型存档损坏，原始内容已保留。', cause); }
    if (data?.schemaVersion !== 1) fail('UNSUPPORTED_SCHEMA', '体型存档版本暂不支持，原始内容已保留。');
    try {
      if (!exact(data, ['schemaVersion', 'self', 'partner'])
        || !exact(data.self, ['heightCm', 'weightKg']) || !exact(data.partner, ['heightCm', 'weightKg'])) throw new Error('Invalid shape');
      measurements(data.self); measurements(data.partner);
    } catch (cause) { throw new BodyProfileError('CORRUPT_PROFILE', '体型存档格式异常，原始内容已保留。', cause); }
    return data;
  };
  const snapshot = data => ({schemaVersion: 1,
    self: {...data.self, bmi: calculateBMI(data.self)}, partner: {...data.partner, bmi: calculateBMI(data.partner)}});
  return Object.freeze({
    load() { return snapshot(read()); },
    save(role, input) {
      if (role !== 'self' && role !== 'partner') fail('INVALID_ROLE', '只能保存自己或伴侣的体型。');
      const next = measurements(input);
      const data = read(); // Never silently replace an unreadable existing save.
      data[role] = next;
      try { storage.setItem(BODY_PROFILES_KEY, JSON.stringify(data)); }
      catch (cause) { throw new BodyProfileError('STORAGE_WRITE', '体型保存失败，请检查存储空间。修改尚未保存。', cause); }
      return snapshot(data);
    }
  });
}
