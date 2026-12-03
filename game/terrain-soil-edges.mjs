/** Rendering-only topology for connected soil. The result never edits saves or
 * decides whether land is tillable. All neighbours use the existing 48px grid;
 * legacy free-position plots remain independent until explicitly migrated.
 *
 * The four bits are north=1, east=2, south=4, west=8. A renderer can hide
 * shared borders and draw rounded outside corners from `corners`. If a diagonal
 * neighbour is absent between two connected sides, `innerCorners` identifies
 * the exposed concave corner. IDs outside the world are ignored.
 */
import {tileFromId, FARM_CELL} from './farm-geometry.mjs';

const SIDES = Object.freeze([
  ['north', 0, -1, 1], ['east', 1, 0, 2],
  ['south', 0, 1, 4], ['west', -1, 0, 8]
]);
const CORNERS = Object.freeze([
  ['northWest', 'north', 'west', -1, -1],
  ['northEast', 'north', 'east', 1, -1],
  ['southEast', 'south', 'east', 1, 1],
  ['southWest', 'south', 'west', -1, 1]
]);

export function soilEdgeTopology(ids) {
  if (!Array.isArray(ids)) throw new TypeError('Expected an array of soil IDs');
  const cells = new Map();
  for (const id of ids) {
    if (typeof id !== 'string') throw new TypeError('Invalid soil ID');
    const tile = tileFromId(id);
    if (tile) cells.set(id, tile);
  }
  const result = new Map();
  for (const [id, tile] of cells) {
    const col = Math.floor(tile.x / FARM_CELL), row = Math.floor(tile.y / FARM_CELL);
    const has = (dx, dy) => cells.has(`tile-${col + dx}-${row + dy}`);
    const neighbours = {}, edges = {};
    let mask = 0;
    for (const [side, dx, dy, bit] of SIDES) {
      neighbours[side] = has(dx, dy);
      edges[side] = !neighbours[side];
      if (neighbours[side]) mask |= bit;
    }
    const corners = {}, innerCorners = {};
    for (const [corner, a, b, dx, dy] of CORNERS) {
      corners[corner] = !neighbours[a] && !neighbours[b];
      innerCorners[corner] = neighbours[a] && neighbours[b] && !has(dx, dy);
    }
    result.set(id, {mask, edges, corners, innerCorners});
  }
  return result;
}
