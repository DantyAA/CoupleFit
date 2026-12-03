import {FISH} from '../../fishing-store.mjs';
import {FishTankError,TANK_CAPACITY} from './fish-tank-rules.mjs';

const CATEGORIES = ['fish','bottom','decoration'];
const LEGACY_CAPACITY = Object.freeze({fish:TANK_CAPACITY,bottom:0,decoration:0});

const isRecord = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const isId = value => typeof value === 'string' && value.trim().length > 0;

/** Read-only capacity for a trusted host snapshot. Nulls are empty positions; each other
 * entry is one held item. The host supplies its own approved ID-to-category catalog.
 * A successful canPlace() means there is room, independently of inventory and permission.
 */
export function createFishTankOccupancy({contents,capacity=LEGACY_CAPACITY,catalog={}} = {}) {
  if (!isRecord(capacity) || Object.keys(capacity).length !== CATEGORIES.length ||
      !CATEGORIES.every(category => Object.hasOwn(capacity,category) && Number.isSafeInteger(capacity[category]) && capacity[category] >= 0)) {
    throw new FishTankError('INVALID_CAPACITY','展示缸分类容量无效。');
  }
  if (!isRecord(catalog)) throw new FishTankError('INVALID_CATALOG','展示缸物品分类无效。');
  const additionalItems = new Map();
  for (const [id,category] of Object.entries(catalog)) {
    const knownFish = Object.hasOwn(FISH,id);
    if (!isId(id) || (knownFish ? category !== 'fish' : category !== 'bottom' && category !== 'decoration')) {
      throw new FishTankError('INVALID_CATALOG','展示缸物品分类无效。');
    }
    if (!knownFish) additionalItems.set(id,category);
  }
  function categoryOf(id) {
    if (!isId(id)) return undefined;
    return Object.hasOwn(FISH,id) ? 'fish' : additionalItems.get(id);
  }

  if (!Array.isArray(contents)) throw new FishTankError('INVALID_CONTENTS','展示缸内容无效。');
  const occupied = {fish:0,bottom:0,decoration:0};
  for (const id of contents) {
    if (id === null) continue;
    const category = categoryOf(id);
    if (!category) throw new FishTankError('UNKNOWN_ITEM','展示缸包含未登记的物品。');
    occupied[category]++;
    if (occupied[category] > capacity[category]) throw new FishTankError('CAPACITY_EXCEEDED','展示缸内容超出分类容量。');
  }
  const categories = Object.freeze(CATEGORIES.map(category => Object.freeze({
    category,capacity:capacity[category],occupied:occupied[category],available:capacity[category]-occupied[category]
  })));

  function canPlace(id) {
    const category = categoryOf(id);
    if (!category) return {ok:false,reason:'UNKNOWN_ITEM'};
    const space = categories.find(row => row.category === category);
    if (!space.available) return {ok:false,reason:'CATEGORY_FULL',category};
    return {ok:true,category};
  }
  return Object.freeze({categories,canPlace});
}
