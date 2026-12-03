const texture = 'fishing-cast-cork-float';
const floatUrl = new URL('../../../assets/2d/fishing/cork-float.webp', import.meta.url).href;
const flightMs = 420;
const rippleMs = 260;
const isPoint = point => point && Number.isFinite(point.x) && Number.isFinite(point.y);

export function preloadFishingCastSceneAssets(scene) {
  if (!scene.textures.exists(texture)) scene.load.image(texture, floatUrl);
}

/** A world-pixel presentation layer. The host supplies a verified landing point and
 * owns cancelling the cast when its panel or input intent is lost.
 */
export function createFishingCastSceneLayer(scene) {
  const events = scene.events;
  const gameEvents = scene.game?.events;
  const motion = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
  let active = null;
  let destroyed = false;

  function cancel() {
    if (!active) return;
    const {float, graphics} = active;
    active = null;
    float.destroy();
    graphics.destroy();
  }

  function launch({origin, target, depth, onLand, reducedMotion = motion?.matches ?? false} = {}) {
    if (destroyed || !isPoint(origin) || !isPoint(target) || !Number.isFinite(depth) ||
        (onLand !== undefined && typeof onLand !== 'function') || !scene.textures.exists(texture))
      return false;
    const distance = Math.hypot(target.x - origin.x, target.y - origin.y);
    if (!Number.isFinite(distance)) return false;
    cancel();
    const start = {x:origin.x, y:origin.y};
    const landing = Object.freeze({x:target.x, y:target.y});
    const first = reducedMotion ? landing : start;
    const float = scene.add.image(first.x, first.y, texture).setOrigin(.5, 1).setDepth(depth);
    float.setDisplaySize(24 * float.width / float.height, 24);
    const graphics = scene.add.graphics().setDepth(depth - .1);
    active = {
      start, landing, float, graphics, onLand, reducedMotion,
      elapsed:0, landed:false, height:Math.min(58, Math.max(22, distance * .26))
    };
    return true;
  }

  function drawRipple(cast) {
    const {graphics, landing, reducedMotion, elapsed} = cast;
    const progress = elapsed / rippleMs;
    const width = reducedMotion ? 16 : 9 + 23 * progress;
    graphics.clear().lineStyle(1, 0xf5f1ce, .85 * (1 - progress))
      .strokeEllipse(landing.x, landing.y, width, width * .43);
  }

  function update(_time, delta) {
    const cast = active;
    if (!cast || !Number.isFinite(delta) || delta <= 0) return;
    cast.elapsed += Math.min(delta, 100);
    if (cast.landed) {
      if (cast.elapsed >= rippleMs) cancel();
      else drawRipple(cast);
      return;
    }

    const {start, landing, float, graphics, height, reducedMotion} = cast;
    const progress = reducedMotion ? 1 : Math.min(1, cast.elapsed / flightMs);
    if (progress < 1) {
      const x = start.x + (landing.x - start.x) * progress;
      const y = start.y + (landing.y - start.y) * progress - 4 * height * progress * (1 - progress);
      float.setPosition(x, y);
      graphics.clear().lineStyle(1, 0x514a40, .48).lineBetween(start.x, start.y, x, y);
      return;
    }

    float.setPosition(landing.x, landing.y);
    cast.elapsed = 0;
    cast.landed = true;
    drawRipple(cast);
    cast.onLand?.(landing);
  }

  function destroy() {
    if (destroyed) return;
    destroyed = true;
    cancel();
    events.off('update', update);
    events.off('pause', cancel);
    events.off('sleep', cancel);
    events.off('shutdown', destroy);
    events.off('destroy', destroy);
    gameEvents?.off('blur', cancel);
    gameEvents?.off('hidden', cancel);
  }

  events.on('update', update);
  events.on('pause', cancel);
  events.on('sleep', cancel);
  events.once('shutdown', destroy);
  events.once('destroy', destroy);
  gameEvents?.on('blur', cancel);
  gameEvents?.on('hidden', cancel);
  return Object.freeze({launch, cancel, destroy});
}
