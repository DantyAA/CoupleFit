/** Optional farm-aware companion intent, in the same world-pixel coordinates as
 * companion-follow.mjs. This module never changes crops, inventory or rewards.
 * The scene must move the pet through its normal collision-aware navigator and
 * map the returned semantic pose to an available animation, if any.
 */
const validPoint = p => p && Number.isFinite(p.x) && Number.isFinite(p.y);
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const kinds = new Set(['seedling', 'growing', 'ready', 'watered']);

export function createPetFarmCuriosity({rng = Math.random, interval = 8, ownerRadius = 130,
  searchRadius = 110, approachDistance = 24} = {}) {
  if (typeof rng !== 'function' || ![interval, ownerRadius, searchRadius, approachDistance].every(n => Number.isFinite(n) && n > 0))
    throw new TypeError('Invalid pet curiosity options');
  const sample = () => {
    const n = rng();
    if (!Number.isFinite(n) || n < 0 || n >= 1) throw new TypeError('rng must return a number in [0, 1)');
    return n;
  };
  let wait = interval, active = null, poseRemaining = 0, lastId = null;
  const reset = () => { active = null; poseRemaining = 0; wait = interval; };
  return Object.freeze({
    reset,
    /** interests: [{id, x, y, kind}], supplied from currently visible farm state.
     * Returns {phase, goal, pose, interestId}, or null. dt is milliseconds.
     * A caller must cancel/reset when switching scene or overriding pet control.
     */
    update({dt, position, owner, interests = [], navigator}) {
      if (!Number.isFinite(dt) || dt < 0 || !validPoint(position) || !validPoint(owner) || !Array.isArray(interests) ||
          !navigator || typeof navigator.isWalkable !== 'function' || typeof navigator.findPath !== 'function')
        throw new TypeError('Invalid pet curiosity frame');
      const elapsed = Math.min(dt, 100) / 1000;
      if (distance(position, owner) > ownerRadius) { reset(); return null; }
      if (active) {
        const interest = interests.find(item => item && item.id === active.id && item.kind === active.kind && validPoint(item));
        if (!interest || distance(active.goal, owner) > ownerRadius || !navigator.isWalkable(active.goal) ||
            distance(interest, active.source) > 1) { reset(); return null; }
        if (poseRemaining > 0) {
          poseRemaining -= elapsed;
          if (poseRemaining <= 0) { lastId = active.id; reset(); return null; }
          return {phase: 'observe', goal: {...active.goal}, lookAt: {...active.source}, pose: active.pose, interestId: active.id};
        }
        if (distance(position, active.goal) <= 5) {
          poseRemaining = 1.8 + sample() * 1.8;
          return {phase: 'observe', goal: {...active.goal}, lookAt: {...active.source}, pose: active.pose, interestId: active.id};
        }
        // A pet unable to reach an interest eventually gives up without changing it.
        active.remaining -= elapsed;
        if (active.remaining <= 0) { lastId = active.id; reset(); return null; }
        return {phase: 'approach', goal: {...active.goal}, pose: 'walk', interestId: active.id};
      }
      wait -= elapsed;
      if (wait > 0) return null;
      wait = interval + sample() * interval;
      const candidates = interests.filter(item => item && (typeof item.id === 'string' || typeof item.id === 'number') &&
        kinds.has(item.kind) && validPoint(item) && distance(item, position) <= searchRadius && distance(item, owner) <= ownerRadius);
      if (!candidates.length) return null;
      const fresh = candidates.filter(item => item.id !== lastId);
      const pool = fresh.length ? fresh : candidates;
      const first = Math.floor(sample() * pool.length);
      // Stand beside the crop rather than on top of it; require a navigable path.
      // An inaccessible plant should not prevent the cat exploring other ones.
      // Bound the amount of pathfinding performed in a single frame.
      for (let i = 0; i < Math.min(pool.length, 4); i++) {
       const selected = pool[(first + i) % pool.length];
       const base = Math.atan2(position.y - selected.y, position.x - selected.x);
       for (const offset of [0, 1, -1, 2, -2, 3, -3, 4]) {
        const angle = base + offset * Math.PI / 4;
        const goal = {x: selected.x + Math.cos(angle) * approachDistance, y: selected.y + Math.sin(angle) * approachDistance};
        if (distance(goal, owner) > ownerRadius || !navigator.isWalkable(goal)) continue;
        if (distance(position, goal) > 5 && !navigator.findPath(position, goal)?.length) continue;
        active = {id: selected.id, kind: selected.kind, source: {x: selected.x, y: selected.y}, goal,
          pose: selected.kind === 'ready' ? 'look' : 'sniff', remaining: 6};
        return {phase: 'approach', goal: {...goal}, pose: 'walk', interestId: selected.id};
       }
      }
      return null;
    }
  });
}
