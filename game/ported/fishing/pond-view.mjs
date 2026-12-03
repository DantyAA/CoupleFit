import {FISH} from '../../fishing-store.mjs';
import pondArt from '../../../assets/2d/fishing-pond-illustration-v1.png';
import fishArt from '../../../assets/2d/inventory-fish.webp';
import {createPondManagementControls} from './pond-management-controls.mjs';
import './pond-view.css';

const FISH_ENTRIES = Object.entries(FISH);
const ACTIVITY = {
  stock: '已投放一条成鱼。',
  withdraw: '已把一条成鱼放回鱼篓。',
  collect: '已把一条幼鱼放入鱼篓。'
};

/** The host applies each command atomically and supplies the saved readback.
 * Fish-only hosts supply {pond, inventory}. If onManage is present, both callbacks
 * also return {facilityRevision, inventoryRevision, habitat, production}; use null
 * to represent an unavailable management feature. Close cancels an outstanding action.
 */
export function createFishPondPanel({onAction, onManage}) {
  const hasManagement = typeof onManage === 'function';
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
  let management;
  let renderVersion = 0;
  let busy = false;
  let closed = false;
  const lifetime = new AbortController();

  function managementView(value) {
    return {...value, pondId: value.pond.id, pondRevision: value.pond.revision};
  }

  function ensureReadback(value, pondId) {
    if (value?.pond?.id !== pondId || !value.inventory || (hasManagement &&
        (![value.pond.revision, value.facilityRevision, value.inventoryRevision]
          .every(revision => Number.isSafeInteger(revision) && revision >= 0)
          || value.habitat === undefined || value.production === undefined))) {
      throw new Error('无法确认操作已保存，请重新打开鱼塘核对。');
    }
  }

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
    collect.hidden=Boolean(pond.sourceLifecycle);
    setAvailable(collect,Boolean(pond.readyFish));
  }

  function render(next) {
    if (closed) return;
    if (snapshot && next?.pond?.id !== snapshot.pond.id) return;
    snapshot = next;
    renderVersion++;
    const {pond} = snapshot;
    const name = FISH[pond.species]?.name;
    identification.textContent = name ? `${name} · ${pond.adults} 条成鱼` : '鱼塘还没有鱼';
    capacity.textContent = `已用 ${pond.usedSlots} / ${pond.capacity} 格`;
    growthLabel.hidden = pond.sourceLifecycle || Boolean(pond.readyFish) || pond.adults < (pond.sourceLifecycle?1:2) || pond.availableSlots === 0;
    growthProgress.max = pond.growthRequired;
    growthProgress.value = pond.growthPoints;
    let guidance = pond.sourceLifecycle?'一条成鱼即可繁殖，每3个游戏日直接增加一条成鱼。未领取产物可能在次日被新产物替换。':'幼鱼随游戏日期成长。';
    if (pond.readyFish) guidance = `一条${FISH[pond.readyFish].name}幼鱼已可领取。`;
    else if (pond.availableSlots === 0) guidance = '鱼塘已满。取回一条成鱼可腾出位置。';
    else if (pond.adults < (pond.sourceLifecycle?1:2)) guidance = pond.sourceLifecycle?(pond.species?'成鱼已取回，鱼种仍保留；可继续投入同种鱼，或清塘后换鱼。':'放入一条成鱼并留有空位，即可自行繁殖。'):'至少两条同种成鱼、并留有空位，才能繁育幼鱼。';
    if (growthHint.textContent !== guidance) growthHint.textContent = guidance;
    if (hasManagement) {
      if (!management) {
        const manage = async request => {
          const saved = await onManage(request);
          ensureReadback(saved, request.pondId);
          return managementView(saved);
        };
        management = createPondManagementControls({
          pondId: pond.id,
          onConfirmUpgrade: manage,
          onContribute: manage,
          onClearPond: manage,
          onCollectProduce: manage,
          onSaved: render,
          onPendingChange(value) {
            busy = value;
            if (closed) return;
            if (value) feedback.textContent = '';
            updateControls();
          },
        });
        feedback.before(management.element);
      }
      management.render(managementView(next));
    }
    updateControls();
  }

  async function perform(button, command) {
    if (closed || busy || !snapshot || button.getAttribute('aria-disabled') === 'true') return;
    const {id:pondId, revision:expectedRevision} = snapshot.pond;
    const {facilityRevision, inventoryRevision, habitat} = snapshot;
    const version = renderVersion;
    busy = true;
    management?.setBlocked(true);
    updateControls();
    feedback.textContent = '';
    try {
      const next = await onAction({
        pondId, expectedRevision, command, signal: lifetime.signal,
        ...(management && {expectedFacilityRevision: facilityRevision,
          expectedInventoryRevision: inventoryRevision, expectedHabitatRevision: habitat?.revision}),
      });
      // A host refresh received during the command remains authoritative.
      if (closed || renderVersion !== version) return;
      ensureReadback(next, pondId);
      if (management && (next.pond.revision <= expectedRevision || next.inventoryRevision <= inventoryRevision
          || next.facilityRevision < facilityRevision)) throw new Error('鱼塘保存结果已过期，请重新查看。');
      render(next);
      feedback.textContent = ACTIVITY[command.type];
    } catch (error) {
      if (!closed && renderVersion === version) feedback.textContent = error?.message || '这次鱼塘操作未完成，请再试。';
    } finally {
      busy = false;
      management?.setBlocked(false);
      if (!closed) updateControls();
    }
  }

  select.addEventListener('change',updateControls);
  stock.addEventListener('click',() => perform(stock,{type:'stock',fish:select.value}));
  withdraw.addEventListener('click',() => perform(withdraw,{type:'withdraw'}));
  collect.addEventListener('click',() => perform(collect,{type:'collect'}));
  function close() {
    closed = true;
    lifetime.abort();
    management?.close();
    element.remove();
  }
  return {element,render,close};
}
