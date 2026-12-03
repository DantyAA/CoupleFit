import { INTERACTION_CAPABILITIES } from './furniture-interactions.mjs';

/**
 * Render actions for one nearby furniture item. This view neither commits nor
 * validates commands: the host must re-check proximity, placement and revision,
 * then atomically commit using its own trusted persistence adapter. Online play
 * requires an authoritative server. Re-render from fresh state after each result.
 * Sitting animation and world positioning are the host's responsibility.
 *
 * onCommand(command, expectedRevision) receives one command at a time and must
 * throw or return {ok:false, message?} on failure. After success controls stay
 * disabled until the host replaces this view with a fresh snapshot.
 */
export function createFurnitureInteractionView({ snapshot, actorId, furnitureId, onCommand, itemNames = {}, message = '' }) {
  if (!snapshot || !Array.isArray(snapshot.furniture) || !Array.isArray(snapshot.seats)
    || !Array.isArray(snapshot.surfaces) || !Array.isArray(snapshot.inventories)
    || !Number.isSafeInteger(snapshot.revision) || typeof actorId !== 'string'
    || typeof furnitureId !== 'string' || typeof onCommand !== 'function') {
    throw new TypeError('家具交互数据无效');
  }
  const furniture = snapshot.furniture.find(item => item.id === furnitureId && item.placed);
  const capacity = furniture && INTERACTION_CAPABILITIES[furniture.kind];
  if (!capacity) throw new TypeError('家具不支持互动');
  const root = document.createElement('section');
  root.className = 'furniture-interaction';
  root.setAttribute('aria-label', '家具互动');
  const title = document.createElement('h3');
  title.textContent = ({ bench: '长椅', chair: '椅子', table: '桌子' })[furniture.kind];
  root.append(title);
  const note = document.createElement('p');
  note.className = 'furniture-interaction__note';
  note.textContent = '互动仅在靠近家具时可用。';
  root.append(note);
  let pending = false;
  const status = document.createElement('p');
  status.className = 'furniture-interaction__status';
  status.setAttribute('role', 'status');
  function addButton(label, command, disabled = false) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = label;
    button.disabled = disabled;
    button.addEventListener('click', async () => {
      if (pending) return;
      pending = true;
      const controls = [...root.querySelectorAll('button')];
      const previous = controls.map(control => control.disabled);
      controls.forEach(control => { control.disabled = true; });
      status.textContent = '正在处理…';
      try {
        const result = await onCommand(command, snapshot.revision);
        if (result?.ok === false) throw new Error(result.message || '互动未完成，请重试。');
        status.textContent = '正在更新家具状态。';
      } catch (error) {
        status.textContent = error?.message || '互动未完成，请重试。';
        pending = false;
        controls.forEach((control, index) => { control.disabled = previous[index]; });
      }
    });
    root.append(button);
  }
  const ownSeat = snapshot.seats.find(seat => seat.actorId === actorId);
  if (capacity.seats) {
    if (ownSeat?.furnitureId === furnitureId) {
      addButton('站起来', { type: 'stand' });
    } else {
      for (let seat = 0; seat < capacity.seats; seat++) {
        const occupied = snapshot.seats.some(entry => entry.furnitureId === furnitureId && entry.seat === seat);
        addButton(occupied ? `座位 ${seat + 1} 已有人` : `坐在座位 ${seat + 1}`,
          { type: 'sit', furnitureId, seat }, occupied || Boolean(ownSeat));
      }
      if (ownSeat) {
        const hint = document.createElement('p');
        hint.className = 'furniture-interaction__note';
        hint.textContent = '请先从当前座位站起。';
        root.append(hint);
      }
    }
  }
  if (capacity.slots) {
    const items = snapshot.inventories.find(inventory => inventory.actorId === actorId)?.items || [];
    const nameFor = kind => typeof itemNames[kind] === 'string' ? itemNames[kind] : '物品';
    for (let slot = 0; slot < capacity.slots; slot++) {
      const surface = snapshot.surfaces.find(entry => entry.furnitureId === furnitureId && entry.slot === slot);
      const group = document.createElement('div');
      group.className = 'furniture-interaction__slot';
      const label = document.createElement('span');
      label.textContent = `位置 ${slot + 1} · ${surface ? nameFor(surface.kind) : '空'}`;
      group.append(label);
      root.append(group);
      if (surface) addButton(`取回位置 ${slot + 1} 的${nameFor(surface.kind)}`, { type: 'take', furnitureId, slot });
      else for (const item of items) addButton(`放置${nameFor(item.kind)}到位置 ${slot + 1}`, { type: 'place', furnitureId, slot, itemId: item.id });
    }
  }
  status.textContent = message;
  root.append(status);
  return root;
}
