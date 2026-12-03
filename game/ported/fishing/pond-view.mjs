import {FISH} from '../../fishing-store.mjs';
import pondArt from '../../../assets/2d/fishing-pond-illustration-v1.png';
import fishArt from '../../../assets/2d/inventory-fish.webp';
import './pond-view.css';

const FISH_ENTRIES = Object.entries(FISH);
const ACTIVITY = {
  stock: '已投放一条成鱼。',
  withdraw: '已把一条成鱼放回鱼篓。',
  collect: '已把一条幼鱼放入鱼篓。'
};

/** The host supplies {pond: fishPondView(...), inventory} and applies each command atomically.
 * onAction receives {pondId, expectedRevision, command} and returns the latest snapshot.
 */
export function createFishPondPanel({onAction}) {
  const element = document.createElement('section');
  element.className = 'fish-pond-panel';
  element.setAttribute('aria-label','鱼塘管理');
  element.innerHTML = `
    <div class="fish-pond-scene">
      <img class="fish-pond-art" alt="" width="1774" height="887">
      <div class="fish-pond-identification"><img alt=""><span></span></div>
    </div>
    <div class="fish-pond-body">
      <div class="fish-pond-capacity">
        <h2>鱼塘</h2><span></span>
      </div>
      <div class="fish-pond-growth">
        <p aria-live="polite"></p>
        <label hidden>幼鱼成长 <progress value="0"></progress></label>
      </div>
      <div class="fish-pond-stock">
        <label>从鱼篓选择<select></select></label>
        <button type="button" data-pond-action="stock" aria-disabled="true">投放一条</button>
      </div>
      <div class="fish-pond-transfers">
        <button type="button" data-pond-action="withdraw" aria-disabled="true">取回一条成鱼</button>
        <button type="button" data-pond-action="collect" aria-disabled="true">领取一条幼鱼</button>
      </div>
      <p class="fish-pond-feedback" role="status" aria-atomic="true"></p>
    </div>`;
  element.querySelector('.fish-pond-art').src = pondArt;
  element.querySelector('.fish-pond-identification img').src = fishArt;
  const identification = element.querySelector('.fish-pond-identification span');
  const capacity = element.querySelector('.fish-pond-capacity span');
  const growthLabel = element.querySelector('.fish-pond-growth label');
  const growthProgress = growthLabel.querySelector('progress');
  const growthHint = element.querySelector('.fish-pond-growth p');
  const select = element.querySelector('select');
  const feedback = element.querySelector('.fish-pond-feedback');
  const stock = element.querySelector('[data-pond-action="stock"]');
  const withdraw = element.querySelector('[data-pond-action="withdraw"]');
  const collect = element.querySelector('[data-pond-action="collect"]');
  const options = new Map(FISH_ENTRIES.map(([id, {name}]) => [id,new Option(name,id)]));
  select.append(new Option('选择鱼种',''),...options.values());

  let snapshot;
  let renderVersion = 0;
  let busy = false;
  let closed = false;

  function setAvailable(button, available) {
    button.setAttribute('aria-disabled', String(!available || busy || typeof onAction !== 'function'));
  }

  function updateControls() {
    if (!snapshot) return;
    const {pond, inventory} = snapshot;
    for (const [id,{name}] of FISH_ENTRIES) {
      const option = options.get(id);
      option.textContent = `${name} · 鱼篓 ${inventory[id]} 条`;
      option.disabled = inventory[id] < 1 || (pond.species !== null && pond.species !== id);
    }
    if (select.selectedOptions[0]?.disabled) select.value = '';
    setAvailable(stock,Boolean(select.value && pond.availableSlots > 0));
    setAvailable(withdraw,pond.adults > 0);
    setAvailable(collect,Boolean(pond.readyFish));
  }

  function render(next) {
    if (closed) return;
    snapshot = next;
    renderVersion++;
    const {pond} = snapshot;
    const name = FISH[pond.species]?.name;
    identification.textContent = name ? `${name} · ${pond.adults} 条成鱼` : '鱼塘还没有鱼';
    capacity.textContent = `已用 ${pond.usedSlots} / ${pond.capacity} 格`;
    growthLabel.hidden = Boolean(pond.readyFish) || pond.adults < 2 || pond.availableSlots === 0;
    growthProgress.max = pond.growthRequired;
    growthProgress.value = pond.growthPoints;
    let guidance = '幼鱼随游戏日期成长。';
    if (pond.readyFish) guidance = `一条${FISH[pond.readyFish].name}幼鱼已可领取。`;
    else if (pond.availableSlots === 0) guidance = '鱼塘已满。取回一条成鱼可腾出位置。';
    else if (pond.adults < 2) guidance = '至少两条同种成鱼、并留有空位，才能繁育幼鱼。';
    if (growthHint.textContent !== guidance) growthHint.textContent = guidance;
    updateControls();
  }

  async function perform(button, command) {
    if (closed || !snapshot || button.getAttribute('aria-disabled') === 'true') return;
    const {id:pondId, revision:expectedRevision} = snapshot.pond;
    const version = renderVersion;
    busy = true;
    updateControls();
    feedback.textContent = '';
    try {
      const next = await onAction({pondId,expectedRevision,command});
      if (closed) return;
      // A host refresh received during the command remains authoritative.
      if (renderVersion === version) render(next);
      feedback.textContent = ACTIVITY[command.type];
    } catch (error) {
      if (!closed) feedback.textContent = error?.message || '这次鱼塘操作未完成，请再试。';
    } finally {
      busy = false;
      if (!closed) updateControls();
    }
  }

  select.addEventListener('change',updateControls);
  stock.addEventListener('click',() => perform(stock,{type:'stock',fish:select.value}));
  withdraw.addEventListener('click',() => perform(withdraw,{type:'withdraw'}));
  collect.addEventListener('click',() => perform(collect,{type:'collect'}));
  function close() {
    closed = true;
    element.remove();
  }
  return {element,render,close};
}
