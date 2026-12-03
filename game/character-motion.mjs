/** Derive the walking pose from real world displacement, not just input.
 * The short grace period avoids flicker on frames without a physics step.
 */
export function createCharacterMotion({stationaryGraceMs = 90} = {}) {
  let previous = null, stillMs = 0, facingLeft = false, walking = false, speed = 0, direction = 'front';
  let candidateDirection = null, candidateMs = 0, diagonalMs = 0;
  return {
    reset(position, {preserveDirection = false} = {}) { previous = position ? {...position} : null; stillMs = 0; walking = false; speed = 0; candidateDirection = null; candidateMs = 0; diagonalMs = 0; if (!preserveDirection) direction = 'front'; },
    update({position, movingIntent, delta}) {
      const dx = previous ? position.x - previous.x : 0;
      const dy = previous ? position.y - previous.y : 0;
      previous = {...position};
      const moved = Math.hypot(dx, dy) > 0.05;
      // Smooth physics-step jitter without mistaking a teleport or background-tab
      // resume for an extremely fast stride.
      const elapsed = Number.isFinite(delta) ? Math.max(0, delta) : 0;
      const dt = Math.min(elapsed, 100);
      if (movingIntent && moved && dt > 0) {
        // Use the actual frame duration for velocity: clamping the divisor
        // makes a slow frame look faster and causes a visible stride surge.
        const measured = Math.min(175, Math.hypot(dx, dy) * 1000 / elapsed);
        speed += (measured - speed) * (1 - Math.exp(-dt / 100));
      }
      if (movingIntent && moved) {
        // Use a small dead band between diagonal directions to avoid flicker
        // when pathfinding or physics alternate by a fraction of a pixel.
        let next = direction;
        if (dy < -0.05 && -dy > Math.abs(dx) * 1.2) next = 'back';
        else if (dy > 0.05 && dy > Math.abs(dx) * 1.2) next = 'front';
        else if (Math.abs(dx) > Math.abs(dy) * 1.2) next = 'side';
        // Strong, deliberate turns should respond immediately. Near a diagonal,
        // require a short sustained change so physics jitter cannot alternate
        // between front and side sprites every frame.
        const dominant = Math.max(Math.abs(dx), Math.abs(dy));
        const minor = Math.min(Math.abs(dx), Math.abs(dy));
        // A sustained near-45° path needs a deterministic view, independent of
        // which key was pressed first. Brief crossings retain the current pose.
        if (dominant > 0 && dominant - minor <= dominant * 0.08) {
          diagonalMs += dt;
          if (diagonalMs >= 160) next = dy < 0 ? 'back' : 'front';
        } else diagonalMs = 0;
        if (next === direction) { candidateDirection = null; candidateMs = 0; }
        else if (!walking || dominant > minor * 2.5) { direction = next; candidateDirection = null; candidateMs = 0; }
        else {
          if (candidateDirection !== next) { candidateDirection = next; candidateMs = 0; }
          candidateMs += dt;
          if (candidateMs >= 80) { direction = next; candidateDirection = null; candidateMs = 0; }
        }
        // Do not let tiny horizontal navigation corrections change the side
        // facing while the character is primarily travelling vertically.
        if (Math.abs(dx) > 0.05 && Math.abs(dx) > Math.abs(dy) * 1.2) facingLeft = dx < 0;
      }
      if (!movingIntent) {
        walking = false;
        stillMs = 0;
        speed = 0;
        candidateDirection = null;
        candidateMs = 0;
        diagonalMs = 0;
      } else if (moved) {
        walking = true;
        stillMs = 0;
      } else if (walking) {
        stillMs += Math.max(0, Math.min(delta || 0, 100));
        if (stillMs >= stationaryGraceMs) { walking = false; speed = 0; diagonalMs = 0; }
      }
      return {walking, facingLeft, speed, direction};
    },
    face(left) { facingLeft = Boolean(left); direction = 'side'; candidateDirection = null; candidateMs = 0; diagonalMs = 0; },
    pose() { return {direction, facingLeft}; }
  };
}

/** Keep the stride phase when a walking character changes direction. */
export function playWalkDirection(sprite, key) {
  const animation = sprite.anims;
  if (animation.currentAnim?.key === key && animation.isPlaying) return;
  const wasWalking = animation.isPlaying && animation.currentAnim?.key?.startsWith('walk-');
  const progress = wasWalking ? animation.getProgress() : 0;
  sprite.play(key, true);
  if (wasWalking && Number.isFinite(progress)) animation.setProgress(progress);
}

/** Match the stride to actual travel, including slow approaches to a target. */
export function strideTimeScale(speed, fullSpeed) {
  if (!Number.isFinite(speed) || !Number.isFinite(fullSpeed) || fullSpeed <= 0) return 0;
  return Math.max(0.15, Math.min(1, speed / fullSpeed));
}

/** Ease changes of direction while a control is held; releasing stops at once. */
export function steerManualVelocity(current, input, delta, speed = 175) {
  const length = Math.hypot(input.x, input.y);
  if (!length) return {x: 0, y: 0};
  const desired = {x: input.x / length * speed, y: input.y / length * speed};
  const dx = desired.x - current.x, dy = desired.y - current.y;
  const distance = Math.hypot(dx, dy);
  // Reversals decelerate faster than ordinary acceleration so the character
  // does not continue sliding in the old direction after a deliberate turn.
  const reversing = current.x * desired.x + current.y * desired.y < 0;
  const elapsed = Number.isFinite(delta) ? Math.max(0, delta) : 0;
  // Handle ordinary low frame rates using elapsed time; cap long background
  // resumes separately so a suspended tab cannot trigger a sudden large step.
  const frameMs = Math.min(elapsed, elapsed > 250 ? 50 : 100);
  const step = (reversing ? 2200 : 1400) * frameMs / 1000;
  if (!distance || distance <= step) return desired;
  return {x: current.x + dx / distance * step, y: current.y + dy / distance * step};
}

/** Slow near path waypoints to reduce overshoot on irregular frame intervals. */
export function navigationApproachSpeed(distance, maximum) {
  if (!Number.isFinite(distance) || distance < 0 || !Number.isFinite(maximum) || maximum < 0) throw new TypeError('Invalid navigation speed');
  return Math.min(maximum, distance * 4);
}
