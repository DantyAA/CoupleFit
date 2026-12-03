import {createFishingCastCharge} from './cast-charge.mjs';

const activationKey = key => key === ' ' || key === 'Enter';
const keyId = event => event.code || event.key;

/**
 * Bind a host's cast control. getTarget reads the currently selected world point on release.
 * Keep the legacy click-to-cast branch disabled while this binding owns the control.
 * For a touch hold, use touch-action:none on the cast control. The host owns validation,
 * the current cast phase, world geometry and the eventual write.
 */
export function bindFishingCastHold(button, {rod, getTarget, onRelease, isCurrent = () => true, now} = {}) {
  const doc = button?.ownerDocument;
  const view = doc?.defaultView;
  if (!view || ![getTarget, onRelease, isCurrent].every(fn => typeof fn === 'function') ||
      (now !== undefined && typeof now !== 'function'))
    throw new TypeError('Invalid fishing cast control');

  const charge = createFishingCastCharge(rod);
  const clock = now ?? (() => view.performance.now());
  const listeners = new view.AbortController();
  const options = {signal:listeners.signal};
  let held = null;
  let suppressPointerClick = false;
  let destroyed = false;

  const available = () => !destroyed && button.isConnected && !button.disabled && !doc.hidden && isCurrent() === true;

  function publish(result) {
    if (!result) return;
    const {x, y} = getTarget() ?? {};
    if (Number.isFinite(x) && Number.isFinite(y))
      onRelease(Object.freeze({...result, target:Object.freeze({x, y})}));
  }

  function begin(kind, id) {
    charge.dispatch({type:'start', now:clock()});
    held = {kind, id};
  }

  function finish(type) {
    if (!held) return;
    const input = held;
    held = null;
    const result = charge.dispatch({type, now:clock()});
    if (input.kind === 'pointer' && button.hasPointerCapture?.(input.id))
      button.releasePointerCapture(input.id);
    publish(result);
  }

  const cancel = () => finish('cancel');
  const release = () => finish(available() ? 'release' : 'cancel');

  button.addEventListener('pointerdown', event => {
    if (!held) suppressPointerClick = false;
    if (held || !event.isPrimary || event.button !== 0 || !available()) return;
    event.preventDefault();
    begin('pointer', event.pointerId);
    suppressPointerClick = true;
    try { button.setPointerCapture?.(event.pointerId); }
    catch { cancel(); }
  }, options);
  const ownsPointer = event => held?.kind === 'pointer' && event.pointerId === held.id;
  doc.addEventListener('pointerup', event => {
    if (ownsPointer(event)) release();
  }, {...options, capture:true});
  doc.addEventListener('pointercancel', event => {
    if (ownsPointer(event)) cancel();
  }, {...options, capture:true});
  button.addEventListener('lostpointercapture', event => {
    if (ownsPointer(event)) cancel();
  }, options);
  button.addEventListener('contextmenu', event => {
    if (held?.kind === 'pointer') event.preventDefault();
  }, options);

  button.addEventListener('keydown', event => {
    if (event.key === 'Escape' && held) {
      event.preventDefault();
      cancel();
      return;
    }
    if (!activationKey(event.key) || event.ctrlKey || event.altKey || event.metaKey || !available()) return;
    event.preventDefault();
    if (!held && !event.repeat) begin('key', keyId(event));
  }, options);
  doc.addEventListener('keyup', event => {
    if (held?.kind !== 'key' || keyId(event) !== held.id) return;
    event.preventDefault();
    release();
  }, {...options, capture:true});

  button.addEventListener('click', event => {
    const pointerClick = event.detail > 0 || Boolean(event.pointerType);
    const fromHold = pointerClick && suppressPointerClick;
    if (fromHold) suppressPointerClick = false;
    if (!fromHold && !available()) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    // A native accessibility activation without a hold uses the short-cast distance.
    if (!pointerClick && !held) {
      const time = clock();
      charge.dispatch({type:'start', now:time});
      publish(charge.dispatch({type:'release', now:time}));
    }
  }, {...options, capture:true});

  button.addEventListener('blur', cancel, options);
  view.addEventListener('blur', cancel, options);
  view.addEventListener('pagehide', cancel, options);
  doc.addEventListener('visibilitychange', () => {
    if (doc.hidden) cancel();
  }, options);

  function destroy() {
    if (destroyed) return;
    destroyed = true;
    cancel();
    listeners.abort();
  }

  return Object.freeze({state:charge.state, cancel, destroy});
}
