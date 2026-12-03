import {createPondSilhouette,updatePondSilhouette,pondSilhouettePose,createJumpingPondFish,updateJumpingPondFish,jumpingPondFishPose} from './pond-fish-motion.mjs';
import {FISH} from '../../fishing-store.mjs';
import {preloadFishTankSceneAssets} from './fish-tank-scene-layer.mjs';
import {POND_ROE_ITEM_ID} from './pond-production-data.mjs';

const ROE_TEXTURE = 'fish-pond-roe-ready';
const ROE_URL = new URL('../../../assets/2d/fishing/pond-roe.webp',import.meta.url).href;

export function preloadFishPondSceneAssets(scene) {
  preloadFishTankSceneAssets(scene);
  if (!scene.textures.exists(ROE_TEXTURE)) scene.load.image(ROE_TEXTURE,ROE_URL);
}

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

/** Read-only Phaser layer. Each render receives {pond, production?, water, clip?, center?, depth}.
 * pond and production are the host's saved fishPondView and pondProductionView for the same facility.
 * Rectangles use world pixels and top-left x/y; center defaults to the clipped water center.
 */
export function createFishPondSceneLayer(scene) {
  const reducedMotion = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
  const ponds = new Map();
  let elapsed = 0;
  let destroyed = false;

  function removePond(node) {
    for(const effect of node.ripples??[])effect.sprite.destroy();
    for(const fish of node.fish.values())fish.shadow?.destroy();
    for (const fish of node.fish.values()) fish.sprite.destroy();
    node.produce?.sprite.destroy();
  }

  function positionFish(node, time) {
    const {left,top,right,bottom} = node.area;
    for (const fish of node.fish.values()) {
      if(node.source&&time){drawSourceFish(node,fish);continue;}
      fish.sprite.rotation=0;fish.sprite.alpha=1;fish.shadow?.setVisible?.(false);
      const moveX = time ? Math.sin(time / 1300 + fish.phase * 1.8) * node.swayX : 0;
      const moveY = time ? Math.sin(time / 1750 + fish.phase * 2.2) * node.swayY : 0;
      const {baseX,baseY,halfWidth,halfHeight} = fish;
      fish.sprite.setPosition(clamp(baseX+moveX,left+halfWidth,right-halfWidth),
        clamp(baseY+moveY,top+halfHeight,bottom-halfHeight));
    }
  }

  // Canonical source pond interior (5 tiles with 1.3-tile borders), mapped to
  // the actual self-owned illustration's marked water, not its whole image.
  const SOURCE_MIN=83.2,SOURCE_SPAN=153.6;
  function worldPoint(node,fish,p){const {area}=node;return{x:area.left+fish.halfWidth+(p.x-SOURCE_MIN)/SOURCE_SPAN*Math.max(0,area.width-fish.halfWidth*2),y:area.top+fish.halfHeight+(p.y-SOURCE_MIN)/SOURCE_SPAN*Math.max(0,area.height-fish.halfHeight*2)};}
  function splash(node,point){if(!scene.add.ellipse)return;const sprite=scene.add.ellipse(point.x,point.y,5,2,0,0).setStrokeStyle(1,0xd4fff2,.7).setDepth(node.depth+.03);node.ripples.push({sprite,x:point.x,y:point.y,age:0});}
  function drawSourceFish(node,fish){const {sprite}=fish,pose=fish.jump?jumpingPondFishPose(fish.jump):pondSilhouettePose(fish.motion,node.adults),p=worldPoint(node,fish,pose);if(!fish.jump){p.x=clamp(p.x,node.area.left+fish.halfWidth,node.area.right-fish.halfWidth);p.y=clamp(p.y,node.area.top+fish.halfHeight,node.area.bottom-fish.halfHeight);}sprite.setPosition(p.x,p.y).setDepth(node.depth+(fish.jump ? .04 : 0));const drawScale=fish.jump?1.25:pose.scale/.75;sprite.setDisplaySize(fish.halfWidth*2*drawScale,fish.halfHeight*2*drawScale);sprite.rotation=pose.angle;sprite.flipX=pose.flipped;
    // Original silhouettes are black 15–25%; retain our colored fish readability.
    sprite.alpha=fish.jump?1:.5+pondSilhouettePose(fish.motion,node.adults).alpha;
    if(fish.shadow){const shadow=worldPoint(node,fish,{x:pose.x,y:pose.waterY??pose.y});fish.shadow.setPosition(shadow.x,shadow.y).setVisible(Boolean(fish.jump));}
  }
  function jumpFish(id){const node=ponds.get(id);if(!node?.source||reducedMotion?.matches)return false;const candidates=[...node.fish.values()].filter(f=>f.motion&&!f.jump);if(!candidates.length)return false;const fish=candidates[Math.floor(Math.random()*candidates.length)];fish.jump=createJumpingPondFish(fish.motion.position,{x:160,y:160});if(scene.add.ellipse)fish.shadow=scene.add.ellipse(0,0,fish.halfWidth*1.4,Math.max(1,fish.halfHeight*.5),0x174e43,.3).setDepth(node.depth-.01);splash(node,worldPoint(node,fish,fish.motion.position));return true;}
  function animateHappyFish(id){const node=ponds.get(id);if(!node?.source||reducedMotion?.matches)return false;node.jumpRemaining=node.adults;node.hopDelay=1;return true;}
  function updateSourceFish(node,seconds){if(node.jumpRemaining>0){node.hopDelay-=seconds;if(node.hopDelay<=0&&jumpFish(node.id)){node.jumpRemaining--;node.hopDelay=.15+Math.random()*.1;}}
    const swimming=[...node.fish.values()].filter(f=>!f.jump).map(f=>f.motion);for(const fish of node.fish.values()){if(!fish.motion)continue;if(fish.jump){if(updateJumpingPondFish(fish.jump,seconds)){splash(node,worldPoint(node,fish,fish.jump.position));fish.motion=createPondSilhouette({position:fish.jump.position});fish.jump=null;fish.shadow?.destroy();fish.shadow=null;}}else updatePondSilhouette(fish.motion,seconds,{fish:swimming});}
    for(let i=node.ripples.length-1;i>=0;i--){const ripple=node.ripples[i];ripple.age+=seconds;if(ripple.age>=.5){ripple.sprite.destroy();node.ripples.splice(i,1);}else{ripple.sprite.setScale(1+ripple.age*5,1+ripple.age*4);ripple.sprite.alpha=1-ripple.age/.5;}}
  }
  function positionProduce(node,time) {
    if (!node.produce) return;
    const {sprite,x,y} = node.produce;
    sprite.setPosition(x,y + (time ? Math.sin(time/950)*1.5 : 0));
  }

  function layoutProduce(node,pond,production,depth,area) {
    const pending = production?.pending;
    if (production?.pondId !== pond.id || production.canCollect !== true || pending?.itemId !== POND_ROE_ITEM_ID ||
        !Number.isSafeInteger(pending.quantity) || pending.quantity <= 0 || !scene.textures.exists(ROE_TEXTURE)) {
      node.produce?.sprite.destroy();
      node.produce = null;
      return;
    }
    const width = Math.min(28,area.width);
    const sprite = node.produce?.sprite ?? scene.add.image(0,0,ROE_TEXTURE).setOrigin(.5,1);
    sprite.setDisplaySize(width,width*88/144).setDepth(depth+.02);
    node.produce = {sprite,x:area.right-width/2,y:area.top-4};
  }

  function layout(node,{pond,production,center,depth},area) {
    node.area = area;node.depth=depth;node.source=Boolean(pond.sourceLifecycle);
    const previousAdults=node.adults,previousCapacity=node.capacity;node.adults=pond.adults;node.capacity=pond.capacity;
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
      fish.sprite.destroy();fish.shadow?.destroy();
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
        fish.sprite.destroy();fish.shadow?.destroy();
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
      if(node.source&&!fish.motion){fish.motion=createPondSilhouette({position:{x:SOURCE_MIN+(fish.baseX-area.left)/area.width*SOURCE_SPAN,y:SOURCE_MIN+(fish.baseY-area.top)/area.height*SOURCE_SPAN}});}
    }
    if(node.source&&previousCapacity!==undefined){if(pond.capacity>previousCapacity)animateHappyFish(pond.id);else if(previousAdults!==undefined&&pond.adults>previousAdults){node.jumpRemaining=Math.max(node.jumpRemaining,1);node.hopDelay=2+Math.random()*3;}}
    const time = reducedMotion?.matches ? 0 : elapsed;
    positionFish(node,time);
    layoutProduce(node,pond,production,depth,area);
    positionProduce(node,time);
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
        node = {id:pond.id,fish:new Map(),ripples:[],jumpRemaining:0,hopDelay:0};
        ponds.set(pond.id,node);
      }
      layout(node,entry,area);
    }
    for (const [id,node] of ponds) {
      if (visible.has(id)) continue;
      removePond(node);
      ponds.delete(id);
    }
  }

  function update(deltaMs,{active=true}={}) {
    if (destroyed || !active || globalThis.document?.hidden) return;
    if (reducedMotion?.matches) elapsed = 0;
    else if (Number.isFinite(deltaMs) && deltaMs > 0) elapsed += Math.min(deltaMs,100);
    for (const node of ponds.values()) {
      if(node.source&&reducedMotion?.matches){node.jumpRemaining=0;for(const fish of node.fish.values()){fish.jump=null;fish.shadow?.destroy();fish.shadow=null;}for(const ripple of node.ripples)ripple.sprite.destroy();node.ripples=[];}
      if(node.source&&!reducedMotion?.matches&&Number.isFinite(deltaMs)&&deltaMs>0)updateSourceFish(node,Math.min(deltaMs,100)/1000);
      positionFish(node,elapsed);
      positionProduce(node,elapsed);
    }
  }

  function destroy() {
    if (destroyed) return;
    destroyed = true;
    for (const node of ponds.values()) removePond(node);
    ponds.clear();
    scene.events.off('shutdown',destroy);
    scene.events.off('destroy',destroy);
  }

  scene.events.once('shutdown',destroy);
  scene.events.once('destroy',destroy);
  return Object.freeze({render,update,destroy,jumpFish,animateHappyFish});
}
