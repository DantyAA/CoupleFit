/** Frame-independent companion decisions. No resources, health data or absence penalties.
 * Scene owns movement/collisions and maps semantic animations to its model clips.
 */
export const PET_BRAIN_DEFAULTS = Object.freeze({followDistance: 2.2, stopDistance: 1.4,
  trotDistance: 4.5, trotStopDistance: 3.2, walkSpeed: 2.7, trotSpeed: 4.2});
const stationary = ['idle', 'sniff', 'look', 'rest'];
const point = p => p && typeof p.x === 'number' && Number.isFinite(p.x) && typeof p.z === 'number' && Number.isFinite(p.z);
const clone = p => ({x: p.x, z: p.z});
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export function createPetBrain({rng = Math.random, ...options} = {}) {
  const rules = {...PET_BRAIN_DEFAULTS, ...options};
  for (const [key, value] of Object.entries(rules)) {
    if (!(key in PET_BRAIN_DEFAULTS) || typeof value !== 'number' || !Number.isFinite(value) || value <= 0) throw new TypeError('Invalid pet brain option');
  }
  if (rules.stopDistance >= rules.followDistance || rules.trotStopDistance >= rules.trotDistance) throw new TypeError('Invalid pet follow hysteresis');
  if (typeof rng !== 'function') throw new TypeError('rng must be a function');
  const random = () => {
    const n = rng();
    if (typeof n !== 'number' || !Number.isFinite(n) || n < 0 || n >= 1) throw new TypeError('rng must return a number in [0, 1)');
    return n;
  };
  let state = 'idle', remaining = 0.8, following = false, trotting = false;
  let wanderTarget = null, gaze = null, lastMode = 'follow', reaction = false;
  const choosePause = (ownerMoving, position, owner) => {
    const n = random();
    state = n < 0.35 ? 'sniff' : n < 0.6 ? 'look' : n < 0.82 || ownerMoving ? 'idle' : 'rest';
    remaining = state === 'rest' ? 4 + random() * 4 : 1.2 + random() * 2.4;
    if (state === 'look') {
      const angle = random() * Math.PI * 2;
      gaze = random() < 0.5 ? clone(owner) : {x: position.x + Math.cos(angle) * 2, z: position.z + Math.sin(angle) * 2};
    } else gaze = null;
  };
  return Object.freeze({
    /** Short interaction pose. Rendering may override animation with a feed/pet clip. */
    react(next = 'look', duration = 1.5) {
      if (!stationary.includes(next) || typeof duration !== 'number' || !Number.isFinite(duration) || duration <= 0 || duration > 10) throw new TypeError('Invalid companion reaction');
      state = next; remaining = duration; reaction = true; following = false; trotting = false; wanderTarget = null; gaze = null;
    },
    /** dt is seconds; position and owner use world x/z coordinates. No inputs mutate. */
    step({dt, position, owner, ownerMoving = false, mode = 'follow'}) {
      if (typeof dt !== 'number' || !Number.isFinite(dt) || dt < 0 || !point(position) || !point(owner)
        || typeof ownerMoving !== 'boolean' || !['follow', 'wander'].includes(mode)) throw new TypeError('Invalid companion frame');
      // Long background gaps do not skip many decisions or simulate punishment.
      remaining -= Math.min(dt, 0.25);
      if (mode !== lastMode) { following = false; trotting = false; wanderTarget = null; remaining = 0; reaction = false; lastMode = mode; }
      const d = distance(position, owner);
      if (reaction && remaining <= 0) reaction = false;
      if (!reaction) {
        if (d > rules.followDistance && (mode === 'follow' || d > rules.trotDistance)) following = true;
        if (d <= rules.stopDistance + 0.16) {
          if (following) { remaining = 0; state = 'idle'; }
          following = false; trotting = false;
        }
        if (following) {
          wanderTarget = null;
          if (d > rules.trotDistance) trotting = true;
          if (d < rules.trotStopDistance) trotting = false;
          state = trotting ? 'trot' : 'walk';
          const target = {x: owner.x + (position.x - owner.x) / d * rules.stopDistance,
            z: owner.z + (position.z - owner.z) / d * rules.stopDistance};
          const speed = (trotting ? rules.trotSpeed : rules.walkSpeed) * Math.min(1, Math.max(0.12, (d - rules.stopDistance) / 1.1));
          return {state, animation: state, target, speed, lookAt: clone(owner), following: true};
        }
        if (wanderTarget) {
          if (distance(position, wanderTarget) <= 0.16) { wanderTarget = null; choosePause(ownerMoving, position, owner); }
          else return {state: 'walk', animation: 'walk', target: clone(wanderTarget), speed: rules.walkSpeed * 0.45,
            lookAt: clone(wanderTarget), following: false};
        }
        if (remaining <= 0) {
          // Wander is an explicit mode. Follow mode stays beside a stopped owner,
          // with sniff/look/rest choices rather than repeatedly orbiting them.
          if (mode === 'wander' && random() < 0.28) {
            const angle = random() * Math.PI * 2, radius = 1.2 + random() * 1.7;
            wanderTarget = {x: owner.x + Math.cos(angle) * radius, z: owner.z + Math.sin(angle) * radius};
            state = 'walk';
            return {state, animation: state, target: clone(wanderTarget), speed: rules.walkSpeed * 0.45,
              lookAt: clone(wanderTarget), following: false};
          }
          choosePause(ownerMoving, position, owner);
        }
      }
      return {state, animation: state, target: clone(position), speed: 0,
        lookAt: state === 'look' ? clone(gaze || owner) : null, following: false};
    }
  });
}
