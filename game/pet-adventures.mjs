import {CROPS} from './overworld-systems.mjs';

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
  const ready = plots.some(plot => CROPS[plot.crop] && plot.watered >= CROPS[plot.crop].waters);
  const thirsty = plots.some(plot => CROPS[plot.crop] && plot.watered < CROPS[plot.crop].waters && !plot.wateredToday);
  const harvest = Object.values(CROPS).some(crop => state.inventory[crop.produce] > 0);
  const picnic = Object.values(state.dishes||{}).some(count=>count>0);
  const lastGift = state.pet.lastAction === 'gift';
  const activities = [
    {id:'pond-walk', title:'去池塘散散步', available:true, hint:'带团团去水边走走，想钓鱼时也可以停下来。'},
    {id:'kitchen-walk', title:'一起回小屋做料理', available:true, hint:harvest ? '把农场收获带回小屋，看看能做什么。' : '一起回小屋看看食谱，想做时再准备食材。'},
    {id:'garden-walk', title:'一起逛菜园', available:planted, hint:planted ? '菜园有新芽了，带团团来看看。' : '先在菜地种下一颗种子。'},
    {id:'water-time', title:'和团团照看幼苗', available:thirsty, hint:thirsty ? '有作物今天还没浇水，可以一起去看看。' : planted && !ready ? '今天的作物已浇水，等到新的一天继续生长。' : '有待浇水的作物时，可以一起去照看。'},
    {id:'harvest-time', title:'和团团看收成', available:ready, hint:ready ? '有作物成熟了，可以去菜地收获。' : planted ? '作物还在生长，成熟后可以一起收获。' : '种下作物后，可以一起等待收成。'},
    {id:'farm-gift', title:'把收获做成礼物', available:harvest||picnic, hint:harvest||picnic ? '选择农场收获或料理，留下一次陪伴。' : '收获作物后，可以送团团一份礼物。'},
    {id:'shared-moment', title:'刚刚的陪伴', available:lastGift, hint:lastGift ? '团团收到了你用农场收获准备的礼物。' : '给团团送一份农场礼物，留下此刻的陪伴。'}
  ];
  return {activities, next: harvest||picnic ? 'farm-gift' : ready ? 'harvest-time' : planted ? 'garden-walk' : 'pond-walk'};
}
