/**
 * Pure planning rules for member-owned homes. The server must repeat all
 * checks, reserve cells and deduct an authoritative balance in one transaction.
 * This module is not a multiplayer implementation or a persistence layer.
 */
const MAX_SAFE = Number.MAX_SAFE_INTEGER;
const positiveId = value => typeof value === 'string' && value.length > 0;
const cellKey = ({ x, y }) => `${x},${y}`;

export function planMemberHome({ actorId, coupleId, members, homes, occupiedCells, buildableCells, origin, width, height, cost, balance }) {
  if (!positiveId(actorId) || !positiveId(coupleId) || !Array.isArray(members) || !Array.isArray(homes)
      || !Array.isArray(occupiedCells) || !Array.isArray(buildableCells)
      || !origin || !Number.isSafeInteger(origin.x) || !Number.isSafeInteger(origin.y)
      || !Number.isSafeInteger(width) || !Number.isSafeInteger(height) || width < 1 || height < 1
      || width > 32 || height > 32 || !Number.isSafeInteger(cost) || cost < 0
      || !Number.isSafeInteger(balance) || balance < 0 || balance > MAX_SAFE) {
    return { ok: false, reason: 'invalid-input' };
  }
  if (!members.some(member => member.userId === actorId && member.coupleId === coupleId)) {
    return { ok: false, reason: 'not-member' };
  }
  if (homes.some(home => home.ownerId === actorId && home.coupleId === coupleId)) {
    return { ok: false, reason: 'already-has-home' };
  }
  if (cost > balance) return { ok: false, reason: 'insufficient-funds' };
  const allowed = new Set(buildableCells.map(cellKey));
  const occupied = new Set(occupiedCells.map(cellKey));
  const cells = [];
  for (let dy = 0; dy < height; dy += 1) {
    for (let dx = 0; dx < width; dx += 1) {
      const x = origin.x + dx, y = origin.y + dy;
      if (!Number.isSafeInteger(x) || !Number.isSafeInteger(y)) return { ok: false, reason: 'invalid-input' };
      const cell = { x, y };
      if (!allowed.has(cellKey(cell))) return { ok: false, reason: 'not-buildable' };
      if (occupied.has(cellKey(cell))) return { ok: false, reason: 'occupied' };
      cells.push(cell);
    }
  }
  return { ok: true, home: { coupleId, ownerId: actorId, origin: { ...origin }, width, height }, cells, cost, balanceAfter: balance - cost };
}
