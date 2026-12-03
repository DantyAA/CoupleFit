import {FISH} from '../../fishing-store.mjs';

// Both scene layers use the same texture cache. Call either preload once per scene.
export {preloadFishTankSceneAssets as preloadFishPondSceneAssets} from './fish-tank-scene-layer.mjs';

const SWIM_POSITIONS = [[-.22,-.14],[.17,-.14],[-.17,.17],[.23,.18]];
const clamp = (value,low,high) => Math.max(low,Math.min(value,high));

function visibleWater(water,clip=water) {
  if (![water,clip].every(box => box && [box.x,box.y,box.width,box.height].every(Number.isFinite)
      && box.width > 0 && box.height > 0)) return null;
  const left = Math.max(water.x,clip.x);
  const top = Math.max(water.y,clip.y);
  const right = Math.min(water.x + water.width,clip.x + clip.width);
  const bottom = Math.min(water.y + water.height,clip.y + clip.height);
  if (right <= left || bottom <= top || ![right,bottom].every(Number.isFinite)) return null;
  return {left,top,right,bottom,width:right-left,height:bottom-top};
}

function expandedLayout(area,count,x,y) {
  const width = area.width * .88;
  const height = area.height * .76;
  const columns = Math.min(count,Math.max(1,Math.ceil(Math.sqrt(count * (width/height) * .65))));
  const rows = Math.ceil(count/columns);
  const cellWidth = width/columns;
  const cellHeight = height/rows;
  const centerX = clamp(x,area.left + width/2,area.right - width/2);
  const centerY = clamp(y,area.top + height/2,area.bottom - height/2);
  return {cellWidth,cellHeight,centerX,centerY,columns,rows};
}

/** Read-only Phaser layer. Each full render receives {pond:fishPondView(...), water, clip?, center?, depth}.
 * Rectangles use world pixels and top-left x/y; center defaults to the clipped water center.
 */
export function createFishPondSceneLayer(scene) {
  const reducedMotion = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
  const ponds = new Map();
  let elapsed = 0;
  let destroyed = false;

  function removeFish(node) {
    for (const fish of node.fish.values()) fish.sprite.destroy();
  }

  function positionFish(node, time) {
    const {left,top,right,bottom} = node.area;
    for (const fish of node.fish.values()) {
      const moveX = time ? Math.sin(time / 1300 + fish.phase * 1.8) * node.swayX : 0;
      const moveY = time ? Math.sin(time / 1750 + fish.phase * 2.2) * node.swayY : 0;
      const {baseX,baseY,halfWidth,halfHeight} = fish;
      fish.sprite.setPosition(clamp(baseX+moveX,left+halfWidth,right-halfWidth),
        clamp(baseY+moveY,top+halfHeight,bottom-halfHeight));
    }
  }

  function layout(node,{pond,center,depth},area) {
    node.area = area;
    const x = Number.isFinite(center?.x) ? center.x : area.left + area.width / 2;
    const y = Number.isFinite(center?.y) ? center.y : area.top + area.height / 2;
    const count = pond.adults + Number(Boolean(pond.readyFish));
    const grid = count && pond.capacity > SWIM_POSITIONS.length ? expandedLayout(area,count,x,y) : null;
    const widthLimit = Math.min(area.width * .19,grid ? grid.cellWidth * .68 : Infinity);
    const heightLimit = Math.min(area.height * .32,grid ? grid.cellHeight * .56 : Infinity);
    node.swayX = Math.min(area.width * .055,grid ? grid.cellWidth * .15 : Infinity);
    node.swayY = Math.min(area.height * .035,grid ? grid.cellHeight * .13 : Infinity);
    for (const [key,fish] of node.fish) {
      if (key === 'fry' ? pond.readyFish : key < pond.adults) continue;
      fish.sprite.destroy();
      node.fish.delete(key);
    }
    for (let index = 0; index < count; index++) {
      const juvenile = index === pond.adults;
      const key = juvenile ? 'fry' : index;
      const species = juvenile ? pond.readyFish : pond.species;
      const texture = `interior-fish-tank-${species}`;
      const canDraw = Object.hasOwn(FISH,species) && scene.textures.exists(texture);
      let fish = node.fish.get(key);
      if (fish && (fish.species !== species || !canDraw)) {
        fish.sprite.destroy();
        node.fish.delete(key);
        fish = null;
      }
      if (!canDraw) continue;
      if (!fish) {
        fish = {species,sprite:scene.add.image(0,0,texture).setOrigin(.5,.5)};
        node.fish.set(key,fish);
      }
      const {sprite} = fish;
      const scale = Math.min(widthLimit/sprite.width,heightLimit/sprite.height) * (juvenile ? .64 : 1);
      fish.halfWidth = sprite.width * scale / 2;
      fish.halfHeight = sprite.height * scale / 2;
      fish.phase = juvenile && !grid ? SWIM_POSITIONS.length - 1 : index;
      if (grid) {
        const row = Math.floor(index/grid.columns);
        const column = index % grid.columns;
        const rowCount = Math.min(grid.columns,count-row*grid.columns);
        fish.baseX = grid.centerX + (column-(rowCount-1)/2) * grid.cellWidth;
        fish.baseY = grid.centerY + (row-(grid.rows-1)/2) * grid.cellHeight;
      } else {
        const [offsetX,offsetY] = SWIM_POSITIONS[fish.phase];
        fish.baseX = x + area.width * offsetX;
        fish.baseY = y + area.height * offsetY;
      }
      sprite.setDisplaySize(fish.halfWidth*2,fish.halfHeight*2).setDepth(depth);
    }
    positionFish(node,reducedMotion?.matches ? 0 : elapsed);
  }

  function render(entries) {
    if (destroyed) return;
    const visible = new Set();
    for (const entry of entries) {
      const pond = entry?.pond;
      if (!pond || typeof pond.id !== 'string' || !pond.id || visible.has(pond.id) || !Number.isFinite(entry.depth)
          || !Number.isSafeInteger(pond.capacity) || pond.capacity < 1 || !Number.isSafeInteger(pond.adults)
          || pond.adults < 0 || pond.adults + Number(Boolean(pond.readyFish)) > pond.capacity) continue;
      const area = visibleWater(entry.water,entry.clip);
      if (!area) continue;
      visible.add(pond.id);
      let node = ponds.get(pond.id);
      if (!node) {
        node = {fish:new Map()};
        ponds.set(pond.id,node);
      }
      layout(node,entry,area);
    }
    for (const [id,node] of ponds) {
      if (visible.has(id)) continue;
      removeFish(node);
      ponds.delete(id);
    }
  }

  function update(deltaMs,{active=true}={}) {
    if (destroyed || !active || globalThis.document?.hidden) return;
    if (reducedMotion?.matches) elapsed = 0;
    else if (Number.isFinite(deltaMs) && deltaMs > 0) elapsed += Math.min(deltaMs,100);
    for (const node of ponds.values()) positionFish(node,elapsed);
  }

  function destroy() {
    if (destroyed) return;
    destroyed = true;
    for (const node of ponds.values()) removeFish(node);
    ponds.clear();
    scene.events.off('shutdown',destroy);
    scene.events.off('destroy',destroy);
  }

  scene.events.once('shutdown',destroy);
  scene.events.once('destroy',destroy);
  return Object.freeze({render,update,destroy});
}
