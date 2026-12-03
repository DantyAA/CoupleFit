const STROKE_DISTANCE = 28;
const HORIZONTAL_RATIO = 1.5;

export function enablePetStroke(portrait,onPet) {
  let gesture = null;
  let suppressClick = false;

  function clearGesture() {
    const current = gesture;
    gesture = null;
    portrait.removeAttribute('data-pet-stroking');
    if (current?.captured && portrait.hasPointerCapture(current.id)) {
      portrait.releasePointerCapture(current.id);
    }
  }

  function cancelStroke() {
    clearGesture();
    suppressClick = true;
  }

  function onPointerDown(event) {
    if (gesture) {
      cancelStroke();
      return;
    }
    suppressClick = false;
    if (!event.isPrimary || event.button !== 0 || portrait.disabled || !portrait.contains(event.target)) return;
    gesture = {id:event.pointerId,x:event.clientX,y:event.clientY,engaged:false,captured:false};
  }

  function isHorizontal(event,current) {
    const dx = Math.abs(event.clientX-current.x);
    const dy = Math.abs(event.clientY-current.y);
    return dx >= STROKE_DISTANCE && dx >= HORIZONTAL_RATIO*dy;
  }

  function onPointerMove(event) {
    if (gesture?.id !== event.pointerId) return;
    const dx = Math.abs(event.clientX-gesture.x);
    const dy = Math.abs(event.clientY-gesture.y);
    if (dy >= STROKE_DISTANCE && dy > dx) {
      cancelStroke();
      return;
    }
    const valid = isHorizontal(event,gesture);
    if (valid && !gesture.engaged) {
      gesture.engaged = true;
      try {
        portrait.setPointerCapture(event.pointerId);
        gesture.captured = true;
      } catch {/* Document listeners also cover input without pointer capture. */}
    }
    portrait.toggleAttribute('data-pet-stroking',valid);
  }

  function onPointerUp(event) {
    if (gesture?.id !== event.pointerId) return;
    if (!gesture.engaged) {
      clearGesture();
      return;
    }
    const accepted = isHorizontal(event,gesture) && !portrait.disabled;
    cancelStroke();
    if (accepted) onPet();
  }

  function onPointerCancel(event) {
    if (gesture?.id === event.pointerId) cancelStroke();
  }

  function onLostCapture(event) {
    if (gesture?.captured && gesture.id === event.pointerId && !portrait.hasPointerCapture(event.pointerId)) {
      cancelStroke();
    }
  }

  function onClick(event) {
    if (suppressClick && event.detail > 0) {
      suppressClick = false;
      return;
    }
    onPet();
  }

  const pointerListeners = {
    pointerdown:onPointerDown,
    pointermove:onPointerMove,
    pointerup:onPointerUp,
    pointercancel:onPointerCancel,
  };
  for (const [type,listener] of Object.entries(pointerListeners)) {
    document.addEventListener(type,listener,{capture:true,passive:true});
  }
  portrait.addEventListener('lostpointercapture',onLostCapture);
  portrait.addEventListener('click',onClick);

  return function dispose() {
    for (const [type,listener] of Object.entries(pointerListeners)) {
      document.removeEventListener(type,listener,true);
    }
    portrait.removeEventListener('lostpointercapture',onLostCapture);
    portrait.removeEventListener('click',onClick);
    clearGesture();
  };
}
