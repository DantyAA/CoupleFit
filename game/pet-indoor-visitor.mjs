import {createCompanionFollow} from './companion-follow.mjs';
import {INTERIOR_CATALOG} from './interior-layout.mjs';
import {createNavigator} from './pathfinding.mjs';
import catArt from '../assets/2d/silver-cat.png';
import './pet-indoor-visitor.css';

const tileSize = 48;
const petRadius = 9;
const isCell = (point, room) => point && Number.isFinite(point.x) && Number.isFinite(point.y) &&
  point.x >= 0 && point.x < room.width && point.y >= 0 && point.y < room.height;
const tileCenter = ({x, y}) => ({x: (x + .5) * tileSize, y: (y + .5) * tileSize});

function buildNavigator(room, occupied) {
  const obstacles = [];
  for (const tile of occupied) {
    const coordinates = typeof tile === 'string' && /^(\d+),(\d+)$/.exec(tile);
    if (!coordinates) return null;
    const point = {x: Number(coordinates[1]), y: Number(coordinates[2])};
    if (!isCell(point, room)) return null;
    obstacles.push({x: point.x * tileSize, y: point.y * tileSize, width: tileSize, height: tileSize});
  }
  return createNavigator({
    width: room.width * tileSize, height: room.height * tileSize,
    radius: petRadius, cellSize: tileSize / 2, obstacles,
  });
}

function createFurnitureInterests(room, navigator) {
  const interests = [];
  for (const item of room.furniture) {
    if (item.kind !== 'rug' && item.kind !== 'bench' && item.kind !== 'planter') continue;
    const spec = INTERIOR_CATALOG[item.kind];
    const turned = item.rotation % 180 !== 0;
    const width = turned ? spec.height : spec.width;
    const height = turned ? spec.width : spec.height;
    const x = (item.x + width / 2) * tileSize;
    const y = (item.y + height / 2) * tileSize;
    const approachPoints = [];
    if (item.kind === 'rug') {
      for (let row = item.y; row < item.y + height; row++) {
        for (let col = item.x; col < item.x + width; col++) {
          approachPoints.push(tileCenter({x:col, y:row}));
        }
      }
    } else {
      const dx = width * tileSize / 2 + petRadius + 4;
      const dy = height * tileSize / 2 + petRadius + 4;
      approachPoints.push({x:x-dx, y}, {x:x+dx, y}, {x, y:y-dy}, {x, y:y+dy});
    }
    // A rug may share tiles with solid furniture. The room navigator is the
    // authority for both its usable surface and the space beside solid pieces.
    const openPoints = approachPoints.filter(point => navigator.isWalkable(point));
    if (!openPoints.length) continue;
    interests.push(Object.freeze({
      id: `indoor:${room.homeId}:${item.id}`, kind: item.kind, x, y,
      approachPoints: Object.freeze(openPoints.map(point => Object.freeze(point))),
    }));
  }
  return Object.freeze(interests);
}

function findArrival(doorway, owner, navigator) {
  const candidates = [
    {x: doorway.x - 1, y: doorway.y}, {x: doorway.x + 1, y: doorway.y},
    {x: doorway.x, y: doorway.y - 1}, {x: doorway.x, y: doorway.y + 1}, doorway,
  ];
  return candidates.map(tileCenter).find(point => navigator.isWalkable(point) &&
    Math.hypot(point.x - owner.x, point.y - owner.y) >= tileSize / 2);
}

/** Mount element alongside the owner's sprite, inside the same floor layer.
 * Room and blocked tiles come from the host; coordinates may be fractional
 * while the owner walks. This visitor has no effects on room occupancy or saves.
 */
