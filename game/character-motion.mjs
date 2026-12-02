/** Derive the walking pose from real world displacement, not just input.
 * The short grace period avoids flicker on frames without a physics step.
 */
export function createCharacterMotion({stationaryGraceMs = 90} = {}) {
  let previous = null, stillMs = 0, facingLeft = false;
  return {
    reset(position) { previous = position ? {...position} : null; stillMs = 0; },
    update({position, movingIntent, delta}) {
      const dx = previous ? position.x - previous.x : 0;
      const dy = previous ? position.y - previous.y : 0;
      previous = {...position};
      const moved = Math.hypot(dx, dy) > 0.05;
      if (movingIntent && moved && Math.abs(dx) > 0.05) facingLeft = dx < 0;
      stillMs = moved ? 0 : stillMs + Math.max(0, Math.min(delta || 0, 100));
      return {walking: Boolean(movingIntent && (moved || stillMs < stationaryGraceMs)), facingLeft};
    },
    face(left) { facingLeft = Boolean(left); }
  };
}
