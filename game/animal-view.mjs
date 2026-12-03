import {ANIMAL_HOMES, ANIMAL_SPECIES, getAnimalCareFeedback, validateAnimalCare} from './animal-care.mjs';
import {ANIMAL_HOME_COSTS, ANIMAL_ADOPTION_COSTS} from './farm-calendar-store.mjs';
import {EXPLORATION_ITEMS} from './exploration-rules.mjs';
import {FARM_ANIMAL_DATA_CATALOG} from './farm-animal-data-host.mjs';
import {ANIMAL_HARVEST_TOOLS,ANIMAL_HARVEST_TOOL_COSTS} from './ported/animals/animal-harvest-tools.mjs';
import {ANIMAL_INCUBATOR_COST} from './animal-breeding-host.mjs';

const PRODUCTS = {egg:'鸡蛋', milk:'牛奶', wool:'羊毛'};
const FEEDS = {hay:'干草'};

/**
 * Read-only animal-care panel. The host supplies current snapshots, owns the
 * enclosing dialog, and serializes and persists commands with the farm inventory.
 * Call onCommand with the exact command shape used by animal-care.mjs; await
 * persistence and re-render with fresh snapshots after success or failure.
 * makeId must return a fresh valid ID. onMakeFeed(quantity) and
 * onSell(product, quantity) perform the respective persisted host operations.
 * The host validates costs and availability; this view creates no resources.
 */
