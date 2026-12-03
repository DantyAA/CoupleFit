/**
 * Pure furniture interaction transitions. The adapter must atomically commit
 * this entire snapshot with an expected revision. Never use a browser CAS as
 * multiplayer authority: the server must authenticate membership, validate
 * furniture/locations and inventory, serialize writes and deduplicate requests.
 * Sit positions are ephemeral; a future server must clear them on disconnect
 * or expiry. This module neither persists data nor provides online sync.
 *
 * Snapshot: {revision, members:[userId], furniture:[{id,kind,placed}],
 *   seats:[{furnitureId,seat,actorId}], surfaces:[{furnitureId,slot,itemId}],
 *   inventories:[{actorId,items:[{id,kind}]}]}
 * Commands: {type:'sit',furnitureId,seat}, {type:'stand'},
 *   {type:'place',furnitureId,slot,itemId}, {type:'take',furnitureId,slot}.
 * `actorId` comes from the caller's authenticated session, never a command.
 */
export const INTERACTION_CAPABILITIES = Object.freeze({
  bench: Object.freeze({ seats: 2, slots: 0 }),
  chair: Object.freeze({ seats: 1, slots: 0 }),
  table: Object.freeze({ seats: 0, slots: 4 }),
});
const id = value => typeof value === 'string' && value.length > 0 && value.length <= 120;
const nonnegative = value => Number.isSafeInteger(value) && value >= 0;
const unique = values => new Set(values).size === values.length;
const error = code => ({ ok: false, code });

export function applyFurnitureInteraction(snapshot, command, { actorId, expectedRevision } = {}) {
  if (!snapshot || !nonnegative(snapshot.revision) || !Array.isArray(snapshot.members)
    || !snapshot.members.every(id) || !unique(snapshot.members)
    || !Array.isArray(snapshot.furniture) || !Array.isArray(snapshot.seats)
    || !Array.isArray(snapshot.surfaces) || !Array.isArray(snapshot.inventories)
    || !id(actorId) || !nonnegative(expectedRevision) || !command || typeof command !== 'object') return error('INVALID_INPUT');
  if (expectedRevision !== snapshot.revision) return error('REVISION_CONFLICT');
  if (snapshot.revision === Number.MAX_SAFE_INTEGER) return error('REVISION_LIMIT');
  if (!snapshot.members.includes(actorId)) return error('NOT_MEMBER');
  const furniture = snapshot.furniture;
  if (!furniture.every(f => f && id(f.id) && typeof f.kind === 'string' && typeof f.placed === 'boolean')
    || !unique(furniture.map(f => f.id))) return error('INVALID_STATE');
  const byId = new Map(furniture.map(f => [f.id, f]));
  const validSlot = (furnitureId, slot, property) => {
    const item = byId.get(furnitureId), capacity = item && INTERACTION_CAPABILITIES[item.kind]?.[property];
    return item?.placed === true && nonnegative(slot) && Number.isInteger(capacity) && slot < capacity;
  };
  if (!snapshot.seats.every(s => s && id(s.actorId) && snapshot.members.includes(s.actorId) && validSlot(s.furnitureId,s.seat,'seats'))
    || !unique(snapshot.seats.map(s => s.actorId))
    || !unique(snapshot.seats.map(s => JSON.stringify([s.furnitureId,s.seat])))
    || !snapshot.surfaces.every(s => s && id(s.itemId) && id(s.kind) && validSlot(s.furnitureId,s.slot,'slots'))
    || !unique(snapshot.surfaces.map(s => JSON.stringify([s.furnitureId,s.slot])))
    || !snapshot.inventories.every(v => v && id(v.actorId) && snapshot.members.includes(v.actorId)
      && Array.isArray(v.items) && v.items.every(item => item && id(item.id) && id(item.kind)))
    || !unique(snapshot.inventories.map(v => v.actorId))) return error('INVALID_STATE');
  const itemIds = [...snapshot.surfaces.map(s => s.itemId), ...snapshot.inventories.flatMap(v => v.items.map(i => i.id))];
  if (!unique(itemIds)) return error('INVALID_STATE');
  // StructuredClone is intentionally not required by older webviews.
  const next = JSON.parse(JSON.stringify(snapshot));
  const inventory = next.inventories.find(v => v.actorId === actorId);
  if (command.type === 'sit') {
    if (!validSlot(command.furnitureId,command.seat,'seats')) return error('INVALID_SEAT');
    if (next.seats.some(s => s.actorId === actorId)) return error('ALREADY_SEATED');
    if (next.seats.some(s => s.furnitureId === command.furnitureId && s.seat === command.seat)) return error('SEAT_OCCUPIED');
    next.seats.push({ furnitureId:command.furnitureId, seat:command.seat, actorId });
  } else if (command.type === 'stand') {
    const index = next.seats.findIndex(s => s.actorId === actorId);
    if (index < 0) return error('NOT_SEATED');
    next.seats.splice(index,1);
  } else if (command.type === 'place') {
    if (!validSlot(command.furnitureId,command.slot,'slots')) return error('INVALID_SURFACE');
    if (!id(command.itemId) || !inventory) return error('ITEM_UNAVAILABLE');
    if (next.surfaces.some(s => s.furnitureId === command.furnitureId && s.slot === command.slot)) return error('SURFACE_OCCUPIED');
    const index = inventory.items.findIndex(i => i.id === command.itemId);
    if (index < 0) return error('ITEM_UNAVAILABLE');
    const [item] = inventory.items.splice(index,1);
    next.surfaces.push({ furnitureId:command.furnitureId, slot:command.slot, itemId:item.id, kind:item.kind });
  } else if (command.type === 'take') {
    if (!validSlot(command.furnitureId,command.slot,'slots')) return error('INVALID_SURFACE');
    if (!inventory) return error('INVENTORY_UNAVAILABLE');
    const index = next.surfaces.findIndex(s => s.furnitureId === command.furnitureId && s.slot === command.slot);
    if (index < 0) return error('SURFACE_EMPTY');
    const surface = next.surfaces[index];
    if (!id(surface.kind)) return error('INVALID_STATE');
    next.surfaces.splice(index,1);
    inventory.items.push({ id:surface.itemId, kind:surface.kind });
  } else return error('INVALID_COMMAND');
  next.revision += 1;
  return { ok:true, snapshot:next };
}
