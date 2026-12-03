import {CROPS} from './overworld-systems.mjs';
import {COOKING_RECIPES} from './farm-calendar-store.mjs';

/** Gifts use the farm's existing transactional gift command; they are not cat food. */
export function getPetFarmGifts(state) {
  if (!state?.inventory || typeof state.inventory !== 'object') throw new TypeError('需要有效的本机农场库存');
  const crops = Object.values(CROPS).map(crop => ({id:crop.produce, name:crop.name, count:state.inventory[crop.produce] || 0, kind:'harvest'}));
  const dishes = Object.entries(COOKING_RECIPES).map(([id, recipe]) => ({id, name:recipe.name, count:state.dishes?.[id] || 0, kind:'picnic'}));
  return [...crops, ...dishes].filter(item => Number.isSafeInteger(item.count) && item.count > 0);
}

/**
 * A read-only view of the *current* local farm, not a quest or reward ledger.
 * In particular, a moment becoming unavailable later is not a missed-day
 * penalty: it simply means its present conditions no longer hold.
 */
export function getPetGardenActivities(state) {
  if (!state || state.schemaVersion !== 1 || !state.plots || !state.inventory || !state.pet) {
    throw new TypeError('需要有效的本机农场存档');
  }
  const plots = Object.values(state.plots);
  const planted = plots.length > 0;
  const readyCount = plots.filter(plot => CROPS[plot.crop] && plot.watered >= CROPS[plot.crop].waters).length;
  const thirstyCount = plots.filter(plot => CROPS[plot.crop] && plot.watered < CROPS[plot.crop].waters && !plot.wateredToday).length;
  const ready = readyCount > 0;
  const thirsty = thirstyCount > 0;
  const harvest = Object.values(CROPS).some(crop => state.inventory[crop.produce] > 0);
  const picnic = Object.values(state.dishes||{}).some(count=>count>0);
  const lastGift = state.pet.lastAction === 'gift';
  const soup = COOKING_RECIPES.carrot_soup;
  let kitchenHint = '先从农场收获一点食材，也可以回小屋看看食谱。';
  if (state.dishes?.carrot_soup > 0) kitchenHint = `背包里有${soup.name}，可以选为野餐礼物。`;
  else if (state.inventory[soup.ingredient] >= soup.amount) kitchenHint = `小屋备好工位后，${soup.amount} 根胡萝卜能做一份${soup.name}，用来和团团野餐。`;
  else if (harvest) kitchenHint = '把农场收获带回小屋，看看能做什么。';
  const activities = [
    {id:'pond-walk', title:'去池塘散散步', available:true, hint:'带团团去水边走走，想钓鱼时也可以停下来。'},
    {id:'kitchen-walk', title:'一起回小屋做料理', available:true, hint:kitchenHint},
    {id:'garden-walk', title:'一起逛菜园', available:planted, hint:planted ? `菜园里有 ${plots.length} 株作物，带团团来看看。` : '先在菜地种下一颗种子。'},
    {id:'water-time', title:'和团团照看幼苗', available:thirsty, hint:thirsty ? `有 ${thirstyCount} 株作物今天还没浇水，可以一起去看看。` : planted && !ready ? '今天的作物已浇水，等到新的一天继续生长。' : '有待浇水的作物时，可以一起去照看。'},
    {id:'harvest-time', title:'和团团看收成', available:ready, hint:ready ? `有 ${readyCount} 株作物成熟了，可以去菜地收获。` : planted ? '作物还在生长，成熟后可以一起收获。' : '种下作物后，可以一起等待收成。'},
    {id:'farm-gift', title:'把收获做成礼物', available:harvest||picnic, hint:harvest||picnic ? '选择农场收获或料理，留下一次陪伴。' : '收获作物后，可以送团团一份礼物。'},
    {id:'shared-moment', title:'刚刚的陪伴', available:lastGift, hint:lastGift ? '团团收到了你用农场收获准备的礼物。' : '给团团送一份农场礼物，留下此刻的陪伴。'}
  ];
  return {activities, next: harvest||picnic ? 'farm-gift' : ready ? 'harvest-time' : thirsty ? 'water-time' : planted ? 'garden-walk' : 'pond-walk',
    garden: {planted: plots.length, ready: readyCount, thirsty: thirstyCount}};
}
