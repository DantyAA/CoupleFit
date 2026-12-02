/** Derive the walking pose from real world displacement, not just input.
 * The short grace period avoids flicker on frames without a physics step.
 */
export function createCharacterMotion({stationaryGraceMs = 90} = {}) {
  let previous = null, stillMs = 0, facingLeft = false, walking = false, speed = 0;
  return {
    reset(position) { previous = position ? {...position} : null; stillMs = 0; walking = false; speed = 0; },
    update({position, movingIntent, delta}) {
      const dx = previous ? position.x - previous.x : 0;
      const dy = previous ? position.y - previous.y : 0;
      previous = {...position};
      const moved = Math.hypot(dx, dy) > 0.05;
      // Smooth physics-step jitter without mistaking a teleport or background-tab
      // resume for an extremely fast stride.
      const dt = Math.max(0, Math.min(delta || 0, 100));
      if (movingIntent && moved && dt > 0) {
        const measured = Math.min(175, Math.hypot(dx, dy) * 1000 / dt);
        speed += (measured - speed) * (1 - Math.exp(-dt / 100));
      }
      if (movingIntent && moved && Math.abs(dx) > 0.05) facingLeft = dx < 0;
      if (!movingIntent) {
        walking = false;
        stillMs = 0;
        speed = 0;
      } else if (moved) {
        walking = true;
        stillMs = 0;
      } else if (walking) {
        stillMs += Math.max(0, Math.min(delta || 0, 100));
        if (stillMs >= stationaryGraceMs) { walking = false; speed = 0; }
      }
      return {walking, facingLeft, speed};
    },
    face(left) { facingLeft = Boolean(left); }
  };
}
