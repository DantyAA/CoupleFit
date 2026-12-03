import {validateMine, MINE_ITEMS, MINE_NODE_TYPES, MINE_MAX_ENERGY, MINE_MAX_FLOOR} from './mine-rules.mjs';

/**
 * Snapshot-only mine prototype panel. The host owns the dialog, location checks,
 * inventory, atomic persistence and conflict handling. On success it must render
 * a fresh snapshot; on failure this panel re-enables its controls and reports it.
 * `available` is explicitly supplied by the host: until an entrance and storage
 * are wired, the panel shows an unavailable state and cannot issue commands.
 */
export function createMineView({state, inventory, onCommand, available = false, message = ''}) {
  validateMine(state);
  if (!inventory || typeof inventory !== 'object' || Array.isArray(inventory)) throw new TypeError('矿洞背包无效');
  const root = document.createElement('section');
  root.className = 'mine-view';
  root.setAttribute('aria-label', '矿洞探索');
  const element = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  };
  const status = element('p', 'mine-view__status', message);
  status.setAttribute('role', 'status');
  status.setAttribute('aria-live', 'polite');
  const controls = [];
  let pending = false;
  const invoke = async command => {
    if (pending || !available || typeof onCommand !== 'function') return;
    pending = true;
    controls.forEach(button => { button.disabled = true; });
    try {
      await onCommand({...command, expectedRevision:state.revision});
    } catch (error) {
      status.textContent = error?.message || '操作未完成，请重试。';
      pending = false;
      controls.forEach(button => { button.disabled = button.dataset.blocked === 'true'; });
    }
  };
  const button = (label, command, blocked = false, reason = '') => {
    const node = element('button', 'mine-view__button', label);
    node.type = 'button';
    const disabled = blocked || !available || typeof onCommand !== 'function';
    node.disabled = disabled;
    node.dataset.blocked = String(disabled);
    if (reason) node.title = reason;
    node.addEventListener('click', () => invoke(command));
    controls.push(node);
    return node;
  };
  const intro = element('p', 'mine-view__intro', '矿洞探索 · 当前为面板原型，尚无独立矿洞场景或角色动作。');
  root.append(intro);
  if (!available) root.append(element('p', 'mine-view__notice', '矿洞入口尚未开放，暂时无法开始探索。'));
  const summary = element('div', 'mine-view__summary');
  summary.append(element('span', '', state.active ? `第 ${state.floor} 层` : '入口'),
    element('span', '', `营地 ${state.checkpoint} 层`),
    element('span', '', `角色体力 ${state.energy}/${MINE_MAX_ENERGY}`));
  root.append(summary);
  if (!state.active) {
    const entrance = element('div', 'mine-view__actions');
    entrance.append(button('从入口出发', {type:'enter', floor:1}));
    if (state.checkpoint > 1) entrance.append(button(`前往第 ${state.checkpoint} 层营地`, {type:'enter', floor:state.checkpoint}));
    root.append(entrance);
  } else {
    root.append(element('p', 'mine-view__detail', '点击矿脉进行采集。体力耗尽时会返回入口，已采集的物品会保留。'));
    const nodes = element('div', 'mine-view__nodes');
    for (const item of state.nodes) {
      const definition = MINE_NODE_TYPES[item.kind];
      const row = element('div', 'mine-view__node');
      const info = element('div', 'mine-view__node-info');
      info.append(element('strong', '', definition.name), element('span', '', item.hitsRemaining ? `还需采集 ${item.hitsRemaining} 次` : '已采完'));
      const action = button(item.hitsRemaining ? '采集' : '已采完', {type:'strike', node:item.id}, !item.hitsRemaining);
      action.setAttribute('aria-label', `${action.textContent} ${definition.name}`);
      row.append(info, action);
      nodes.append(row);
    }
    root.append(nodes);
    const actions = element('div', 'mine-view__actions');
    const cleared = state.nodes.every(item => item.hitsRemaining === 0);
    actions.append(button(state.floor === MINE_MAX_FLOOR ? '已到最深处' : '前往下一层', {type:'descend'}, !cleared || state.floor === MINE_MAX_FLOOR, !cleared ? '请先采完本层矿脉' : ''));
    const snackCount = Number.isSafeInteger(inventory.trailSnack) && inventory.trailSnack >= 0 ? inventory.trailSnack : 0;
    actions.append(button(`旅行点心 ${snackCount}`, {type:'eat'}, !snackCount || state.energy === MINE_MAX_ENERGY));
    actions.append(button('返回入口', {type:'leave'}));
    root.append(actions);
  }
  const items = element('p', 'mine-view__inventory');
  items.textContent = Object.entries(MINE_ITEMS).filter(([key]) => key !== 'trailSnack').map(([key, item]) => `${item.name} ${Number.isSafeInteger(inventory[key]) && inventory[key] >= 0 ? inventory[key] : 0}`).join(' · ');
  root.append(items, status);
  return root;
}
