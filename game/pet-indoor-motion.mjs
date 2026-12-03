import {createCompanionFollow} from './companion-follow.mjs';

const validPoint = point => point && Number.isFinite(point.x) && Number.isFinite(point.y);

function createFurnitureInterests(room, navigator, pointForCell, footprintForItem, cellSize, navigationRadius) {
  const decoratedTables = new Set();
  for (const surface of room.surfaceItems ?? []) {
    if (surface.kind === 'flower_vase' || surface.kind === 'fruit_bowl') decoratedTables.add(surface.furnitureId);
  }
  const interests = [];
  for (const item of room.furniture) {
    const kind = item.kind === 'table' && decoratedTables.has(item.id) ? 'decorated-table' : item.kind;
    if (kind !== 'rug' && kind !== 'bench' && kind !== 'planter' && kind !== 'decorated-table') continue;
    const rect = footprintForItem(item);
    if (!rect) continue;
    const x = rect.x + rect.width / 2;
    const y = rect.y + rect.height / 2;
    const approachPoints = [];
    if (item.kind === 'rug') {
      const rows = Math.round(rect.height / cellSize.height);
      const cols = Math.round(rect.width / cellSize.width);
      for (let row = 0; row < rows; row++) {
        for (let col = 0; col < cols; col++) {
          approachPoints.push(pointForCell(item.x + col, item.y + row));
        }
      }
    } else {
      const dx = rect.width / 2 + navigationRadius + 4;
      const dy = rect.height / 2 + navigationRadius + 4;
      approachPoints.push({x:x-dx, y}, {x:x+dx, y}, {x, y:y-dy}, {x, y:y+dy});
    }
    // A rug may share tiles with solid furniture. The room navigator is the
    // authority for both its usable surface and the space beside solid pieces.
    const openPoints = approachPoints.filter(point => navigator.isWalkable(point));
    if (!openPoints.length) continue;
    interests.push({
      id: `indoor:${room.homeId}:${item.id}`, kind, x, y, approachPoints: openPoints,
    });
  }
  return interests;
}

function findArrival({doorway, width, height, pointForCell, navigator, spawnClearance}, owner) {
  const {x, y} = doorway;
  const entry = pointForCell(x, y);
  const candidates = [[x-1,y], [x+1,y], [x,y-1], [x,y+1], [x,y]];
  for (const [col, row] of candidates) {
    if (col < 0 || col >= width || row < 0 || row >= height) continue;
    const point = pointForCell(col, row);
    if (navigator.segmentClear(entry, point) &&
        Math.hypot(point.x-owner.x, point.y-owner.y) >= spawnClearance) return point;
  }
  return null;
}

/** Room motion in the host navigator's world pixels. The caller owns rendering
 * and supplies its frame clock. A geometry snapshot never grants occupancy. */
export function createIndoorPetMotion({speed = 155, stopDistance, resumeDistance, targetMovement = 16, rng = Math.random} = {}) {
  let geometry, position, follow;
  let closed = false, facingLeft = false;

  function pause() { follow = null; }

  function setGeometry({room, navigator, pointForCell, footprintForItem, cellSize, navigationRadius = 9} = {}) {
    if (closed) return;
    if (!room || typeof room.homeId !== 'string' || !Array.isArray(room.furniture) ||
        !validPoint(room.doorway) || !Number.isSafeInteger(room.width) || !Number.isSafeInteger(room.height) ||
        ![cellSize?.width, cellSize?.height].every(value => Number.isFinite(value) && value > 0) ||
        !Number.isFinite(navigationRadius) || navigationRadius < 0 ||
        typeof pointForCell !== 'function' || typeof footprintForItem !== 'function' ||
        !navigator || !['isWalkable', 'segmentClear', 'findPath'].every(method => typeof navigator[method] === 'function')) {
      throw new TypeError('Invalid indoor pet geometry');
    }
    const sameHome = geometry?.homeId === room.homeId;
    geometry = {
      homeId:room.homeId, doorway:{...room.doorway}, width:room.width, height:room.height,
      pointForCell, navigator, reachScale:Math.max(cellSize.width, cellSize.height) / 48,
      spawnClearance:Math.min(cellSize.width, cellSize.height) / 2,
      furnitureInterests:createFurnitureInterests(room, navigator, pointForCell, footprintForItem, cellSize, navigationRadius),
    };
    if (!sameHome || !navigator.isWalkable(position)) position = null;
    if (!sameHome) facingLeft = false;
    pause();
  }

  function step({owner, time, delta, visiting = true} = {}) {
    if (closed || !visiting || !geometry || !validPoint(owner)) { pause(); return null; }
    if (!Number.isFinite(time) || !Number.isFinite(delta) || delta < 0)
      throw new TypeError('Invalid indoor pet frame time');
    position ??= findArrival(geometry, owner);
    if (!position) return null;
    const starting = !follow;
    follow ??= createCompanionFollow({
      speed, targetMovement, rng, autonomous: true, farmCuriosity: true,
      stopDistance: stopDistance ?? 38 * geometry.reachScale,
      resumeDistance: resumeDistance ?? 62 * geometry.reachScale,
    });
    const result = follow.update({
      position, leader:owner, now:time, delta:starting ? 0 : delta, navigator:geometry.navigator,
      furnitureInterests:geometry.furnitureInterests,
    });
    const dx = result.position.x - position.x;
    if (Math.abs(dx) > .05) facingLeft = dx < 0;
    else if (result.lookAt && Math.abs(result.lookAt.x-position.x) > 2) facingLeft = result.lookAt.x < position.x;
    position = result.position;
    return {
      position:{...position}, moving:result.moving, facingLeft,
      pose:result.farmPose ?? (result.moving ? 'walk' : 'idle'),
      lookAt:result.lookAt, interestId:result.interestId,
    };
  }

  function close() {
    closed = true;
    pause();
    geometry = position = null;
  }

  return Object.freeze({setGeometry, step, pause, close});
}
