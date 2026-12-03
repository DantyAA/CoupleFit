/**
 * Phaser 3 Tiled region loader. The host owns scene transitions, input,
 * persistence, actor placement and assets. No map or third-party art is bundled.
 *
 * Tiled rectangle objects on `Portals` use string properties `destination`
 * and `spawn`; point objects on `Spawns` use their object name as their ID.
 * Collision is opt-in: set tile property `collides` to boolean true in Tiled.
 */
const finite = value => typeof value === 'number' && Number.isFinite(value);
const properties = object => Object.fromEntries((object.properties || []).map(({name, value}) => [name, value]));

function objectLayer(map, name) {
  return map.getObjectLayer(name)?.objects || [];
}

/** Parse authored portals and spawns; malformed objects fail before they can be used. */
export function readTiledRegionObjects(map, {portalLayer = 'Portals', spawnLayer = 'Spawns'} = {}) {
  const spawns = Object.create(null);
  for (const object of objectLayer(map, spawnLayer)) {
    if (!object.name || Object.hasOwn(spawns, object.name) || !object.point ||
        !finite(object.x) || !finite(object.y) || object.rotation) {
      throw new Error(`Invalid Tiled spawn: ${object.name || '(unnamed)'}`);
    }
    spawns[object.name] = Object.freeze({x: object.x, y: object.y});
  }
  const ids = new Set();
  const portals = objectLayer(map, portalLayer).map(object => {
    const props = properties(object);
    if (!object.name || ids.has(object.name) || object.point || object.ellipse || object.polygon || object.polyline ||
        object.rotation || !finite(object.x) || !finite(object.y) ||
        !finite(object.width) || object.width <= 0 || !finite(object.height) || object.height <= 0 ||
        typeof props.destination !== 'string' || !props.destination.trim() ||
        typeof props.spawn !== 'string' || !props.spawn.trim()) {
      throw new Error(`Invalid Tiled portal: ${object.name || '(unnamed)'}`);
    }
    ids.add(object.name);
    return Object.freeze({id: object.name, x: object.x, y: object.y,
      width: object.width, height: object.height, destination: props.destination, spawn: props.spawn});
  });
  return Object.freeze({spawns: Object.freeze(spawns), portals: Object.freeze(portals)});
}

/**
 * Build layers using Phaser's built-in Tiled support. Each tileset entry is
 * {name: Tiled tileset name, imageKey: preloaded Phaser texture key}; each
 * layer is {name, depth?, collides?}. The host must preload map and textures.
 * The returned destroy() is idempotent and removes created layers and map.
 */
export function createTiledRegion(scene, {mapKey, tilesets, layers, portalLayer, spawnLayer}) {
  if (!scene?.make?.tilemap || !scene?.cache?.tilemap?.exists(mapKey)) throw new Error(`Tiled map not loaded: ${mapKey}`);
  if (!Array.isArray(tilesets) || !tilesets.length || !Array.isArray(layers) || !layers.length)
    throw new Error('Tiled tilesets and layers are required');
  const map = scene.make.tilemap({key: mapKey});
  const created = [];
  let destroyed = false;
  const destroy = () => {
    if (destroyed) return;
    destroyed = true;
    // Tilemap.destroy() also destroys its created TilemapLayers.
    map.destroy();
  };
  try {
    const images = tilesets.map(({name, imageKey}) => {
      if (!scene.textures.exists(imageKey)) throw new Error(`Tiled texture not loaded: ${imageKey}`);
      const image = map.addTilesetImage(name, imageKey);
      if (!image) throw new Error(`Tiled tileset not found: ${name}`);
      return image;
    });
    const objects = readTiledRegionObjects(map, {portalLayer, spawnLayer});
    for (const config of layers) {
      const layer = map.createLayer(config.name, images, 0, 0);
      if (!layer) throw new Error(`Tiled layer not found: ${config.name}`);
      created.push(layer);
      if (config.depth !== undefined) layer.setDepth(config.depth);
      if (config.collides) layer.setCollisionByProperty({collides: true});
    }
    return Object.freeze({map, layers: Object.freeze([...created]), ...objects, destroy});
  } catch (error) {
    destroy();
    throw error;
  }
}

/** Portal lookup is intentionally side-effect-free; host validates destination and arrival. */
export function portalAt(portals, point) {
  if (!finite(point?.x) || !finite(point?.y)) return null;
  return portals.find(p => point.x >= p.x && point.y >= p.y &&
    point.x < p.x + p.width && point.y < p.y + p.height) || null;
}
