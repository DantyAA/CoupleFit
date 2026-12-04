/** Optional farm-aware companion intent, in the same world-pixel coordinates as
 * companion-follow.mjs. This module never changes plants, furniture, inventory or rewards.
 * The scene must move the pet through its normal collision-aware navigator and
 * map the returned semantic pose to an available animation, if any.
 */
const validPoint = p => p && Number.isFinite(p.x) && Number.isFinite(p.y);
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const observations = new Map([
  ['seedling', {pose: 'sniff', seconds: 1.8}],
  ['growing', {pose: 'sniff', seconds: 2.2}],
  ['watered', {pose: 'sniff', seconds: 2.6}],
  ['ready', {pose: 'look', seconds: 3}],
  ['flower', {pose: 'look', seconds: 2.5}],
  ['bench', {pose: 'rest', seconds: 3.4}],
  ['planter', {pose: 'sniff', seconds: 2.5}],
  ['rug', {pose: 'rest', seconds: 3.8}],
  ['decorated-table', {pose: 'look', seconds: 2.8}],
]);

const isFurniture = kind => kind === 'bench' || kind === 'planter' || kind === 'rug' || kind === 'decorated-table';
const isCrop = kind => !isFurniture(kind) && kind !== 'flower';
const validInterest = item => validPoint(item) &&
  (typeof item.id === 'string' || typeof item.id === 'number') && observations.has(item.kind);
const rugOwnerClearance = 24;
const lookBack = (position, owner) => ({phase:'observe', goal:{...position}, lookAt:{...owner}, pose:'look'});
// Furniture targets deliberately point into their solid footprints.
const clearView = (navigator, position, interest) => isFurniture(interest.kind) ||
  (typeof navigator.segmentClear === 'function' ? navigator.segmentClear(position, interest) : isCrop(interest.kind));

function goalNearOwner(kind, goal, owner, radius) {
  const separation = distance(goal, owner);
  return separation <= radius && (kind !== 'rug' || separation >= rugOwnerClearance);
}

function approachGoals(interest, position, radius) {
  if (isFurniture(interest.kind)) {
    return interest.approachPoints.filter(validPoint)
      .sort((a, b) => distance(position, a) - distance(position, b));
  }
  const bearing = Math.atan2(position.y - interest.y, position.x - interest.x);
  return [0, 1, -1, 2, -2, 3, -3, 4].map(offset => {
    const angle = bearing + offset * Math.PI / 4;
    return {x: interest.x + Math.cos(angle) * radius, y: interest.y + Math.sin(angle) * radius};
  });
}

