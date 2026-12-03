import {createPetFarmCuriosity} from './pet-farm-curiosity.mjs';
import {getFurniturePetInterests} from './furniture-collision.mjs';

/** Navigation-only companion following. Positions are navigation centres in
 * world pixels, not sprite top-lefts. The scene owns rendering and animation.
 * No timers or persistent data are created by this controller. */
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const validPoint = p => p && Number.isFinite(p.x) && Number.isFinite(p.y);
const emptyFarmInterests = Object.freeze([]);

export function createCompanionFollow({speed = 105, stopDistance = 85, resumeDistance = 115,
  targetMovement = 36, replanMs = 650, retryMs = 1800, autonomous = false, farmCuriosity = false, rng = Math.random} = {}) {
  if (![speed, stopDistance, resumeDistance, targetMovement, replanMs, retryMs].every(Number.isFinite) ||
      speed <= 0 || stopDistance <= 0 || resumeDistance <= stopDistance || targetMovement <= 0 || replanMs <= 0 || retryMs < replanMs)
    throw new TypeError('Invalid companion follow options');
  if (typeof autonomous !== 'boolean' || typeof farmCuriosity !== 'boolean' || typeof rng !== 'function') throw new TypeError('Invalid companion autonomy options');
  let navigator, route = [], lastLeader, lastPlan = -Infinity, following = false, blocked = false, travelSpeed = 0;
  let curiosityRoute = [], curiosityDelay = 2, curiositySpeed = 0;
  let watchedLeader = null, lookRemaining = 0;
  function resetExploration() {
    curiosityRoute = []; curiositySpeed = 0;
    watchedLeader = null; lookRemaining = 0;
  }
  const farm = farmCuriosity ? createPetFarmCuriosity({rng, ownerRadius: resumeDistance}) : null;
  let farmRoute = [], farmGoal = null, farmSpeed = 0;
  function resetFarm() { farm?.reset(); farmRoute = []; farmGoal = null; farmSpeed = 0; }

  function visitFarm(position, leader, delta, nav, interests, furnitureInterests) {
    const intent = farm.update({
      dt:delta, position, owner:leader, interests:interests ?? emptyFarmInterests, navigator:nav,
      furnitureInterests:furnitureInterests ?? getFurniturePetInterests(nav),
    });
    if (!intent) { farmRoute = []; farmGoal = null; farmSpeed = 0; return null; }
    if (intent.phase === 'observe') {
      farmRoute = []; farmGoal = null; farmSpeed = 0;
      return {position:{...position}, moving:false, blocked:false, exploring:true, farmPose:intent.pose, interestId:intent.interestId, lookAt:intent.lookAt};
    }
    if (!farmGoal || distance(farmGoal, intent.goal) > 1) {
      farmGoal = {...intent.goal};
      farmRoute = (nav.findPath(position, farmGoal) || []).map(p => ({...p}));
    }
    const current = {...position}, dt = Math.min(delta, 100) / 1000;
    // Ease into the approach and slow down near the plant.
    const lastDistance = farmRoute.length === 1 ? distance(current, farmRoute[0]) : Infinity;
    const desiredSpeed = Math.min(speed * 0.4, Math.max(12, lastDistance * 2.5));
    farmSpeed = Math.min(desiredSpeed, farmSpeed + speed * dt);
    let remaining = farmSpeed * dt;
    while (farmRoute.length && remaining > 0) {
      const next = farmRoute[0];
      if (!nav.segmentClear(current, next) || distance(next, leader) > resumeDistance) { resetFarm(); return null; }
      const d = distance(current, next);
      if (d < 0.001) { farmRoute.shift(); continue; }
      const step = Math.min(d, remaining);
      current.x += (next.x - current.x) * step / d;
      current.y += (next.y - current.y) * step / d;
      remaining -= step;
      if (step === d) farmRoute.shift();
    }
    return {position:current, moving:distance(current, position) > 0.001, blocked:false,
      exploring:true, farmPose:intent.pose, interestId:intent.interestId};
  }

  // An optional, short exploration while the owner is nearby. The same
  // navigator and collision checks used for following also protect this path.
  // Timers use capped frame time so a background tab cannot fast-forward it.
  function explore(position, leader, delta, nav) {
    const dt = Math.min(delta, 100) / 1000;
    if (!watchedLeader) watchedLeader = {...leader};
    if (distance(leader, watchedLeader) >= 12) {
      resetExploration();
      watchedLeader = {...leader};
      lookRemaining = 1.1;
      curiosityDelay = Math.max(curiosityDelay, 2);
    }
    if (lookRemaining > 0) {
      lookRemaining -= dt;
      return {position, moving:false, blocked:false, lookAt:{...leader}};
    }
    if (!curiosityRoute.length) {
      curiosityDelay -= dt;
      if (curiosityDelay > 0) return null;
      const sample = () => {
        const value = rng();
        if (!Number.isFinite(value) || value < 0 || value >= 1) throw new TypeError('rng must return a number in [0, 1)');
        return value;
      };
      curiosityDelay = 4 + sample() * 7;
      const angle = sample() * Math.PI * 2;
      const radius = Math.min(stopDistance * 0.42, 30) * (0.5 + sample() * 0.5);
      const goal = {x: position.x + Math.cos(angle) * radius, y: position.y + Math.sin(angle) * radius};
      if (distance(goal, leader) >= resumeDistance * 0.8 || !nav.isWalkable(goal)) return null;
      const found = nav.findPath(position, goal);
      if (!found?.length) return null;
      curiosityRoute = found.map(p => ({...p}));
    }
    const current = {...position};
    const lastDistance = curiosityRoute.length === 1 ? distance(position, curiosityRoute[0]) : Infinity;
    const desiredSpeed = Math.min(speed * 0.32, Math.max(10, lastDistance * 3));
    curiositySpeed = Math.min(desiredSpeed, curiositySpeed + speed * dt);
    let amount = curiositySpeed * dt;
    while (curiosityRoute.length && amount > 0) {
      const next = curiosityRoute[0];
      if (!nav.segmentClear(current, next) || distance(next, leader) >= resumeDistance) {
        resetExploration(); break;
      }
      const d = distance(current, next);
      if (d < 0.001) { curiosityRoute.shift(); continue; }
      const step = Math.min(d, amount);
      current.x += (next.x - current.x) * step / d;
      current.y += (next.y - current.y) * step / d;
      amount -= step;
      if (step === d) curiosityRoute.shift();
    }
    const moving = distance(current, position) > 0.001;
    if (!curiosityRoute.length) {
      curiositySpeed = 0;
      if (moving) lookRemaining = 1.4;
    }
    return {position: current, moving, blocked: false, exploring: true};
  }

  function plan(nav, position, leader, now) {
    lastPlan = now;
    lastLeader = {...leader};
    route = [];
    // Start on the follower's side of the leader; try neighbouring positions
    // if that spot is obstructed. This avoids aiming inside the player.
    const angle = Math.atan2(position.y - leader.y, position.x - leader.x);
    for (const offset of [0, 1, -1, 2, -2, 3, -3, 4]) {
      const a = angle + offset * Math.PI / 4;
      const goal = {x:leader.x + Math.cos(a) * stopDistance, y:leader.y + Math.sin(a) * stopDistance};
      if (!nav.isWalkable(goal)) continue;
      const candidate = nav.findPath(position, goal);
      if (candidate?.length) { route = candidate.map(p => ({...p})); break; }
    }
    blocked = !route.length;
  }

  function update({position, leader, now, delta, navigator: nav, farmInterests, furnitureInterests}) {
    if (!validPoint(position) || !validPoint(leader) || !Number.isFinite(now) || !Number.isFinite(delta) || delta < 0 ||
        !nav || typeof nav.isWalkable !== 'function' || typeof nav.segmentClear !== 'function' || typeof nav.findPath !== 'function')
      throw new TypeError('Invalid companion follow input');
    const current = {...position};
    if (farmInterests !== undefined && !Array.isArray(farmInterests)) throw new TypeError('Invalid farm interests');
    if (furnitureInterests !== undefined && !Array.isArray(furnitureInterests)) throw new TypeError('Invalid furniture interests');
    if (navigator !== nav) { navigator = nav; route = []; resetExploration(); lastPlan = -Infinity; lastLeader = undefined; blocked = false; resetFarm(); }
    if (!nav.isWalkable(current)) {
      route = []; resetExploration(); blocked = true; travelSpeed = 0; resetFarm();
      const exit = nav.findClearanceExit?.(current);
      if (exit) {
        const d=distance(current,exit), step=Math.min(d,45*Math.min(delta,100)/1000);
        if (step>0) {
          current.x+=(exit.x-current.x)*step/d;current.y+=(exit.y-current.y)*step/d;
          return {position:current,moving:true,blocked:true};
        }
      }
      return {position:current, moving:false, blocked:true};
    }
    const separation = distance(current, leader);
    if (separation <= stopDistance || (!following && separation <= resumeDistance)) {
      following = false; route = []; blocked = false; travelSpeed = 0;
      if (farm && (farmInterests !== undefined || furnitureInterests !== undefined)) {
        const visit = visitFarm(current, leader, delta, nav, farmInterests, furnitureInterests);
        if (visit) { resetExploration(); return visit; }
      } else if (farm) resetFarm();
      if (autonomous) {
        const exploration = explore(current, leader, delta, nav);
        if (exploration) return exploration;
      }
      return {position:current, moving:false, blocked:false};
    }
    resetExploration(); resetFarm();
    following = true;
    const elapsed = now - lastPlan;
    if (elapsed < 0) { route = []; lastPlan = -Infinity; }
    const due = now - lastPlan;
    const shifted = !lastLeader || distance(leader, lastLeader) >= targetMovement;
    if ((shifted && due >= replanMs) || (!route.length && due >= (blocked ? retryMs : replanMs)))
      plan(nav, current, leader, now);
    // The navigator can be refreshed while walking; never traverse even one
    // frame of an invalid segment. Limit long background-tab deltas.
    const elapsedSeconds = Math.min(delta, 100) / 1000;
    // Ease in from rest and slow down on the final path segment. Keep a small
    // minimum speed so that rounding cannot strand the companion near a goal.
    const lastDistance = route.length === 1 ? distance(current, route[0]) : Infinity;
    const desiredSpeed = Math.min(speed, Math.max(25, lastDistance * 3));
    travelSpeed = Math.min(desiredSpeed, travelSpeed + speed * 3 * elapsedSeconds);
    let remaining = travelSpeed * elapsedSeconds;
    while (route.length && remaining > 0) {
      const next = route[0];
      if (!nav.segmentClear(current, next)) { route = []; blocked = true; travelSpeed = 0; break; }
      const d = distance(current, next);
      if (d < 0.001) { route.shift(); continue; }
      let amount = Math.min(d, remaining);
      // A route can be stale when the leader moves between replans. Stop at
      // their personal-space circle instead of stepping through the leader.
      const ux = (next.x - current.x) / d, uy = (next.y - current.y) / d;
      const rx = current.x - leader.x, ry = current.y - leader.y;
      const projection = rx * ux + ry * uy;
      const discriminant = projection * projection - (rx * rx + ry * ry - stopDistance * stopDistance);
      if (projection < 0 && discriminant >= 0) {
        const entry = -projection - Math.sqrt(discriminant);
        if (entry >= 0 && entry < amount) amount = entry;
      }
      current.x += (next.x - current.x) * amount / d;
      current.y += (next.y - current.y) * amount / d;
      remaining -= amount;
      if (amount === d) route.shift();
      else if (amount < 0.001) { route = []; travelSpeed = 0; break; }
    }
    if (!route.length && distance(current, position) <= 0.001) travelSpeed = 0;
    return {position:current, moving:distance(current, position) > 0.001, blocked};
  }
  return {update};
}
