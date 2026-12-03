/** Collision footprints for placed furniture. Coordinates are world pixels;
 * the visual image may extend above the footprint, which covers its feet.
 * This module never writes the construction save or creates Phaser objects.
 */
import {tileFromId} from './farm-geometry.mjs';
import {createNavigator} from './pathfinding.mjs';

const petInterestsByNavigator = new WeakMap();
const emptyPetInterests = Object.freeze([]);

export function getFurniturePetInterests(navigator) {
  return petInterestsByNavigator.get(navigator) ?? emptyPetInterests;
}

// Bench is displayed at 74 x 50 with origin (.5, .8). The remaining shapes
// reserve space for catalogued items whose final visual proportions may change.
export const FURNITURE_FOOTPRINTS = Object.freeze({
  bench: Object.freeze({width:60, height:18, offsetY:0}),
  lantern: Object.freeze({width:22, height:18, offsetY:0}),
  planter: Object.freeze({width:40, height:22, offsetY:0})
});

// Local farm facilities are not entries in the shared-home furniture catalog.
// Keep that existing catalog aligned with its server geometry contract.
export const FARM_FACILITY_FOOTPRINTS = Object.freeze({
  workbench:Object.freeze({width:48,height:28,offsetY:0}),
  fish_pond:Object.freeze({width:132,height:70,offsetY:0}),
  silo:Object.freeze({width:40,height:34,offsetY:0})
});
const placedFootprints=Object.freeze({...FURNITURE_FOOTPRINTS,...FARM_FACILITY_FOOTPRINTS});

export function validFurnitureOrientation(kind, orientation) {
  return Object.hasOwn(placedFootprints, kind) &&
    (orientation === undefined || orientation === 'normal' || (kind === 'bench' && orientation === 'side'));
}

export function furnitureObstacles(objects) {
  if (!Array.isArray(objects)) throw new TypeError('Furniture must be an array');
  return objects.map(object => {
    const footprint = object && Object.hasOwn(placedFootprints, object.kind)
      ? placedFootprints[object.kind] : null;
    const tile = object && tileFromId(object.tileId);
    if (!footprint || !tile || typeof object.id !== 'string' || !object.id || !validFurnitureOrientation(object.kind, object.orientation)) {
      throw new TypeError('Invalid furniture');
    }
    const width = object.orientation === 'side' ? footprint.height : footprint.width;
    const height = object.orientation === 'side' ? footprint.width : footprint.height;
    return {id:object.id, x:tile.x-width/2,
      y:tile.y+footprint.offsetY-height/2, width, height};
  });
}

/** Test before placement/movement, using the actor physics-body centre, not
 * its sprite anchor. Contact counts as overlap; this matches navigator's
 * conservative rectangle expansion and avoids placing a blocker on an actor. */
export function furnitureOverlapsActor(objects, center, radius = 20) {
  if (!center || !Number.isFinite(center.x) || !Number.isFinite(center.y) || !Number.isFinite(radius) || radius < 0)
    throw new TypeError('Invalid actor');
  return furnitureObstacles(objects).some(r => center.x >= r.x-radius && center.x <= r.x+r.width+radius &&
    center.y >= r.y-radius && center.y <= r.y+r.height+radius);
}

/** Rebuild a snapshot after every confirmed place, move or remove. Callers
 * should cancel/replan any active route when replacing a snapshot and rebuild
 * Phaser static collision bodies using the returned furniture rectangles. */
export function createFurnitureNavigation({objects, obstacles = [], ...options}) {
  const furniture = furnitureObstacles(objects);
  const navigator = createNavigator({...options, obstacles:[...obstacles, ...furniture]});
  const clearance = (options.radius ?? 0) + 4;
  const interests = [];
  for (const [index, object] of objects.entries()) {
    if (object.kind !== 'bench' && object.kind !== 'planter') continue;
    const footprint = furniture[index];
    const x = footprint.x + footprint.width / 2;
    const y = footprint.y + footprint.height / 2;
    const approachPoints = [
      {x:footprint.x - clearance, y},
      {x:footprint.x + footprint.width + clearance, y},
      {x, y:footprint.y - clearance},
      {x, y:footprint.y + footprint.height + clearance},
    ];
    interests.push(Object.freeze({
      id:`furniture:${object.id}`,
      kind:object.kind,
      x,
      y,
      approachPoints:Object.freeze(approachPoints.map(point => Object.freeze(point))),
    }));
  }
  petInterestsByNavigator.set(navigator, Object.freeze(interests));
  return {furniture, navigator};
}
