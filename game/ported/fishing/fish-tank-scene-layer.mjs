import {createProjectTankFishMotion,TANK_MOTION_BOUNDS} from '../../tank-fish-motion-host.mjs';
import {FishTankError,TANK_CAPACITY} from './fish-tank-rules.mjs';
import {layoutTankBottomItems} from './tank-bottom-layout.mjs';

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

function bottomPlacements({tank,x,y,width,depth,flipX=false,bottom},height) {
  const bounds = bottom?.bounds;
  if (!bounds || ![bounds.x,bounds.y,bounds.width,bounds.height].every(Number.isFinite) ||
      bounds.x < 0 || bounds.y < 0 || bounds.width <= 0 || bounds.height <= 0 ||
      bounds.x + bounds.width > 1 || bounds.y + bounds.height > 1) return [];
  const left = flipX ? 1-bounds.x-bounds.width : bounds.x;
  try {
    return layoutTankBottomItems({
      homeId:tank.homeId,furnitureId:tank.furnitureId,depth:depth+.005,flipX,
      bounds:{x:x-width/2+left*width,y:y-height+bounds.y*height,width:bounds.width*width,height:bounds.height*height},
      slots:bottom.slots,contents:bottom.contents,catalog:bottom.catalog
    }).placements;
  } catch (error) {
    if (!(error instanceof FishTankError)) throw error;
    return [];
  }
}

/** Presentation only. render() receives all visible {tank, x, y, width, depth, flipX, bottom?} records.
 * tank is the host's fishTankView; x is centered, y is the bottom anchor. No sprites receive input.
 * bottom optionally supplies {bounds, slots, contents, catalog}; bounds are relative to the unmirrored tank image.
 * The host registers approved textures and optional frames before using their keys in catalog.
 * The host supplies its scene update delta and may pause motion while the room is inactive.
 */
export function createFishTankSceneLayer(scene) {
  const reducedMotion = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
  const tanks = new Map();
  let destroyed = false;
  let elapsed = 0;

  function createNode(key, originY, frame) {
    return scene.add.image(0,0,key,frame).setOrigin(.5,originY);
  }

  function removeTank(node) {
    node.body.destroy();node.bubbleGraphics.destroy();node.mask.destroy();node.maskShape.destroy();
    for (const fish of node.fish) fish?.sprite.destroy();
    for (const item of node.bottom.values()) item.sprite.destroy();
  }

  function syncBottomItems(node, placements) {
    const keep = new Set();
    for (const item of placements) {
      const {slotId,textureKey,frame} = item;
      if (!scene.textures.exists(textureKey) || (frame !== undefined && !scene.textures.get(textureKey).has(frame))) continue;
      keep.add(slotId);
      let placed = node.bottom.get(slotId);
      if (!placed || placed.textureKey !== textureKey || placed.frame !== frame) {
        placed?.sprite.destroy();
        placed = {textureKey,frame,sprite:createNode(textureKey,1,frame)};
        node.bottom.set(slotId,placed);
      }
      placed.sprite.setPosition(item.x,item.y).setDisplaySize(item.width,item.height).setDepth(item.depth).setFlipX(item.flipX);
    }
    for (const [slotId,{sprite}] of node.bottom) {
      if (keep.has(slotId)) continue;
      sprite.destroy();
      node.bottom.delete(slotId);
    }
  }

  function glassRect(node){return{x:node.x-node.width*.47,y:node.y-node.height*.84,width:node.width*.94,height:node.height*.69};}
  function project(node,x,y){const r=glassRect(node);return{x:r.x+(node.flipX?1-x/TANK_MOTION_BOUNDS.width:x/TANK_MOTION_BOUNDS.width)*r.width,y:r.y+y/TANK_MOTION_BOUNDS.height*r.height};}
  function positionFish(node) {
    for(const fish of node.fish){if(!fish)continue;const q=fish.motion.position(),p=project(node,q.x,q.y);fish.sprite.setPosition(p.x,p.y).setFlipX(node.flipX===fish.motion.state.facingLeft);}
  }
  function bubbles(node,deltaMs){const r=glassRect(node),g=node.bubbleGraphics;g.clear().lineStyle(.7,0xf0fff1,.65);node.bubbles=node.bubbles.filter(b=>{b.y-=deltaMs*.006;b.life-=deltaMs;if(b.life<=0||b.y<r.y)return false;g.strokeCircle(b.x,b.y,b.radius);return true;});}

  function layoutTank(node, entry) {
    const {tank,x,y,width,depth,flipX=false} = entry;
    const height = width * (297/896);
    node.width = width;
    node.height = height;node.x=x;node.y=y;node.flipX=flipX;const glass=glassRect(node);node.maskShape.clear().fillStyle(0xffffff).fillRect(glass.x,glass.y,glass.width,glass.height);node.bubbleGraphics.setDepth(depth+.02);node.bubbles=[];
    node.body.setPosition(x,y).setDisplaySize(width,height).setDepth(depth).setFlipX(flipX);
    for (const [index,species] of tank.slots.entries()) {
      let fish = node.fish[index];
      if (fish && fish.species !== species) {
        fish.sprite.destroy();
        node.fish[index] = fish = null;
      }
      if (!fish && Object.hasOwn(SPECIES_URLS,species) && scene.textures.exists(fishKey(species))) {
        fish = {species,sprite:createNode(fishKey(species),.5).setMask(node.mask),motion:createProjectTankFishMotion({homeId:tank.homeId,furnitureId:tank.furnitureId,species,slot:index,tilesWide:2})};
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
    positionFish(node);
    syncBottomItems(node,bottomPlacements(entry,height));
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
          const maskShape=scene.make.graphics({add:false}),mask=maskShape.createGeometryMask(),bubbleGraphics=scene.add.graphics().setMask(mask);node = {body:createNode(TANK_TEXTURE,1),fish:Array(TANK_CAPACITY).fill(null),bottom:new Map(),maskShape,mask,bubbleGraphics,bubbles:[]};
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
    if(reducedMotion?.matches)return;
    if(!Number.isFinite(deltaMs)||deltaMs<=0)return;
    const dt=Math.min(deltaMs,100);elapsed+=dt;
    for(const node of tanks.values()){
      for(const fish of node.fish){if(!fish)continue;for(const effect of fish.motion.advance(dt)){if(effect.type!=='appendTankBubble'||node.bubbles.length>=24)continue;const p=project(node,effect.bubble.x,TANK_MOTION_BOUNDS.height-effect.bubble.y-effect.bubble.z*4);node.bubbles.push({...p,radius:Math.max(.65,node.width*.006),life:1800});}}
      positionFish(node);bubbles(node,dt);
    }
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
