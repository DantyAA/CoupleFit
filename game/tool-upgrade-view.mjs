import {TOOL_LEVELS, TOOL_TYPES} from './tool-rules.mjs';

const TOOL_NAMES = Object.freeze({hoe:'锄头', wateringCan:'浇水壶', axe:'斧头', pickaxe:'镐'});
const MATERIAL_NAMES = Object.freeze({driftwood:'木材', pebble:'石料', wildFiber:'野草纤维'});
const whole = value => Number.isSafeInteger(value) && value >= 0;

/**
 * Read-only snapshot view for an existing panel. The host owns availability,
 * transactional upgrades and re-rendering from a fresh persisted snapshot.
 * `available` must only be enabled once the effects of that tool's upgrades are
 * connected to gameplay. Unknown/invalid snapshots never issue commands.
 */
export function createToolUpgradeView({state, onCommand, available = false, message = ''} = {}) {
  const root = document.createElement('section');
  root.className = 'tool-upgrade';
  root.setAttribute('aria-label', '工具升级');
  const el = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  };
  const valid = state && typeof state === 'object' && !Array.isArray(state)
    && state.tools && typeof state.tools === 'object' && !Array.isArray(state.tools)
    && state.materials && typeof state.materials === 'object' && !Array.isArray(state.materials)
    && whole(state.coins)
    && TOOL_TYPES.every(type => whole(state.tools[type]) && state.tools[type] < TOOL_LEVELS.length)
    && Object.values(state.materials).every(whole);
  const note = el('p', 'tool-upgrade__intro', '升级可扩展工具能力；升级效果与消耗以实际开放内容为准。');
  root.append(note);
  const status = el('p', 'tool-upgrade__status', message);
  status.setAttribute('role', 'status');
  status.setAttribute('aria-live', 'polite');
  if (!valid) {
    root.append(el('p', 'tool-upgrade__notice', '工具数据暂不可用，请稍后重试。'), status);
    return root;
  }
  if (!available) root.append(el('p', 'tool-upgrade__notice', '工具升级效果尚未接入，暂不开放升级。'));
  root.append(el('p', 'tool-upgrade__balance', `经营币 ${state.coins}`));
  const list = el('div', 'tool-upgrade__list');
  const buttons = [];
  let pending = false;
  for (const tool of TOOL_TYPES) {
    const current = state.tools[tool];
    const next = TOOL_LEVELS[current + 1];
    const card = el('article', 'tool-upgrade__card');
    const header = el('div', 'tool-upgrade__header');
    header.append(el('strong', 'tool-upgrade__name', TOOL_NAMES[tool] || tool), el('span', 'tool-upgrade__level', TOOL_LEVELS[current].name));
    card.append(header);
    if (!next) {
      card.append(el('p', 'tool-upgrade__detail', '已达到最高等级'));
    } else {
      card.append(el('p', 'tool-upgrade__detail', `下一级：${next.name}`));
      const costs = el('ul', 'tool-upgrade__costs');
      const requirements = [['经营币', state.coins, next.coins], ...Object.entries(next.materials).map(([key, amount]) => [MATERIAL_NAMES[key] || key, state.materials[key] ?? 0, amount])];
      for (const [name, owned, required] of requirements) {
        const item = el('li', owned < required ? 'tool-upgrade__cost tool-upgrade__cost--short' : 'tool-upgrade__cost', `${name} ${owned}/${required}`);
        costs.append(item);
      }
      card.append(costs);
      const action = el('button', 'tool-upgrade__button', available ? '升级' : '暂未开放');
      action.type = 'button';
      action.setAttribute('aria-label', `${TOOL_NAMES[tool] || tool} ${action.textContent}`);
      const eligible = available === true && typeof onCommand === 'function' && requirements.every(([, owned, required]) => owned >= required);
      action.disabled = !eligible;
      action.addEventListener('click', async () => {
        if (pending || !eligible) return;
        pending = true;
        buttons.forEach(button => { button.disabled = true; });
        status.textContent = '正在升级…';
        try {
          await onCommand({type:'upgradeTool', tool});
          status.textContent = '升级已提交，正在更新工具信息。';
          // Remain disabled until the host replaces this stale snapshot.
        } catch (error) {
          status.textContent = error?.message || '升级未完成，请重试。';
          pending = false;
          buttons.forEach(button => { button.disabled = button.dataset.eligible !== 'true'; });
        }
      });
      action.dataset.eligible = String(eligible);
      buttons.push(action);
      card.append(action);
    }
    list.append(card);
  }
  root.append(list, status);
  return root;
}