export function createAnimalView({state, inventory, coins, materials, onCommand, onMakeFeed, onSell, makeId, supportsAnimalHarvestTools=false, supportsAnimalBreeding=false, message = ''}) {
  validateAnimalCare(state);
  const harvestToolsEnabled=supportsAnimalHarvestTools||state.schemaVersion>=3;
  const breedingEnabled=supportsAnimalBreeding||state.schemaVersion>=4;
  if (!inventory || typeof inventory !== 'object' || Array.isArray(inventory)) throw new TypeError('农场库存无效');
  const root = document.createElement('div');
  root.className = 'animal-view';
  const el = (tag, cls, text) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined) node.textContent = text;
    return node;
  };
  const count = key => Number.isSafeInteger(inventory[key]) && inventory[key] >= 0 ? inventory[key] : 0;
  const costLabel = cost => [`${cost.coins} 经营币`, ...Object.entries(cost.materials).map(([key,n])=>`${EXPLORATION_ITEMS[key].name} ${n}`)].join(' · ');
  const hasBalance = Number.isSafeInteger(coins) && coins >= 0 && materials && typeof materials === 'object';
  const canAfford = cost => !hasBalance || (coins >= cost.coins && Object.entries(cost.materials).every(([key,n]) => (materials[key] || 0) >= n));
  const homes = Object.entries(state.homes);
  const animals = Object.entries(state.animals);
  const homeNames = new Map();
  const homeNumbers = Object.create(null);
  for (const [id, home] of homes) {
    homeNumbers[home.type] = (homeNumbers[home.type] || 0) + 1;
    homeNames.set(id, `${ANIMAL_HOMES[home.type].name} ${homeNumbers[home.type]} 号`);
  }
  const homeLabel = id => {
    const home = state.homes[id];
    const occupied = animals.filter(([, animal]) => animal.homeId === id).length;
    return `${homeNames.get(id)} · ${occupied}/${ANIMAL_HOMES[home.type].capacity}`;
  };
  const available = (homeId, species) => {
    const home = state.homes[homeId];
    return home && ANIMAL_HOMES[home.type].species.includes(species) &&
      animals.filter(([, animal]) => animal.homeId === homeId).length < ANIMAL_HOMES[home.type].capacity;
  };
  const status = el('p', 'animal-view__status', message);
  status.setAttribute('role', 'status');
  status.setAttribute('aria-live', 'polite');
  const invoke = action => {
    try {
      const result = action();
      if (result && typeof result.catch === 'function') result.catch(error => { status.textContent = error?.message || '操作未完成，请重试。'; });
    } catch (error) { status.textContent = error?.message || '操作未完成，请重试。'; }
  };
  const dispatch = command => {
    if (typeof onCommand !== 'function') return;
    try {
      const result = onCommand(command);
      if (result && typeof result.catch === 'function') result.catch(error => { status.textContent = error?.message || '操作未完成，请重试。'; });
    } catch (error) { status.textContent = error?.message || '操作未完成，请重试。'; }
  };
  const button = (label, disabled, command) => {
    const node = el('button', 'animal-view__button', label);
    node.type = 'button';
    node.disabled = disabled || typeof onCommand !== 'function';
    node.addEventListener('click', () => {if(command.type==='collect'&&command.tool){const card=node.closest('.animal-view__animal');card?.animate?.([{transform:'translateY(0)'},{transform:'translateY(-3px)'},{transform:'translateY(0)'}],{duration:200});status.textContent=command.tool==='MilkPail'?'正在挤奶…':'正在剪毛…';}dispatch(command);});
    return node;
  };

  root.append(el('p', 'animal-view__intro', `第 ${state.day} 天 · 干草 ${count('hay')} 份${hasBalance ? ` · 经营币 ${coins}` : ''}`));
  if(harvestToolsEnabled){const tools=el('div','animal-view__batch');for(const [tool,cost]of Object.entries(ANIMAL_HARVEST_TOOL_COSTS)){const owned=state.harvestTools?.[tool]===true,label=ANIMAL_HARVEST_TOOLS[tool].displayName;tools.append(button(owned?`${label} · 已拥有`:`制作${label} · ${costLabel(cost)}`,owned||!canAfford(cost),{type:'buyHarvestTool',tool}));}root.append(tools);}
  if(breedingEnabled){const nursery=el('section','animal-view__adoption');nursery.append(el('h3','','迎接小生命'));
    const naming=(label,command,disabled)=>{const form=el('form','animal-view__form'),input=el('input','');input.type='text';input.maxLength=24;input.required=true;input.placeholder='给新伙伴取个名字';const submit=el('button','animal-view__button',label);submit.type='submit';submit.disabled=disabled||typeof makeId!=='function'||typeof onCommand!=='function';form.append(input,submit);form.addEventListener('submit',e=>{e.preventDefault();if(!submit.disabled&&input.value.trim())dispatch({...command,id:makeId(),name:input.value.trim()});});return form;};
    for(const [homeId,home]of homes){if(home.type!=='coop')continue;const inc=state.breeding?.incubators?.[homeId],full=animals.filter(([,a])=>a.homeId===homeId).length>=ANIMAL_HOMES.coop.capacity;nursery.append(el('p','animal-view__detail',homeNames.get(homeId)));if(!inc)nursery.append(button(`建造孵化器 · ${costLabel(ANIMAL_INCUBATOR_COST)}`,!canAfford(ANIMAL_INCUBATOR_COST),{type:'buildIncubator',homeId}));else if(!inc.machine.job)nursery.append(button('放入鸡蛋 × 1',count('egg')<1,{type:'loadEgg',homeId}));else if(!inc.machine.job.ready)nursery.append(el('p','animal-view__detail',`孵化中 · 约 ${Math.ceil(inc.machine.job.remainingMinutes/1600)} 个游戏日后见面`));else{nursery.append(el('p','animal-view__detail',full?'小鸡已经准备好了，住所满了也会安心等待。':'小鸡要出生了，给它取个名字吧。'));nursery.append(naming('迎接小鸡',{type:'nameHatch',homeId},full));}}
    for(const offer of state.breeding?.birthOffers??[]){const full=animals.filter(([,a])=>a.homeId===offer.homeId).length>=ANIMAL_HOMES[state.homes[offer.homeId].type].capacity;nursery.append(naming(`迎接${ANIMAL_SPECIES[offer.species].name}宝宝`,{type:'nameBirth',offerId:offer.id},full));}root.append(nursery);}
  if (!homes.length) root.append(el('p', 'animal-view__empty', '还没有动物住所。建好鸡舍或畜舍后，就可以迎接新伙伴。'));
  else {
    const summary = el('p', 'animal-view__homes');
    summary.textContent = homes.map(([id]) => homeLabel(id)).join(' · ');
    root.append(summary);
  }

  if (animals.length) {
    const batch = el('div', 'animal-view__batch');
    const unfed = animals.filter(([, animal]) => animal.fedDay !== state.day);
    const uncared = animals.filter(([, animal]) => animal.caredDay !== state.day);
    const ready = animals.some(([, animal]) => animal.stored > 0&&(!harvestToolsEnabled||FARM_ANIMAL_DATA_CATALOG[animal.species].HarvestType===0));
    const needed = Object.create(null);
    for (const [, animal] of unfed) {
      const feed = ANIMAL_SPECIES[animal.species].feed;
      needed[feed] = (needed[feed] || 0) + 1;
    }
    const enoughFeed = Object.entries(needed).every(([feed, quantity]) => count(feed) >= quantity);
    const feedAll = button(`全部喂食${unfed.length ? ` · ${unfed.length}` : ''}`, !unfed.length || !enoughFeed, {type:'feedAll'});
    if (unfed.length && !enoughFeed) feedAll.title = '干草不足，请先制作或逐只喂食';
    batch.append(feedAll,
      button(`全部陪伴${uncared.length ? ` · ${uncared.length}` : ''}`, !uncared.length, {type:'careAll'}),
      button(harvestToolsEnabled?'收取所有鸡蛋':'全部收取', !ready, {type:'collectAll'}));
    root.append(batch);
  }

  const list = el('div', 'animal-view__list');
  if (!animals.length) list.append(el('p', 'animal-view__empty', '这里还没有小动物，给新伙伴留一个位置吧。'));
  for (const [id, animal] of animals) {
    const species = ANIMAL_SPECIES[animal.species];
    const article = el('article', 'animal-view__animal');
    const title = el('h3', 'animal-view__name', animal.name);
    const description = el('p', 'animal-view__detail', `${species.name} · ${homeNames.get(animal.homeId)}`);
    if(animal.birth)description.textContent+=animal.lifecycle.age<animal.birth.maturityDays?` · 幼年 ${animal.lifecycle.age}/${animal.birth.maturityDays} 天`:' · 已长大';
    const fed = animal.fedDay === state.day, cared = animal.caredDay === state.day;
    const care = el('p', 'animal-view__detail', `${fed ? '已喂食' : '待喂食'} · ${cared ? '已陪伴' : '待陪伴'} · ${PRODUCTS[species.product]} ${animal.stored} 份`);
    const feedback = getAnimalCareFeedback(state, id);
    const bond = el('p', 'animal-view__detail', feedback.nextBondAt === null
      ? `陪伴等级 ${feedback.bondLevel} · 累计陪伴 ${feedback.careDays} 天 · 已达最高等级`
      : `陪伴等级 ${feedback.bondLevel} · 累计陪伴 ${feedback.careDays}/${feedback.nextBondAt} 天`);
    const production = el('p', 'animal-view__detail', feedback.storageFull
      ? `${PRODUCTS[species.product]}暂存已满，收取后可以继续积累。`
      : `${PRODUCTS[species.product]}进度 ${feedback.productionProgress}/${feedback.productionDays} 天 · 喂食并陪伴后，休息时推进。`);
    const actions = el('div', 'animal-view__actions');
    const feed = button(fed ? '已喂食' : `喂${FEEDS[species.feed]}`, fed || count(species.feed) < 1, {type:'feed', id});
    feed.setAttribute('aria-label', `${feed.textContent}：${animal.name}`);
    if (!fed && count(species.feed) < 1) feed.title = `${FEEDS[species.feed]}不足`;
    const companion = button(cared ? '已陪伴' : '陪伴', cared, {type:'care', id});
    companion.setAttribute('aria-label', `${companion.textContent}：${animal.name}`);
    const tool=harvestToolsEnabled?FARM_ANIMAL_DATA_CATALOG[animal.species].HarvestTool:null;
    const owned=!tool||state.harvestTools?.[tool]===true;
    const collect = button(tool?(tool==='MilkPail'?'挤奶':'剪毛'):'收取', !animal.stored||!owned, {type:'collect', id,...(tool?{tool}:{})});
    if(!owned)collect.title=`请先制作${ANIMAL_HARVEST_TOOLS[tool].displayName}`;
    collect.setAttribute('aria-label', `收取${animal.name}的${PRODUCTS[species.product]}`);
    actions.append(feed, companion, collect);
    if(breedingEnabled&&animal.species!=='hen'){const enabled=state.breeding?.reproduction?.[id]===true;actions.append(button(enabled?'已允许繁育 · 关闭':'允许自然繁育',false,{type:'setReproduction',id,enabled:!enabled}));}
    const settings = el('details', 'animal-view__settings');
    const settingsSummary = el('summary', '', '照护设置');
    settingsSummary.setAttribute('aria-label', `${animal.name}的照护设置`);
    settings.append(settingsSummary);
    const renameForm = el('form', 'animal-view__form');
    const renameLabel = el('label', '', '伙伴的名字');
    const renameInput = el('input', '');
    renameInput.type = 'text'; renameInput.required = true; renameInput.maxLength = 24;
    renameInput.value = animal.name;
    renameLabel.append(renameInput);
    const renameButton = el('button', 'animal-view__button', '保存名字');
    renameButton.type = 'submit'; renameButton.disabled = typeof onCommand !== 'function';
    renameForm.addEventListener('submit', event => {
      event.preventDefault();
      const name = renameInput.value.trim();
      if (!name || /[\u0000-\u001f\u007f]/.test(name)) {
        status.textContent = '请输入有效的名字。';
        return;
      }
      if (name === animal.name) { status.textContent = '名字没有变化。'; return; }
      dispatch({type:'rename', id, name});
    });
    renameForm.append(renameLabel, renameButton);
    settings.append(renameForm);
    const destinations = homes.filter(([homeId]) => homeId !== animal.homeId && available(homeId, animal.species));
    if (destinations.length) {
      const moveForm = el('form', 'animal-view__form');
      const moveLabel = el('label', '', '搬到新住所');
      const moveSelect = el('select', '');
      for (const [homeId] of destinations) {
        const option = el('option', '', homeLabel(homeId)); option.value = homeId; moveSelect.append(option);
      }
      moveLabel.append(moveSelect);
      const moveButton = el('button', 'animal-view__button', '安排搬家');
      moveButton.type = 'submit'; moveButton.disabled = typeof onCommand !== 'function';
      moveForm.addEventListener('submit', event => {
        event.preventDefault();
        if (moveSelect.value) dispatch({type:'move', id, homeId:moveSelect.value});
      });
      moveForm.append(moveLabel, moveButton);
      settings.append(moveForm);
    } else settings.append(el('p', 'animal-view__detail', '暂无有空位的合适住所。'));
    article.append(title, description, care, bond, production, actions, settings);
    list.append(article);
  }
  root.append(list);

  const supplies = el('div', 'animal-view__supplies');
  const makeFeed = el('button', 'animal-view__button', '制作干草');
  makeFeed.type = 'button';
  makeFeed.disabled = typeof onMakeFeed !== 'function';
  makeFeed.addEventListener('click', () => invoke(() => onMakeFeed(1)));
  supplies.append(makeFeed);
  for (const [product, label] of Object.entries(PRODUCTS)) {
    if (!count(product)) continue;
    const sell = el('button', 'animal-view__button', `出售${label} × 1`);
    sell.type = 'button'; sell.disabled = typeof onSell !== 'function';
    sell.addEventListener('click', () => invoke(() => onSell(product, 1)));
    supplies.append(sell);
  }
  root.append(supplies);
  const construction = el('details', 'animal-view__adoption');
  construction.append(el('summary', '', '安排动物住所'));
  const homeActions = el('div', 'animal-view__actions');
  for (const [homeType, config] of Object.entries(ANIMAL_HOMES)) {
    const cost=ANIMAL_HOME_COSTS[homeType];
    const add = el('button', 'animal-view__button', `${config.name}（${costLabel(cost)}）`);
    add.type = 'button';
    add.disabled = typeof onCommand !== 'function' || typeof makeId !== 'function' || !canAfford(cost);
    if (!canAfford(cost)) add.title='经营币或采集材料不足';
    add.addEventListener('click', () => invoke(() => onCommand({type:'addHome', id:makeId(), homeType})));
    homeActions.append(add);
  }
  construction.append(homeActions);
  root.append(construction);

  if (homes.length) {
    const section = el('details', 'animal-view__adoption');
    section.append(el('summary', '', '迎接新伙伴'));
    const form = el('form', 'animal-view__form');
    const speciesLabel = el('label', '', '选择伙伴');
    const select = el('select', '');
    for (const [key, config] of Object.entries(ANIMAL_SPECIES)) {
      const option = el('option', '', `${config.name} · ${ANIMAL_ADOPTION_COSTS[key]} 经营币`); option.value = key;
      option.disabled = !homes.some(([id]) => available(id, key));
      select.append(option);
    }
    speciesLabel.append(select);
    const homeField = el('label', '', '选择住所');
    const homeSelect = el('select', '');
    homeField.append(homeSelect);
    const nameLabel = el('label', '', '给伙伴取个名字');
    const input = el('input', '');
    input.type = 'text'; input.maxLength = 24; input.required = true; input.placeholder = '输入名字';
    nameLabel.append(input);
    const submit = el('button', 'animal-view__button animal-view__button--primary', '领养');
    submit.type = 'submit';
    const refreshHomes = () => {
      homeSelect.replaceChildren();
      for (const [id, home] of homes) if (available(id, select.value)) {
        const option = el('option', '', homeLabel(id)); option.value = id; homeSelect.append(option);
      }
      const cost={coins:ANIMAL_ADOPTION_COSTS[select.value] ?? 0,materials:{}};
      submit.disabled = !homeSelect.options.length || typeof onCommand !== 'function' || typeof makeId !== 'function' || !canAfford(cost);
      submit.title = !canAfford(cost) ? '经营币不足' : '';
    };
    select.addEventListener('change', refreshHomes);
    select.value = [...select.options].find(option => !option.disabled)?.value ?? '';
    refreshHomes();
    form.addEventListener('submit', event => {
      event.preventDefault();
      const name = input.value.trim();
      if (!name || !homeSelect.value || typeof makeId !== 'function') return;
      try { dispatch({type:'adopt', id:makeId(), species:select.value, name, homeId:homeSelect.value}); }
      catch (error) { status.textContent = error?.message || '暂时无法领养，请重试。'; }
    });
    form.append(speciesLabel, homeField, nameLabel, submit);
    section.append(form);
    root.append(section);
  }
  root.append(status);
  return root;
}
