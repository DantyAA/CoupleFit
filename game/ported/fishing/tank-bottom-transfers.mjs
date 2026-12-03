import {createFishTankOccupancy} from './fish-tank-occupancy.mjs';
import {FishTankError} from './fish-tank-rules.mjs';

const CATEGORIES = new Set(['bottom','decoration']);
const isRecord = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const isId = value => typeof value === 'string' && value.trim().length > 0;
const isCount = value => Number.isSafeInteger(value) && value >= 0;

function fail(code,message) {
  throw new FishTankError(code,message);
}

function hasFields(value,fields) {
  return isRecord(value) && Object.keys(value).length === fields.length && fields.every(field => Object.hasOwn(value,field));
}

/** One transfer proposal. The host authorizes both sides under its write lock and persists the
 * output atomically. catalog is the trusted item registry, slots are the facility's legal slots,
 * and canAdd checks the existing destination inventory during take. Swim fish use their own path.
 */
export function applyTankBottomTransfer(
  {tank,slots,capacity,catalog,inventory,inventoryRevision,canAdd} = {}, command,
  {homeId,furnitureId,expectedRevision,expectedInventoryRevision} = {}
) {
  if (!isRecord(tank) || !isId(tank.homeId) || !isId(tank.furnitureId) || !isCount(tank.revision) || !Array.isArray(tank.contents)) {
    fail('INVALID_BOTTOM_CONTENTS','展示缸底部记录无效。');
  }
  if (homeId !== tank.homeId || furnitureId !== tank.furnitureId) {
    fail('TANK_SCOPE_MISMATCH','当前住所或展示缸已变化，请重新打开。');
  }
  if (tank.revision !== expectedRevision) fail('REVISION_CONFLICT','展示缸已更新，请重新打开。');
  if (!isCount(inventoryRevision) || !isRecord(inventory) || !Object.values(inventory).every(isCount)) {
    fail('INVALID_INVENTORY','物品库存无效。');
  }
  if (inventoryRevision !== expectedInventoryRevision) fail('INVENTORY_REVISION_CONFLICT','物品库存已变化，请重新打开。');
  if (tank.revision === Number.MAX_SAFE_INTEGER || inventoryRevision === Number.MAX_SAFE_INTEGER) {
    fail('REVISION_LIMIT','展示缸或物品库存已达到版本上限。');
  }
  const place = command?.type === 'place' && hasFields(command,['type','slotId','itemId']) && isId(command.itemId);
  const take = command?.type === 'take' && hasFields(command,['type','slotId']);
  if ((!place && !take) || !isId(command.slotId)) fail('INVALID_COMMAND','未知展示缸底部操作。');
  if (!Array.isArray(slots) || !isRecord(catalog)) fail('INVALID_BOTTOM_LAYOUT','展示缸底部位置或物品目录无效。');

  const categoriesBySlot = new Map();
  for (const slot of slots) {
    if (!isId(slot?.id) || !CATEGORIES.has(slot.category) || categoriesBySlot.has(slot.id)) {
      fail('INVALID_BOTTOM_SLOT','展示缸底部位置无效。');
    }
    categoriesBySlot.set(slot.id,slot.category);
  }
  const {slotId} = command;
  if (!categoriesBySlot.has(slotId)) fail('UNKNOWN_BOTTOM_SLOT','找不到该展示缸底部位置。');

  const occupancyCatalog = Object.create(null);
  function registerItem(itemId,slotCategory) {
    const category = isId(itemId) && Object.hasOwn(catalog,itemId) ? catalog[itemId]?.category : undefined;
    if (!CATEGORIES.has(category)) fail('UNKNOWN_ITEM','这件物品没有登记为缸底用品。');
    if (category !== slotCategory) fail('BOTTOM_CATEGORY_MISMATCH','物品类别与展示位置不符。');
    occupancyCatalog[itemId] = category;
  }
  const occupiedSlots = new Map();
  for (const entry of tank.contents) {
    if (!hasFields(entry,['slotId','itemId']) || !categoriesBySlot.has(entry.slotId) || occupiedSlots.has(entry.slotId)) {
      fail('INVALID_BOTTOM_CONTENTS','展示缸底部记录无效。');
    }
    registerItem(entry.itemId,categoriesBySlot.get(entry.slotId));
    occupiedSlots.set(entry.slotId,entry.itemId);
  }
  const existingItem = occupiedSlots.get(slotId);
  if (place && existingItem !== undefined) fail('BOTTOM_SLOT_OCCUPIED','这个展示位置已被占用。');
  if (take && existingItem === undefined) fail('EMPTY_SLOT','这个展示位置没有物品。');
  const itemId = place ? command.itemId : existingItem;
  if (place) registerItem(itemId,categoriesBySlot.get(slotId));
  const occupancy = createFishTankOccupancy({contents:[...occupiedSlots.values()],capacity,catalog:occupancyCatalog});
  const owned = Object.hasOwn(inventory,itemId) ? inventory[itemId] : 0;
  if (place) {
    if (!occupancy.canPlace(itemId).ok) fail('CATEGORY_FULL','展示缸的同类位置已满。');
    if (owned === 0) fail('NO_ITEM','库存里没有这件物品。');
  } else {
    if (typeof canAdd !== 'function') fail('INVALID_INVENTORY','缺少库存容量检查。');
    if (!isCount(owned+1) || canAdd(itemId,1,Object.freeze({...inventory})) !== true) {
      fail('INVENTORY_LIMIT','库存没有足够空间，物品仍保留在缸内。');
    }
  }

  const contents = place ? [...tank.contents,{slotId,itemId}] : tank.contents.filter(entry => entry.slotId !== slotId);
  return {
    tank:{...tank,revision:tank.revision+1,contents},
    inventory:{...inventory,[itemId]:owned+(place ? -1 : 1)},
    inventoryRevision:inventoryRevision+1
  };
}
