import {FISH} from '../../fishing-store.mjs';
import {TANK_CAPACITY} from './fish-tank-rules.mjs';
import fallbackFishArt from '../../../assets/2d/inventory-fish.webp';
import aquariumArt from '../../../assets/2d/fishing/family-aquarium.webp';
import './tank-view.css';

const fishEntries = Object.entries(FISH);
const fishImages = import.meta.glob('../../../assets/2d/fishing/fish-*.webp',{eager:true,query:'?url',import:'default'});

function defaultFishArt(id) {
  const name = id.replace(/[A-Z]/g, letter => `-${letter.toLowerCase()}`);
  return fishImages[`../../../assets/2d/fishing/fish-${name}.webp`] ?? fallbackFishArt;
}

function sameTank(left,right) {
  return left?.homeId === right?.homeId && left?.furnitureId === right?.furnitureId;
}

/** Render {tank: fishTankView(...), inventory, inventoryRevision}. The host commits changes
 * and returns the current snapshot. Every command includes both identity keys and revisions.
 */
export function createFishTankPanel({onAction,fishArtById = {}} = {}) {
  const element = document.createElement('section');
  element.className = 'fish-tank-panel';
  element.setAttribute('aria-label','管理展示缸');
  element.innerHTML = `
    <div class="fish-tank-scene">
      <img class="fish-tank-scene-art" alt="" width="896" height="297">
      <div class="fish-tank-slots" role="group" aria-label="鱼缸位置"></div>
    </div>
    <div class="fish-tank-body">
      <div class="fish-tank-selection"><h2></h2><span></span></div>
      <div class="fish-tank-place">
        <label>从鱼篓选择<select></select></label>
        <button type="button" data-tank-submit aria-disabled="true">放入一条</button>
      </div>
      <button class="fish-tank-take" type="button" data-tank-submit aria-disabled="true" hidden>取回这条鱼</button>
      <p class="fish-tank-feedback" role="status" aria-atomic="true"></p>
    </div>`;
  element.querySelector('.fish-tank-scene-art').src = aquariumArt;
  const grid = element.querySelector('.fish-tank-slots');
  const heading = element.querySelector('.fish-tank-selection h2');
  const count = element.querySelector('.fish-tank-selection span');
  const placeArea = element.querySelector('.fish-tank-place');
  const select = placeArea.querySelector('select');
  const place = placeArea.querySelector('button');
  const take = element.querySelector('.fish-tank-take');
  const feedback = element.querySelector('.fish-tank-feedback');
  const options = new Map(fishEntries.map(([id,{name}]) => [id,new Option(name,id)]));
  select.append(new Option('选择鱼种',''),...options.values());

  let snapshot;
  let selectedSlot = 0;
  let pending = null;
  let closed = false;

  const slots = Array.from({length:TANK_CAPACITY},(_,index) => {
    const button = document.createElement('button');
    const image = document.createElement('img');
    const label = document.createElement('span');
    button.type = 'button';
    button.className = 'fish-tank-slot';
    image.alt = '';
    image.addEventListener('error',() => {
      if (image.getAttribute('src') !== fallbackFishArt) image.src = fallbackFishArt;
    });
    button.append(image,label);
    button.addEventListener('click',() => {
      if (closed || !snapshot) return;
      selectedSlot = index;
      updateControls();
    });
    grid.append(button);
    return {button,image,label};
  });

  function updateControls() {
    if (!snapshot) return;
    const {tank} = snapshot;
    const fish = tank.slots[selectedSlot];
    for (const [index,{button}] of slots.entries()) button.setAttribute('aria-pressed',String(index === selectedSlot));
    heading.textContent = `第 ${selectedSlot + 1} 格 · ${fish ? FISH[fish].name : '空位'}`;
    count.textContent = `${tank.occupiedSlots} / ${tank.capacity} 条`;
    placeArea.hidden = Boolean(fish);
    take.hidden = !fish;
    const unavailable = Boolean(pending) || typeof onAction !== 'function';
    place.setAttribute('aria-disabled',String(unavailable || !select.value || Boolean(fish)));
    take.setAttribute('aria-disabled',String(unavailable || !fish));
  }

  function render(next) {
    if (closed) return;
    const {tank,inventory,inventoryRevision} = next;
    if (!sameTank(tank,snapshot?.tank)) {
      pending = null;
      selectedSlot = 0;
      select.value = '';
      feedback.textContent = '';
    } else if (tank.revision < snapshot.tank.revision || inventoryRevision < snapshot.inventoryRevision) {
      return;
    }
    snapshot = next;
    for (const [index,{button,image,label}] of slots.entries()) {
      const fish = tank.slots[index];
      const name = fish ? FISH[fish].name : '空位';
      label.textContent = name;
      button.setAttribute('aria-label',`第 ${index + 1} 格 · ${name}`);
      image.hidden = !fish;
      if (fish && image.dataset.fish !== fish) image.src = fishArtById[fish] || defaultFishArt(fish);
      image.dataset.fish = fish ?? '';
    }
    for (const [id,{name}] of fishEntries) {
      const option = options.get(id);
      option.textContent = `${name} · 鱼篓 ${inventory[id]} 条`;
      option.disabled = inventory[id] < 1;
    }
    if (select.selectedOptions[0]?.disabled) select.value = '';
    updateControls();
  }

  async function perform(button,command) {
    if (closed || pending || !snapshot || button.getAttribute('aria-disabled') === 'true') return;
    const {tank,inventoryRevision:expectedInventoryRevision} = snapshot;
    const {homeId,furnitureId,revision:expectedRevision} = tank;
    const operation = {homeId,furnitureId};
    const focusWasAction = document.activeElement === button;
    pending = operation;
    feedback.textContent = '';
    updateControls();
    try {
      const next = await onAction({homeId,furnitureId,expectedRevision,expectedInventoryRevision,command});
      if (closed || pending !== operation || !sameTank(next?.tank,operation)) return;
      render(next);
      if (focusWasAction && (document.activeElement === button || document.activeElement === document.body) &&
          (button.hidden || button.closest('[hidden]'))) slots[selectedSlot].button.focus({preventScroll:true});
      feedback.textContent = command.type === 'place' ? '已把一条鱼放入展示缸。' : '已把这条鱼放回鱼篓。';
    } catch (error) {
      if (!closed && pending === operation) feedback.textContent = error?.message || '这次展示缸操作未完成，请再试。';
    } finally {
      if (pending === operation) {
        pending = null;
        if (!closed) updateControls();
      }
    }
  }

  select.addEventListener('change',updateControls);
  place.addEventListener('click',() => perform(place,{type:'place',slot:selectedSlot,fish:select.value}));
  take.addEventListener('click',() => perform(take,{type:'take',slot:selectedSlot}));
  function close() {
    closed = true;
    pending = null;
    element.remove();
  }
  return {element,render,close};
}
