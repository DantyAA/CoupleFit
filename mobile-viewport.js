// WebKit can allow pinch gestures despite the viewport scale limits.
document.addEventListener('gesturestart', event => event.preventDefault(), { passive: false });
