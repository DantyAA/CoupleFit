const isPoint = point => point && Number.isFinite(point.x) && Number.isFinite(point.y);

/**
 * Resolve a requested landing point in world pixels. The scene supplies its allowed banks,
 * fishable water, and a line query that permits a water endpoint.
 */
export function resolveFishingCastTarget(options = {}) {
  const {origin, target, maxDistance, isBank, isFishableWater, isCastPathClear} = options ?? {};
  if (!isPoint(origin) || !isPoint(target) || !Number.isFinite(maxDistance) || maxDistance <= 0 ||
      typeof isBank !== 'function' || typeof isFishableWater !== 'function' || typeof isCastPathClear !== 'function')
    return {ok:false, reason:'invalid-input'};

  const start = Object.freeze({x:origin.x, y:origin.y});
  const landing = Object.freeze({x:target.x, y:target.y});
  if (isBank(start) !== true) return {ok:false, reason:'not-on-bank'};

  const distance = Math.hypot(landing.x - start.x, landing.y - start.y);
  if (distance > maxDistance) return {ok:false, reason:'out-of-range'};
  if (isFishableWater(landing) !== true) return {ok:false, reason:'not-fishable-water'};
  if (isCastPathClear(start, landing) !== true) return {ok:false, reason:'blocked'};
  return {ok:true, target:landing, distance};
}
