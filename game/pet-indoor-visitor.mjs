import {INTERIOR_CATALOG} from './interior-layout.mjs';
import {createNavigator} from './pathfinding.mjs';
import {createIndoorPetMotion} from './pet-indoor-motion.mjs';
import catArt from '../assets/2d/silver-cat.png';
import './pet-indoor-visitor.css';

const tileSize = 48;
const petRadius = 9;
const cellSize = Object.freeze({width:tileSize, height:tileSize});
const isCell = (point, room) => point && Number.isFinite(point.x) && Number.isFinite(point.y) &&
  point.x >= 0 && point.x < room.width && point.y >= 0 && point.y < room.height;
const pointForCell = (x, y) => ({x:(x + .5) * tileSize, y:(y + .5) * tileSize});

function footprintForItem(item) {
  const spec = INTERIOR_CATALOG[item.kind];
  const turned = item.rotation % 180 !== 0;
  return {
    x:item.x * tileSize, y:item.y * tileSize,
    width:(turned ? spec.height : spec.width) * tileSize,
    height:(turned ? spec.width : spec.height) * tileSize,
  };
}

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

  const motion = createIndoorPetMotion();
  let geometry, owner;
  let requestId = null, lastFrame = null, closed = false;

  function pause() {
    if (requestId !== null) cancelAnimationFrame(requestId);
    requestId = null;
    lastFrame = null;
    motion.pause();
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
    motion.setGeometry({room, navigator, pointForCell, footprintForItem, cellSize, navigationRadius:petRadius});
    geometry = {key, width:room.width, height:room.height, source:blocked, occupied};
    return true;
  }

  function draw(frame, reposition = false) {
    if (!frame) { pause(); return false; }
    if (element.dataset.pose !== frame.pose) element.dataset.pose = frame.pose;
    sprite.classList.toggle('pet-indoor-visitor-facing-left', frame.facingLeft);
    if (!reposition && !element.hidden && !frame.moving) return true;
    element.hidden = false;
    const {position} = frame;
    const x = position.x / tileSize, y = position.y / tileSize;
    element.style.left = `${x / geometry.width * 100}%`;
    element.style.top = `${(y + .5) / geometry.height * 100}%`;
    element.style.width = `${.72 / geometry.width * 100}%`;
    element.style.zIndex = String(4 + Math.floor(y - .5));
    return true;
  }

  function tick(now) {
    requestId = null;
    if (!element.isConnected) { pause(); return; }
    const delta = lastFrame === null ? 0 : now - lastFrame;
    lastFrame = now;
    if (draw(motion.step({owner, time:now, delta}))) requestId = requestAnimationFrame(tick);
  }

  function update({room, blocked, owner: ownerCell, visiting} = {}) {
    if (closed) return;
    if (!visiting || !element.isConnected || !room || !Number.isSafeInteger(room.width) || !Number.isSafeInteger(room.height) ||
        !Array.isArray(room.furniture) || !isCell(ownerCell, room) || !isCell(room.doorway, room) ||
        typeof blocked?.[Symbol.iterator] !== 'function') {
      pause();
      return;
    }
    owner = pointForCell(ownerCell.x, ownerCell.y);
    const previousGeometry = geometry;
    if (!refreshGeometry(room, blocked)) { pause(); return; }
    if (element.hidden || previousGeometry !== geometry) {
      if (!draw(motion.step({owner, time:performance.now(), delta:0}), true)) return;
    }
    if (requestId === null) requestId = requestAnimationFrame(tick);
  }

  function close() {
    if (closed) return;
    closed = true;
    pause();
    motion.close();
    element.remove();
    geometry = owner = null;
  }

  return Object.freeze({element, update, close});
}
