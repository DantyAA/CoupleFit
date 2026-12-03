const idle = Object.freeze({phase:'idle'});
const commands = new Set(['start', 'release', 'cancel']);

/** Times come from one monotonic millisecond clock. The host cancels a hold when its input is lost.
 * Only a release of an active hold returns a distance, in the same units as the supplied rod range.
 */
export function createFishingCastCharge({minDistance, maxDistance, fullChargeMs} = {}) {
  if (![minDistance, maxDistance, fullChargeMs].every(Number.isFinite) ||
      minDistance <= 0 || maxDistance < minDistance || fullChargeMs <= 0)
    throw new TypeError('Invalid fishing rod charge settings');

  let startedAt = null;
  let lastNow = 0;

  function state() {
    return startedAt === null ? idle : Object.freeze({phase:'charging', startedAt});
  }

  function dispatch({type, now} = {}) {
    if (!commands.has(type) || !Number.isFinite(now) || now < lastNow)
      throw new TypeError('Invalid fishing charge command or time');
    lastNow = now;
    if (type === 'start') {
      startedAt ??= now;
      return null;
    }

    const start = startedAt;
    startedAt = null;
    if (type === 'cancel' || start === null) return null;
    const charge = Math.min(1, (now - start) / fullChargeMs);
    return Object.freeze({charge, maxDistance:minDistance + (maxDistance - minDistance) * charge});
  }

  return Object.freeze({state, dispatch});
}
