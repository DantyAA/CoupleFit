import {createFishingSession} from './reel-session.mjs';

const preview = document.querySelector('.pond-preview');
const title = document.querySelector('#phase-title');
const hint = document.querySelector('#phase-hint');
const action = document.querySelector('#action');
const cancel = document.querySelector('#cancel');
const line = document.querySelector('.cast-line');
const catchArt = document.querySelector('.catch');
const meters = document.querySelector('.fight-meters');
const progress = document.querySelector('#progress');
const tension = document.querySelector('#tension');

const PHASE_COPY = {
  ready: ['鱼竿已就绪', '抛竿后留意浮标，鱼咬钩时及时提竿。', '抛竿'],
  waiting: ['等鱼靠近', '浮标还在水面上。', '等待咬钩'],
  bite: ['鱼咬钩了！', '现在提竿。', '提竿'],
  reeling: ['稳稳收线', '按住拉近鱼儿，张力高时松手，等鱼线放松再继续。', '按住收线'],
  caught: ['钓到一条鱼！', '可以再抛一竿。', '再次抛竿'],
  escaped: ['鱼游走了', '可以再试一竿。', '再次抛竿'],
  cancelled: ['鱼竿已收起', '随时可以再抛竿。', '再次抛竿']
};
const ESCAPE_HINT = {
  'missed-bite': '鱼儿松开了鱼钩。下次浮标下沉时及时提竿。',
  'line-snapped': '鱼线绷断了。张力升高时可以先松手。',
  'fight-timeout': '鱼儿挣脱了。张力回落后可以继续收线。',
  interrupted: '收线中断了，可以重新抛竿。'
};

const session = createFishingSession();
let renderedPhase;
let frame = null;
let heldPointer = null;
let heldKey = null;
let skipPointerClick = false;

function isActive(phase) {
  return phase === 'waiting' || phase === 'bite' || phase === 'reeling';
}

function render(snapshot) {
  const {phase, reeling, reason} = snapshot;
  if (renderedPhase !== phase) {
    const [heading, help, control] = PHASE_COPY[phase];
    renderedPhase = phase;
    preview.dataset.phase = phase;
    title.textContent = heading;
    hint.textContent = phase === 'escaped' ? ESCAPE_HINT[reason] ?? help : help;
    action.textContent = control;
    action.setAttribute('aria-disabled', phase === 'waiting');
    line.hidden = !isActive(phase);
    cancel.hidden = !isActive(phase);
    catchArt.hidden = phase !== 'caught';
    meters.hidden = phase !== 'reeling';
  }
  preview.toggleAttribute('data-holding', reeling);
  if (phase === 'reeling') {
    progress.value = snapshot.progress;
    tension.value = snapshot.tension;
  }
  if (isActive(phase)) {
    line.style.setProperty('--line-length', `${36 - 18 * snapshot.progress}%`);
  }
}

function send(type) {
  const snapshot = session.dispatch({type, now: performance.now()});
  render(snapshot);
  if (isActive(snapshot.phase)) {
    frame ??= requestAnimationFrame(tick);
  } else if (frame !== null) {
    cancelAnimationFrame(frame);
    frame = null;
  }
}

function tick() {
  frame = null;
  send('tick');
}

function interrupt() {
  const pointer = heldPointer;
  heldPointer = null;
  heldKey = null;
  if (pointer !== null && action.hasPointerCapture(pointer)) action.releasePointerCapture(pointer);
  if (isActive(session.state().phase)) send('cancel');
}

action.addEventListener('click', event => {
  if (skipPointerClick && event.detail > 0) {
    skipPointerClick = false;
    return;
  }
  if (document.hidden) return;
  const {phase, reeling} = session.state();
  if (phase === 'waiting') return;
  if (phase === 'bite') {
    send('hook');
  } else if (phase === 'reeling') {
    // Assistive technologies may activate the button without a held key or pointer.
    if (event.detail === 0 && heldPointer === null && heldKey === null) send(reeling ? 'reel-stop' : 'reel-start');
  } else {
    if (phase !== 'ready') send('reset');
    send('cast');
  }
});

action.addEventListener('pointerdown', event => {
  if (!event.isPrimary || event.button !== 0 || heldPointer !== null) return;
  skipPointerClick = false;
  if (session.state().phase !== 'reeling' || heldKey !== null) return;
  heldPointer = event.pointerId;
  skipPointerClick = true;
  action.setPointerCapture(event.pointerId);
  send('reel-start');
});

action.addEventListener('pointerup', event => {
  if (event.pointerId !== heldPointer) return;
  heldPointer = null;
  if (session.state().phase === 'reeling') send('reel-stop');
});

for (const type of ['pointercancel', 'lostpointercapture']) {
  action.addEventListener(type, event => {
    if (event.pointerId === heldPointer) interrupt();
  });
}

action.addEventListener('keydown', event => {
  if (event.key !== ' ' && event.key !== 'Enter') return;
  if (event.repeat || session.state().phase === 'reeling') event.preventDefault();
  if (event.repeat || session.state().phase !== 'reeling' || heldPointer !== null || heldKey !== null) return;
  heldKey = event.key;
  send('reel-start');
});

document.addEventListener('keyup', event => {
  if (event.key !== heldKey) return;
  event.preventDefault();
  heldKey = null;
  if (session.state().phase === 'reeling') send('reel-stop');
});

document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && isActive(session.state().phase)) {
    event.preventDefault();
    interrupt();
    action.focus();
  }
});

cancel.addEventListener('click', () => {
  interrupt();
  action.focus();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) interrupt();
});
window.addEventListener('blur', interrupt);
window.addEventListener('pagehide', interrupt);

render(session.state());
action.disabled = false;
