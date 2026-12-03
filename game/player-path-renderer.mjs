/** Connected, rendering-only view of locally placed stone paths.
 *
 * Uses a single world-aligned cobble texture and a geometry mask rather than a
 * separate texture per cell, so adjacent cells share the same texture phase.
 * No save, placement, collision or original decorative paths are changed.
 */
import {FARM_CELL, tileFromId} from './farm-geometry.mjs';
import {soilEdgeTopology} from './terrain-soil-edges.mjs';

/** Create after the `cobble` texture has loaded. Call update with the current
 * path snapshot after a successful load/write, and destroy on scene shutdown.
 * Paths with styles this renderer does not support remain untouched in storage.
 */
export function createPlayerPathRenderer(scene, {width, height, depth = -1, tileScale = .32, radius = 10} = {}) {
  if (!scene || !Number.isFinite(width) || width <= 0 || !Number.isFinite(height) || height <= 0 ||
      !Number.isFinite(tileScale) || tileScale <= 0 || !Number.isFinite(radius) || radius < 0) {
    throw new TypeError('Invalid path renderer options');
  }
  const shape = scene.make.graphics({x:0, y:0, add:false});
  const mask = shape.createGeometryMask();
  const texture = scene.add.tileSprite(0, 0, width, height, 'cobble')
    .setOrigin(0).setTileScale(tileScale).setDepth(depth).setMask(mask).setVisible(false);
  let destroyed = false;
  let lastStoneIds = null;
  return Object.freeze({
    update(snapshot) {
      if (destroyed) throw new Error('Path renderer has been destroyed');
      if (!snapshot || !Array.isArray(snapshot.tiles)) throw new TypeError('Invalid path snapshot');
      const ids = [...new Set(snapshot.tiles.filter(entry => entry?.style === 'stone' && tileFromId(entry.tileId)).map(entry => entry.tileId))];
      // Other farm changes also refresh the scene. Rebuild the path geometry
      // only when its actual layout changes, even across same-revision reloads.
      const layoutKey = JSON.stringify([...ids].sort());
      if (layoutKey === lastStoneIds) return;
      const topology = soilEdgeTopology(ids);
      shape.clear().fillStyle(0xffffff, 1);
      // Tiny overlap between cells prevents antialiasing cracks without
      // extending the outer boundary beyond the actual saved footprint.
      const overlap = .25;
      for (const id of ids) {
        const tile = tileFromId(id), {edges, corners} = topology.get(id);
        const left = tile.x - FARM_CELL / 2 - (edges.west ? 0 : overlap);
        const top = tile.y - FARM_CELL / 2 - (edges.north ? 0 : overlap);
        const right = tile.x + FARM_CELL / 2 + (edges.east ? 0 : overlap);
        const bottom = tile.y + FARM_CELL / 2 + (edges.south ? 0 : overlap);
        const r = Math.min(radius, FARM_CELL / 2);
        shape.fillRoundedRect(left, top, right - left, bottom - top, {
          tl: corners.northWest ? r : 0, tr: corners.northEast ? r : 0,
          br: corners.southEast ? r : 0, bl: corners.southWest ? r : 0
        });
      }
      texture.setVisible(ids.length > 0);
      lastStoneIds = layoutKey;
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      texture.clearMask();
      texture.destroy();
      mask.destroy();
      shape.destroy();
    }
  });
}
