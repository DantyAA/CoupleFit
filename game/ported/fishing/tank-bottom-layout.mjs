import {FishTankError} from './fish-tank-rules.mjs';

const CATEGORIES = new Set(['bottom','decoration']);
const TOLERANCE = Number.EPSILON * 4;
const isId = value => typeof value === 'string' && value.trim().length > 0;
const isRecord = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const positive = value => Number.isFinite(value) && value > 0;

function usableRectangle(rect) {
  return rect && Number.isFinite(rect.x) && Number.isFinite(rect.y) && positive(rect.width) &&
    positive(rect.height) && Number.isFinite(rect.x + rect.width) && Number.isFinite(rect.y + rect.height);
}

function overlaps(a,b) {
  return a.x + a.width > b.x + TOLERANCE && b.x + b.width > a.x + TOLERANCE &&
    a.y + a.height > b.y + TOLERANCE && b.y + b.height > a.y + TOLERANCE;
}

/** Pure display projection for one facility. The host supplies normalized, top-left slot rectangles
 * within world-pixel bounds, committed {slotId,itemId} contents, and an approved art catalog.
 * Catalog records are {category, textureKey, frame?, width, height}; dimensions describe the art.
 * The renderer uses each placement's x/y as its centered bottom anchor and the provided depth.
 */
export function layoutTankBottomItems({homeId,furnitureId,bounds,depth,flipX=false,slots,contents,catalog} = {}) {
  if (!isId(homeId) || !isId(furnitureId) || !usableRectangle(bounds) || !Number.isFinite(depth) ||
      typeof flipX !== 'boolean' || !Array.isArray(slots) || !Array.isArray(contents) || !isRecord(catalog)) {
    throw new FishTankError('INVALID_BOTTOM_LAYOUT','展示缸底部布局无效。');
  }
  const slotsById = new Map();
  for (const slot of slots) {
    if (!usableRectangle(slot) || !isId(slot.id) || !CATEGORIES.has(slot.category) || slotsById.has(slot.id) ||
        slot.x < 0 || slot.y < 0 || slot.x + slot.width > 1 + TOLERANCE || slot.y + slot.height > 1 + TOLERANCE) {
      throw new FishTankError('INVALID_BOTTOM_SLOT','展示缸底部位置无效。');
    }
    for (const other of slotsById.values()) {
      if (overlaps(slot,other)) throw new FishTankError('BOTTOM_SLOT_OVERLAP','展示缸底部位置重叠。');
    }
    slotsById.set(slot.id,slot);
  }

  const occupied = new Map();
  for (const content of contents) {
    const slot = slotsById.get(content?.slotId);
    if (!slot) throw new FishTankError('UNKNOWN_BOTTOM_SLOT','找不到该展示缸底部位置。');
    if (occupied.has(slot.id)) throw new FishTankError('BOTTOM_SLOT_OCCUPIED','这个展示位置已被占用。');
    const {itemId} = content;
    const art = isId(itemId) && Object.hasOwn(catalog,itemId) ? catalog[itemId] : null;
    if (!art || !CATEGORIES.has(art.category) || !isId(art.textureKey) || !positive(art.width) || !positive(art.height) ||
        (art.frame !== undefined && !isId(art.frame) && !(Number.isSafeInteger(art.frame) && art.frame >= 0))) {
      throw new FishTankError('UNKNOWN_BOTTOM_ART','展示缸内物品没有已登记的美术。');
    }
    if (slot.category !== art.category) throw new FishTankError('BOTTOM_CATEGORY_MISMATCH','物品类别与展示位置不符。');
    occupied.set(slot.id,{itemId,art});
  }

  const placements = [];
  for (const [slotId,slot] of slotsById) {
    const content = occupied.get(slotId);
    if (!content) continue;
    const {itemId,art} = content;
    const scale = Math.min(bounds.width*slot.width/art.width,bounds.height*slot.height/art.height);
    const center = slot.x + slot.width/2;
    placements.push(Object.freeze({
      slotId,itemId,category:slot.category,textureKey:art.textureKey,frame:art.frame,
      x:bounds.x + bounds.width * (flipX ? 1-center : center),
      y:bounds.y + bounds.height * Math.min(1,slot.y+slot.height),
      width:art.width*scale,height:art.height*scale,depth,flipX
    }));
  }
  return Object.freeze({homeId,furnitureId,placements:Object.freeze(placements)});
}