export function createIndoorPetVisitor() {
  const element = document.createElement('div');
  element.className = 'pet-indoor-visitor';
  element.hidden = true;
  const sprite = document.createElement('img');
  sprite.src = catArt;
  sprite.alt = '团团';
  sprite.draggable = false;
  element.append(sprite);

  let geometry, owner, position, follow;
  let requestId = null, lastFrame = null, closed = false;

  function pause() {
    if (requestId !== null) cancelAnimationFrame(requestId);
    requestId = null;
    lastFrame = null;
    follow = null;
    delete element.dataset.pose;
    element.hidden = true;
  }

  function refreshGeometry(room, blocked) {
    const key = JSON.stringify([room.homeId, room.revision, room.width, room.height, room.doorway.x, room.doorway.y]);
    const sameRoom = geometry?.key === key;
    if (sameRoom && geometry.source === blocked) return true;
    const occupied = new Set(blocked);
    if (sameRoom && occupied.size === geometry.occupied.size &&
        [...occupied].every(tile => geometry.occupied.has(tile))) {
      geometry.source = blocked;
      return true;
    }
    const navigator = buildNavigator(room, occupied);
    if (!navigator) return false;
    const sameHome = geometry?.homeId === room.homeId;
    geometry = {
      key, homeId: room.homeId, width: room.width, height: room.height, source: blocked, occupied, navigator,
      furnitureInterests: createFurnitureInterests(room, navigator),
    };
    if (!sameHome || !navigator.isWalkable(position)) position = findArrival(room.doorway, owner, navigator);
    return true;
  }

  function draw() {
    const x = position.x / tileSize, y = position.y / tileSize;
    element.style.left = `${x / geometry.width * 100}%`;
    element.style.top = `${(y + .5) / geometry.height * 100}%`;
    element.style.width = `${.72 / geometry.width * 100}%`;
    element.style.zIndex = String(4 + Math.floor(y - .5));
  }

  function tick(now) {
    requestId = null;
    if (!element.isConnected) { pause(); return; }
    const delta = lastFrame === null ? 0 : now - lastFrame;
    lastFrame = now;
    const result = follow.update({
      position, leader: owner, now, delta, navigator: geometry.navigator,
      furnitureInterests: geometry.furnitureInterests,
    });
    const pose=result.farmPose || (result.moving?'walk':'idle');
    if(element.dataset.pose!==pose)element.dataset.pose=pose;
    const dx = result.position.x - position.x;
    if (Math.abs(dx) > .05) sprite.classList.toggle('pet-indoor-visitor-facing-left', dx < 0);
    else if (result.lookAt && Math.abs(result.lookAt.x - position.x) > 2) {
      sprite.classList.toggle('pet-indoor-visitor-facing-left', result.lookAt.x < position.x);
    }
    if (result.moving) {
      position = result.position;
      draw();
    }
    requestId = requestAnimationFrame(tick);
  }

  function update({room, blocked, owner: ownerCell, visiting} = {}) {
    if (closed) return;
    if (!visiting || !element.isConnected || !room || !Number.isSafeInteger(room.width) || !Number.isSafeInteger(room.height) ||
        !Array.isArray(room.furniture) || !isCell(ownerCell, room) || !isCell(room.doorway, room) ||
        typeof blocked?.[Symbol.iterator] !== 'function') {
      pause();
      return;
    }
    owner = tileCenter(ownerCell);
    const previousGeometry = geometry;
    if (!refreshGeometry(room, blocked)) { pause(); return; }
    position ??= findArrival(room.doorway, owner, geometry.navigator);
    if (!position) { pause(); return; }
    if (element.hidden || previousGeometry !== geometry) {
      element.hidden = false;
      draw();
    }
    if (requestId === null) {
      follow = createCompanionFollow({
        speed: 155, stopDistance: 38, resumeDistance: 62, targetMovement: 16, farmCuriosity: true,
      });
      requestId = requestAnimationFrame(tick);
    }
  }

  function close() {
    if (closed) return;
    closed = true;
    pause();
    element.remove();
    geometry = owner = position = null;
  }

  return Object.freeze({element, update, close});
}
