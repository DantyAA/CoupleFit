import {EXPLORATION_AREAS, EXPLORATION_ITEMS, validateExploration} from './exploration-rules.mjs';

/**
 * Create a read-only snapshot of the island's routes. The host owns the dialog,
 * proximity checks, persistence and all commands. Call again with fresh data
 * after each command. `availableAreas` must contain ONLY maps the host can
 * actually enter; omitted maps are displayed as future content and cannot be
 * unlocked or entered here. This view never mutates the supplied data.
 *
 * onCommand receives {type:'travel'|'unlock', area}. The host must validate
 * and persist the result before rendering another snapshot.
 */
export function createExplorationView({state, inventory, availableAreas = [], onCommand, message = ''}) {
  validateExploration(state);
  if (!inventory || typeof inventory !== 'object' || Array.isArray(inventory)) throw new TypeError('探索背包无效');
  const available = new Set(availableAreas);
  const root = document.createElement('div');
  root.className = 'exploration-view';
  const intro = document.createElement('p');
  intro.className = 'exploration-view__intro';
  intro.textContent = `当前位置：${EXPLORATION_AREAS[state.area].name} · 岛屿路线`;
  root.append(intro);
  const list = document.createElement('div');
  list.className = 'exploration-view__list';
  root.append(list);

  for (const [id, area] of Object.entries(EXPLORATION_AREAS)) {
    const unlocked = Boolean(state.unlocked[id]);
    const current = id === state.area;
    const playable = available.has(id);
    const article = document.createElement('article');
    article.className = 'exploration-route';
    const heading = document.createElement('div');
    heading.className = 'exploration-route__heading';
    const name = document.createElement('h3');
    name.textContent = area.name;
    const badge = document.createElement('span');
    badge.className = 'exploration-route__badge';
    badge.textContent = !playable ? '地图未开放' : current ? '当前位置' : unlocked ? '已开放' : '待修路';
    heading.append(name, badge);
    article.append(heading);

    const detail = document.createElement('p');
    detail.className = 'exploration-route__detail';
    if (!playable) detail.textContent = '场景尚未接入，暂不可前往或解锁。';
    else if (current) detail.textContent = '你正在这里。';
    else if (unlocked) detail.textContent = '路线已开通。';
    else detail.textContent = `需在${EXPLORATION_AREAS[area.requires].name}修路。`;
    article.append(detail);

    if (playable && !unlocked && area.requires) {
      const costs = document.createElement('p');
      costs.className = 'exploration-route__cost';
      costs.textContent = Object.entries(area.cost).map(([item, count]) => {
        const owned = Number.isSafeInteger(inventory[item]) && inventory[item] >= 0 ? inventory[item] : 0;
        return `${EXPLORATION_ITEMS[item]?.name ?? item} ${owned}/${count}`;
      }).join(' · ');
      article.append(costs);
    }
    if (playable && !current && typeof onCommand === 'function') {
      const action = document.createElement('button');
      action.type = 'button';
      action.className = 'exploration-route__action';
      const affordable = Object.entries(area.cost).every(([item, count]) => Number.isSafeInteger(inventory[item]) && inventory[item] >= count);
      action.textContent = unlocked ? '前往' : '修路';
      action.disabled = !unlocked && (state.area !== area.requires || !affordable);
      action.setAttribute('aria-label', `${action.textContent}${area.name}`);
      action.addEventListener('click', () => onCommand({type: unlocked ? 'travel' : 'unlock', area: id}));
      article.append(action);
    }
    list.append(article);
  }
  const status = document.createElement('p');
  status.className = 'exploration-view__status';
  status.setAttribute('role', 'status');
  status.setAttribute('aria-live', 'polite');
  status.textContent = message;
  root.append(status);
  return root;
}
