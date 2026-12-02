/** Babylon hardwareScalingLevel is CSS pixels / render pixels, the inverse of DPR. */
export function resolveRenderPixelRatio(devicePixelRatio = 1, cap = 2) {
  const density = Number.isFinite(devicePixelRatio) && devicePixelRatio > 0 ? devicePixelRatio : 1;
  const limit = Number.isFinite(cap) && cap >= 1 ? cap : 2;
  return Math.max(1, Math.min(density, limit));
}
function displaySize(canvas) {
  const rect = canvas.getBoundingClientRect?.();
  return {width: Math.max(0, rect?.width ?? canvas.clientWidth ?? 0), height: Math.max(0, rect?.height ?? canvas.clientHeight ?? 0)};
}
export function getRenderViewport(engine, canvas) {
  const css = displaySize(canvas);
  return {cssWidth: css.width, cssHeight: css.height,
    renderWidth: engine.getRenderWidth(true), renderHeight: engine.getRenderHeight(true),
    devicePixelRatio: globalThis.devicePixelRatio || 1,
    targetPixelRatio: 1 / engine.getHardwareScalingLevel()};
}
export function applyRenderQuality(engine, canvas, {devicePixelRatio = globalThis.devicePixelRatio || 1, pixelRatioCap = 2} = {}) {
  const ratio = resolveRenderPixelRatio(devicePixelRatio, pixelRatioCap);
  engine.setHardwareScalingLevel(1 / ratio);
  engine.resize();
  const css = displaySize(canvas);
  // Engine.resize can truncate fractional CSS sizes; ceil keeps the promised density.
  const width = Math.max(1, Math.ceil(css.width * ratio));
  const height = Math.max(1, Math.ceil(css.height * ratio));
  if (engine.getRenderWidth(true) !== width || engine.getRenderHeight(true) !== height) engine.setSize(width, height);
  return getRenderViewport(engine, canvas);
}
