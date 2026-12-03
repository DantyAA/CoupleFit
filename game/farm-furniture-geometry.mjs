/** Shared world-space collision rule for fields and furniture.
 * A farm plot is a 48×48 square centred on its saved coordinates, including
 * old plots whose centres do not align with the current tile grid. Furniture
 * uses the same footprints as navigation and placement. Edge contact blocks
 * a new placement so that neighbouring objects cannot touch or overlap.
 * This module only inspects snapshots; it never changes existing saves.
 */
import {FARM_CELL} from './farm-geometry.mjs';
import {furnitureObstacles} from './furniture-collision.mjs';

export function farmFurnitureOverlap(plots, objects) {
  if (!Array.isArray(plots) || !Array.isArray(objects) ||
      plots.some(p => !p || typeof p !== 'object' || Array.isArray(p) ||
        !Number.isFinite(p.x) || !Number.isFinite(p.y)) ||
      objects.some(o => !o || typeof o !== 'object' || Array.isArray(o) ||
        typeof o.kind !== 'string' || typeof o.tileId !== 'string' ||
        typeof o.id !== 'string' || !o.id)) {
    throw new TypeError('Invalid farm or furniture snapshot');
  }
  // Validate the entire furniture snapshot, even when there are no plots or
  // an earlier rectangle already overlaps. Corrupt state must fail closed.
  const rectangles = furnitureObstacles(objects);
  const half = FARM_CELL / 2;
  return plots.some(p => {const hx=p.worldSignId?10:p.chestId?23:half,hy=p.worldSignId?7:p.chestId?14:half;return rectangles.some(r =>
    p.x - hx <= r.x + r.width && p.x + hx >= r.x &&
    p.y - hy <= r.y + r.height && p.y + hy >= r.y);});
}

export function plotOverlapsFurniture(plot, objects) {
  return farmFurnitureOverlap([plot], objects);
}
