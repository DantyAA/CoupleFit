/** Timers use elapsed wall time; movement catches up in short collision-safe spatial steps. */
export function frameTiming(deltaSeconds) {
  const elapsed = Number.isFinite(deltaSeconds) ? Math.max(0, deltaSeconds) : 0;
  return {elapsed, movement: Math.min(0.5, elapsed)};
}
const turns = [0, Math.PI / 6, -Math.PI / 6, Math.PI / 3, -Math.PI / 3, Math.PI / 2, -Math.PI / 2];
export function integrateMovement(position, target, distanceBudget, {allowed, side = 1, stepLimit = 0.08, arrivalRadius = 0.14} = {}) {
  const point = {x: position.x, y: position.y || 0, z: position.z};
  const start = {x: point.x, z: point.z};
  let dx = target.x - point.x, dz = target.z - point.z;
  let remaining = Math.hypot(dx, dz);
  const travel = Math.max(0, Math.min(remaining, distanceBudget));
  const steps = Math.ceil(travel / stepLimit);
  const stride = steps ? travel / steps : 0;
  let heading = {x: 0, z: 0};
  for (let i = 0; i < steps && remaining > arrivalRadius; i++) {
    dx = (target.x - point.x) / remaining; dz = (target.z - point.z) / remaining;
    const amount = Math.min(stride, remaining);
    let next = null;
    // Stable turn preference avoids left/right oscillation beside a stationary companion.
    for (const turn of turns) {
      const angle = turn * side, c = Math.cos(angle), s = Math.sin(angle);
      const candidate = {x: point.x + (dx * c - dz * s) * amount, y: point.y, z: point.z + (dx * s + dz * c) * amount};
      if (!allowed || allowed(candidate)) {next = candidate; break;}
    }
    if (!next) break;
    const stepLength = Math.hypot(next.x - point.x, next.z - point.z);
    if (stepLength > 0) heading = {x: (next.x - point.x) / stepLength, z: (next.z - point.z) / stepLength};
    point.x = next.x; point.z = next.z;
    remaining = Math.hypot(target.x - point.x, target.z - point.z);
  }
  return {position: point, heading, moved: Math.hypot(point.x - start.x, point.z - start.z) > 1e-7, arrived: remaining <= arrivalRadius};
}