export function createPetFarmCuriosity({rng = Math.random, interval = 8, ownerRadius = 130,
  searchRadius = 110, approachDistance = 24} = {}) {
  if (typeof rng !== 'function' || ![interval, ownerRadius, searchRadius, approachDistance].every(n => Number.isFinite(n) && n > 0))
    throw new TypeError('Invalid pet curiosity options');
  const sample = () => {
    const n = rng();
    if (!Number.isFinite(n) || n < 0 || n >= 1) throw new TypeError('rng must return a number in [0, 1)');
    return n;
  };
  let wait = interval, active = null, poseRemaining = 0, lastId = null, glanceRemaining = 0;
  let cropSnapshot, cropKinds, noticeAge = 0, noticeCooldown = 0;
  const noticed = new Set();
  const stopVisit = () => { active = null; poseRemaining = 0; wait = interval; };
  const reset = () => { stopVisit(); noticed.clear(); noticeAge = 0; glanceRemaining = 0; };
  const plantNearby = (item, position, owner) => validInterest(item) && !isFurniture(item.kind) &&
    distance(item, position) <= searchRadius && distance(item, owner) <= ownerRadius + approachDistance;

  function trackCropChanges(interests, position, owner, elapsed) {
    noticeCooldown = Math.max(0, noticeCooldown - elapsed);
    noticeAge += elapsed;
    if (noticeAge >= 5.5) noticed.clear();
    if (interests === cropSnapshot) return;
    cropSnapshot = interests;
    const nextKinds = new Map();
    for (const item of interests) {
      if (!validInterest(item) || !isCrop(item.kind)) continue;
      nextKinds.set(item.id, item.kind);
      const before = cropKinds?.get(item.id);
      if (before === item.kind) continue;
      // Keep only the latest state for a plot. Loss of watering alone is quiet.
      noticed.delete(item.id);
      if (!cropKinds || noticeCooldown > 0 || item.id === active?.id ||
          (before !== undefined && item.kind !== 'watered' && item.kind !== 'ready') ||
          !plantNearby(item, position, owner)) continue;
      if (!noticed.size) noticeAge = 0;
      noticed.add(item.id);
    }
    for (const id of noticed) if (!nextKinds.has(id)) noticed.delete(id);
    cropKinds = nextKinds;
  }

  return Object.freeze({
    reset,
    /** interests: [{id, x, y, kind}], from the current crop and lawn flower snapshots.
     * furnitureInterests come from the current navigator's furniture snapshot.
     * Returns {phase, goal, pose, interestId}, or null. dt is milliseconds.
     * A caller must cancel/reset when switching scene or overriding pet control.
     */
    update({dt, position, owner, interests = [], furnitureInterests = [], navigator}) {
      if (!Number.isFinite(dt) || dt < 0 || !validPoint(position) || !validPoint(owner) || !Array.isArray(interests) || !Array.isArray(furnitureInterests) ||
          !navigator || typeof navigator.isWalkable !== 'function' || typeof navigator.findPath !== 'function')
        throw new TypeError('Invalid pet curiosity frame');
      const elapsed = Math.min(dt, 100) / 1000;
      if (distance(position, owner) > ownerRadius) { reset(); return null; }
      trackCropChanges(interests, position, owner, elapsed);
      if (glanceRemaining > 0) {
        glanceRemaining = Math.max(0, glanceRemaining - elapsed);
        if (glanceRemaining > 0) return lookBack(position, owner);
      }
      if (active) {
        const furniture = isFurniture(active.kind);
        const source = furniture ? furnitureInterests : interests;
        const interest = source.find(item => validInterest(item) && item.id === active.id &&
          (item.kind === active.kind || (isCrop(active.kind) && isCrop(item.kind))));
        if (isCrop(active.kind) && poseRemaining > 0 && !interest && !source.some(item => item?.id === active.id)) {
          stopVisit();
          glanceRemaining = .9;
          return lookBack(position, owner);
        }
        if (!interest || !goalNearOwner(active.kind, active.goal, owner, ownerRadius) || !navigator.isWalkable(active.goal) ||
            distance(interest, active.source) > 1 ||
            !clearView(navigator, poseRemaining > 0 ? position : active.goal, interest)) { stopVisit(); return null; }
        if (poseRemaining > 0) {
          poseRemaining -= elapsed;
          if (poseRemaining <= 0) { lastId = active.id; stopVisit(); return null; }
          return {phase: 'observe', goal: {...active.goal}, lookAt: {...active.source}, pose: active.pose, interestId: active.id};
        }
        active.kind = interest.kind;
        active.pose = observations.get(active.kind).pose;
        if (distance(position, active.goal) <= 5 && clearView(navigator, position, interest)) {
          poseRemaining = observations.get(active.kind).seconds + sample() * 0.8;
          return {phase: 'observe', goal: {...active.goal}, lookAt: {...active.source}, pose: active.pose, interestId: active.id};
        }
        // A pet unable to reach an interest eventually gives up without changing it.
        active.remaining -= elapsed;
        if (active.remaining <= 0) { lastId = active.id; stopVisit(); return null; }
        return {phase: 'approach', goal: {...active.goal}, pose: 'walk', interestId: active.id};
      }
      wait -= elapsed;
      const regularVisitDue = wait <= 0;
      if (!regularVisitDue && (!noticed.size || noticeAge < 1.2)) return null;
      const candidates = interests.filter(item => plantNearby(item, position, owner) &&
        (regularVisitDue || (isCrop(item.kind) && noticed.has(item.id))));
      if (regularVisitDue) {
        wait = interval + sample() * interval;
        candidates.push(...furnitureInterests.filter(item => validInterest(item) && isFurniture(item.kind) &&
          Array.isArray(item.approachPoints) && item.approachPoints.some(point => validPoint(point) &&
            distance(point, position) <= searchRadius && goalNearOwner(item.kind, point, owner, ownerRadius))));
      }
      const priority = new Set(noticed);
      if (priority.size) noticeCooldown = interval;
      noticed.clear();
      if (!candidates.length) return null;
      const first = Math.floor(sample() * candidates.length);
      const ordered = [...candidates.slice(first), ...candidates.slice(0, first)];
      const previous = ordered.findIndex(item => item.id === lastId);
      if (previous >= 0) ordered.push(...ordered.splice(previous, 1));
      if (priority.size) ordered.sort((a, b) => Number(priority.has(b.id)) - Number(priority.has(a.id)));
      // Bound the number of candidates searched in a single frame.
      for (const selected of ordered.slice(0, 4)) {
        for (const goal of approachGoals(selected, position, approachDistance)) {
          if ((isFurniture(selected.kind) && distance(goal, position) > searchRadius) ||
              !goalNearOwner(selected.kind, goal, owner, ownerRadius) || !navigator.isWalkable(goal) ||
              !clearView(navigator, goal, selected)) continue;
          if (distance(position, goal) > 5) {
            const path = navigator.findPath(position, goal);
            if (!path?.length || path.some(point => distance(point, owner) > ownerRadius)) continue;
          }
          active = {id: selected.id, kind: selected.kind, source: {x: selected.x, y: selected.y}, goal,
            pose: observations.get(selected.kind).pose, remaining: 6};
          return {phase: 'approach', goal: {...goal}, pose: 'walk', interestId: selected.id};
        }
      }
      return null;
    }
  });
}
