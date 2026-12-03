/** Rendering-only view of the original farm paths and locally removed cells.
 * The cobblestones use the same world-aligned texture and capsule geometry as
 * the former static scene. A second world-aligned copy of the ground covers
 * removed cells, revealing the same seasonal grass already underneath. This
 * keeps the rendering compatible with Phaser's Canvas and WebGL geometry masks.
 * Callers own validation, persistence, collision and game objects.
 */
import {FARM_CELL, tileFromId} from './farm-geometry.mjs';
import {createPathEdgeRenderer} from './path-edge-renderer.mjs';
import {ORIGINAL_PATH_SEGMENTS, originalPathIntersectsRect} from './original-paths.mjs';

export function createOriginalPathRenderer(scene, {width, height, depth = -2, tileScale = .32, groundTexture = 'grass', groundScale = .35} = {}) {
  if (!scene || !Number.isFinite(width) || width <= 0 || !Number.isFinite(height) || height <= 0 ||
      !Number.isFinite(depth) || !Number.isFinite(tileScale) || tileScale <= 0 ||
      typeof groundTexture !== 'string' || !groundTexture || !Number.isFinite(groundScale) || groundScale <= 0) {
    throw new TypeError('Invalid original path renderer options');
  }
  const pathShape = scene.make.graphics({x:0, y:0, add:false});
  for (const {a,b,radius} of ORIGINAL_PATH_SEGMENTS) {
    pathShape.lineStyle(radius * 2, 0xffffff, 1).beginPath().moveTo(...a).lineTo(...b).strokePath();
    pathShape.fillStyle(0xffffff,1).fillCircle(...a,radius).fillCircle(...b,radius);
  }
  const pathMask = pathShape.createGeometryMask();
  const road = scene.add.tileSprite(0,0,width,height,'cobble').setOrigin(0).setTileScale(tileScale).setDepth(depth).setMask(pathMask);
  const removedShape = scene.make.graphics({x:0,y:0,add:false});
  const removedMask = removedShape.createGeometryMask();
  const ground = scene.add.tileSprite(0,0,width,height,groundTexture).setOrigin(0).setTileScale(groundScale).setDepth(depth + .01).setMask(removedMask).setVisible(false);
  const verge=createPathEdgeRenderer(scene,{depth:depth+.005,groundTexture,groundScale});
  const bounds=ORIGINAL_PATH_SEGMENTS.map(({a,b,radius:r})=>({x:Math.min(a[0],b[0])-r,y:Math.min(a[1],b[1])-r,width:Math.abs(a[0]-b[0])+r*2,height:Math.abs(a[1]-b[1])+r*2}));
  const draw=ctx=>{for(const {a,b,radius} of ORIGINAL_PATH_SEGMENTS){ctx.lineWidth=radius*2;ctx.lineCap='round';ctx.strokeStyle='#fff';ctx.beginPath();ctx.moveTo(...a);ctx.lineTo(...b);ctx.stroke()}};
  const updateVerge=()=>verge.update({key:'original-capsules',bounds,draw,ground:groundTexture});
  updateVerge();
  let layoutKey = null, destroyed = false;
  return Object.freeze({
    update(removedIds) {
      if (destroyed) throw new Error('Original path renderer has been destroyed');
      if (!Array.isArray(removedIds) || new Set(removedIds).size !== removedIds.length) throw new TypeError('Invalid removed path state');
      const tiles = removedIds.map(id => {
        const tile = typeof id === 'string' && tileFromId(id);
        if (!tile || tile.id !== id || !originalPathIntersectsRect({x:tile.x-FARM_CELL/2,y:tile.y-FARM_CELL/2,width:FARM_CELL,height:FARM_CELL})) throw new TypeError('Invalid removed path tile');
        return tile;
      });
      const nextKey = JSON.stringify([...removedIds].sort());
      if (nextKey === layoutKey) return;
      removedShape.clear().fillStyle(0xffffff,1);
      for (const tile of tiles) removedShape.fillRect(tile.x-FARM_CELL/2,tile.y-FARM_CELL/2,FARM_CELL,FARM_CELL);
      ground.setVisible(tiles.length > 0);
      layoutKey = nextKey;
    },
    // Call whenever the base ground texture changes with the season. Both
    // tile sprites must share origin, position, size and tile scale to align.
    setGroundTexture(key) {
      if (destroyed) throw new Error('Original path renderer has been destroyed');
      if (typeof key !== 'string' || !key) throw new TypeError('Invalid ground texture');
      ground.setTexture(key).setTileScale(groundScale);
      groundTexture=key;updateVerge();
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      verge.destroy();
      road.clearMask(); road.destroy(); pathMask.destroy(); pathShape.destroy();
      ground.clearMask(); ground.destroy(); removedMask.destroy(); removedShape.destroy();
    }
  });
}
