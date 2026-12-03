import {TANK_CAPACITY} from './fish-tank-rules.mjs';

const TANK_TEXTURE = 'interior-fish-tank';
const TANK_URL = new URL('../../../assets/2d/fishing/family-aquarium.webp',import.meta.url).href;
const SPECIES_URLS = {
  blossomDace: new URL('../../../assets/2d/fishing/fish-blossom-dace.webp',import.meta.url).href,
  goldenCarp: new URL('../../../assets/2d/fishing/fish-golden-carp.webp',import.meta.url).href,
  moonGoby: new URL('../../../assets/2d/fishing/fish-moon-goby.webp',import.meta.url).href,
  reedPerch: new URL('../../../assets/2d/fishing/fish-reed-perch.webp',import.meta.url).href,
  silverMinnow: new URL('../../../assets/2d/fishing/fish-silver-minnow.webp',import.meta.url).href,
  starlightEel: new URL('../../../assets/2d/fishing/fish-starlight-eel.webp',import.meta.url).href
};

const fishKey = species => `interior-fish-tank-${species}`;

export function preloadFishTankSceneAssets(scene) {
  const textures = [[TANK_TEXTURE,TANK_URL],...Object.entries(SPECIES_URLS).map(([species,url]) => [fishKey(species),url])];
  for (const [key,url] of textures) {
    if (!scene.textures.exists(key)) scene.load.image(key,url);
  }
}

function validPlacement(entry) {
  const tank = entry?.tank;
  return tank && typeof tank.homeId === 'string' && tank.homeId &&
    typeof tank.furnitureId === 'string' && tank.furnitureId &&
    Array.isArray(tank.slots) && tank.slots.length === TANK_CAPACITY &&
    [entry.x,entry.y,entry.width,entry.depth].every(Number.isFinite) && entry.width > 0;
}

/** Presentation only. render() receives all visible {tank, x, y, width, depth, flipX} records.
 * tank is the host's fishTankView; x is centered, y is the bottom anchor. No sprites receive input.
 * The host supplies its scene update delta and may pause motion while the room is inactive.
 */
export function createFishTankSceneLayer(scene) {
  const reducedMotion = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
  const tanks = new Map();
  let destroyed = false;
  let elapsed = 0;

  function createNode(key, originY) {
    return scene.add.image(0,0,key).setOrigin(.5,originY);
  }

  function removeTank(node) {
    node.body.destroy();
    for (const fish of node.fish) fish?.sprite.destroy();
  }

  function positionFish(node, motionTime) {
    for (const [index,fish] of node.fish.entries()) {
      if (!fish) continue;
      const sway = motionTime ? Math.sin(motionTime / 1050 + index * 1.9) : 0;
      const bob = motionTime ? Math.sin(motionTime / 1500 + index * 2.2) : 0;
      fish.sprite.setPosition(fish.x + sway * node.width * .02, fish.y + bob * node.height * .028);
    }
  }

  function layoutTank(node, {tank,x,y,width,depth,flipX=false}) {
    const height = width * (297/896);
    node.width = width;
    node.height = height;
    node.body.setPosition(x,y).setDisplaySize(width,height).setDepth(depth).setFlipX(flipX);
    for (const [index,species] of tank.slots.entries()) {
      let fish = node.fish[index];
      if (fish && fish.species !== species) {
        fish.sprite.destroy();
        node.fish[index] = fish = null;
      }
      if (!fish && Object.hasOwn(SPECIES_URLS,species) && scene.textures.exists(fishKey(species))) {
        fish = {species,sprite:createNode(fishKey(species),.5)};
        node.fish[index] = fish;
      }
      if (!fish) continue;

      const direction = flipX ? -1 : 1;
      const slotOffset = (index - (TANK_CAPACITY - 1)/2) * .245;
      fish.x = x + width * slotOffset * direction;
      fish.y = y - height * (index % 2 === 0 ? .54 : .61);
      const {sprite} = fish;
      const scale = Math.min(width * .196 / sprite.width,height * .42 / sprite.height);
      sprite.setDisplaySize(sprite.width * scale,sprite.height * scale).setDepth(depth + .01).setFlipX(flipX);
    }
    positionFish(node,reducedMotion?.matches ? 0 : elapsed);
  }

  function render(entries) {
    if (destroyed) return;
    const keep = new Set();
    if (scene.textures.exists(TANK_TEXTURE)) {
      for (const entry of entries) {
        if (!validPlacement(entry)) continue;
        const key = JSON.stringify([entry.tank.homeId,entry.tank.furnitureId]);
        if (keep.has(key)) continue;
        keep.add(key);
        let node = tanks.get(key);
        if (!node) {
          node = {body:createNode(TANK_TEXTURE,1),fish:Array(TANK_CAPACITY).fill(null)};
          tanks.set(key,node);
        }
        layoutTank(node,entry);
      }
    }
    for (const [key,node] of tanks) {
      if (keep.has(key)) continue;
      removeTank(node);
      tanks.delete(key);
    }
  }

  function update(deltaMs, {active = true} = {}) {
    if (destroyed || !active || globalThis.document?.hidden) return;
    if (reducedMotion?.matches) elapsed = 0;
    else if (Number.isFinite(deltaMs) && deltaMs > 0) elapsed += Math.min(deltaMs,100);
    for (const node of tanks.values()) positionFish(node,elapsed);
  }

  function destroy() {
    if (destroyed) return;
    destroyed = true;
    for (const node of tanks.values()) removeTank(node);
    tanks.clear();
    scene.events.off('shutdown',destroy);
    scene.events.off('destroy',destroy);
  }

  scene.events.once('shutdown',destroy);
  scene.events.once('destroy',destroy);
  return Object.freeze({render,update,destroy});
}
