import fishImage from '../assets/2d/inventory-fish.webp';

/** A small presentational fishing panel. The caller owns timing, persistence,
 * opening/closing, and supplies the latest state via render().
 */
export function createFishingView({onCast, onReel, onCancel, onClose}) {
  const element = document.createElement('section');
  element.className = 'fishing-view';
  element.setAttribute('aria-label', '池塘钓鱼');

  const scene = document.createElement('div');
  scene.className = 'fishing-view__scene';
  scene.setAttribute('aria-hidden', 'true');
  scene.innerHTML = '<span class="fishing-view__reeds fishing-view__reeds--left"></span><span class="fishing-view__reeds fishing-view__reeds--right"></span><span class="fishing-view__waterline fishing-view__waterline--one"></span><span class="fishing-view__waterline fishing-view__waterline--two"></span><span class="fishing-view__float"><span></span></span>';

  const angler = document.createElement('span');
  angler.className = 'fishing-view__angler'; angler.setAttribute('aria-hidden', 'true'); scene.append(angler);
  const catchArt = document.createElement('img');
  catchArt.className = 'fishing-view__catch'; catchArt.src = fishImage; catchArt.alt = ''; catchArt.hidden = true; scene.append(catchArt);

  const body = document.createElement('div');
  body.className = 'fishing-view__body';
  const eyebrow = document.createElement('span');
  eyebrow.className = 'fishing-view__eyebrow';
  eyebrow.textContent = '池畔时光';
  const title = document.createElement('h3');
  title.className = 'fishing-view__title';
  const description = document.createElement('p');
  description.className = 'fishing-view__description';
  const status = document.createElement('div');
  status.className = 'fishing-view__status';
  status.setAttribute('role', 'status');
  status.setAttribute('aria-live', 'polite');
  status.append(title, description);

  const controls = document.createElement('div');
  controls.className = 'fishing-view__controls';
  const action = document.createElement('button');
  action.type = 'button';
  action.className = 'fishing-view__action';
  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'fishing-view__close';
  close.textContent = '离开池塘';
  close.addEventListener('click', () => onClose?.());
  close.hidden = typeof onClose !== 'function';
  controls.append(action, close);
  const cancel = document.createElement('button');
  cancel.type = 'button';
  cancel.className = 'fishing-view__cancel';
  cancel.textContent = '收起鱼竿';
  cancel.addEventListener('click', () => onCancel?.());
  body.append(eyebrow, status, controls, cancel);
  element.append(scene, body);

  let phase = 'idle';
  action.addEventListener('click', () => {
    if (phase === 'ready') onReel?.();
    else if (phase === 'idle' || phase === 'caught') onCast?.();
  });

  function render(state = {}) {
    phase = state.phase || 'idle';
    element.dataset.phase = phase;
    catchArt.hidden = phase !== 'caught';
    const copy = {
      idle: ['找一处安静的水边', '抛下鱼线，等一份小惊喜。', '抛竿'],
      waiting: ['鱼线已入水', '静静等一等，鱼儿来了会提醒你。', '等待鱼儿'],
      ready: ['鱼儿咬钩了！', '收竿看看是什么。', '收竿'],
      caught: [state.catchName ? `钓到了${state.catchName}！` : '收获了一条鱼！', '小小的池塘，也藏着惊喜。', '再抛一竿'],
      missed: ['鱼儿游走了', '别着急，下一次再试试看。', '再抛一竿'],
    }[phase] || ['池畔时光', '', '抛竿'];
    if (title.textContent !== copy[0]) title.textContent = copy[0];
    const detail = state.message || copy[1];
    if (description.textContent !== detail) description.textContent = detail;
    if (action.textContent !== copy[2]) action.textContent = copy[2];
    action.disabled = phase === 'waiting' || Boolean(state.disabled);
    cancel.hidden = typeof onCancel !== 'function' || (phase !== 'waiting' && phase !== 'ready');
    cancel.disabled = Boolean(state.disabled);
  }
  render();
  return {element, render};
}
