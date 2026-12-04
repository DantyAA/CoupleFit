const assert = require('node:assert/strict');
const {EventEmitter} = require('node:events');
const test = require('node:test');

const layerModule = import('../game/ported/fishing/fish-tank-scene-layer.mjs');

function makeScene() {
  const sprites = [];
  const assets = new Map();
  const frames = new Map();
  const graphics=()=>({destroyed:0,clear(){return this},fillStyle(){return this},fillRect(x,y,width,height){this.rect={x,y,width,height};return this},lineStyle(){return this},strokeCircle(){return this},setDepth(){return this},setMask(mask){this.mask=mask;return this},createGeometryMask(){return{geometryMask:this,destroy(){this.destroyed=true}}},destroy(){this.destroyed++}});
  const scene = {make:{graphics},
    events: new EventEmitter(),
    textures: {exists: key => assets.has(key),get:key => frames.get(key)},
    load: {image: (key,url) => assets.set(key,url)},
    add: {graphics,image(x,y,key,frame) {
      assert.ok(assets.has(key));
      if (frame !== undefined) assert.ok(frames.get(key)?.has(frame));
      const sprite = {
        x,y,key,frame,width:70,height:40,destroyed:0,
        setOrigin(originX,originY) { return Object.assign(this,{originX,originY}); },
        setPosition(x,y) { return Object.assign(this,{x,y}); },
        setDisplaySize(displayWidth,displayHeight) {return Object.assign(this,{displayWidth,displayHeight});},
        setDepth(depth) { return Object.assign(this,{depth}); },
        setMask(mask){this.mask=mask;return this;},
        setFlipX(flipX) { return Object.assign(this,{flipX}); },
        destroy() { this.destroyed++; }
      };
      sprites.push(sprite);
      return sprite;
    }}
  };
  return {scene,sprites,assets,frames};
}

test('scene assets preload once per texture and include the real tank artwork and six species', async () => {
  const {preloadFishTankSceneAssets} = await layerModule;
  const {scene,assets} = makeScene();
  preloadFishTankSceneAssets(scene);
  scene.load.image = () => assert.fail('a cached texture was queued again');
  preloadFishTankSceneAssets(scene);
  assert.deepEqual([...assets.values()].map(url => url.split('/').at(-1)),[
    'family-aquarium.webp','fish-blossom-dace.webp','fish-golden-carp.webp','fish-moon-goby.webp',
    'fish-reed-perch.webp','fish-silver-minnow.webp','fish-starlight-eel.webp'
  ]);
});

test('mounted layers display actual slots, follow placement and stop motion or clean up on lifecycle changes', async t => {
  const {createFishTankSceneLayer,preloadFishTankSceneAssets} = await layerModule;
  const {scene,sprites,assets} = makeScene();
  const media = {matches:false};
  const visibility = {hidden:false};
  for (const [key,value] of Object.entries({document:visibility,matchMedia: () => media})) {
    const previous = Object.getOwnPropertyDescriptor(globalThis,key);
    Object.defineProperty(globalThis,key,{value,configurable:true});
    t.after(() => previous ? Object.defineProperty(globalThis,key,previous) : delete globalThis[key]);
  }

  const layer = createFishTankSceneLayer(scene);
  const tank = Object.freeze({homeId:'home',furnitureId:'tank',revision:3,slots:Object.freeze(['silverMinnow',null,'goldenCarp'])});
  const placement = {tank,x:150,y:240,width:128,depth:236};
  layer.render([placement]);
  assert.equal(sprites.length,0);
  preloadFishTankSceneAssets(scene);
  assets.delete('interior-fish-tank-goldenCarp');
  layer.render([placement]);
  assert.equal(sprites.length,2);
  preloadFishTankSceneAssets(scene);
  layer.render([placement]);
  const [body,minnow,carp] = sprites;
  assert.deepEqual(sprites.map(sprite => sprite.key),['interior-fish-tank','interior-fish-tank-silverMinnow','interior-fish-tank-goldenCarp']);
  assert.equal(body.y,240);
  assert.equal(body.originY,1);
  assert.equal(body.depth,236);
  assert.ok(minnow.x < body.x && body.x < carp.x);
  assert.ok(minnow.depth > body.depth);
  const baseX = minnow.x;
  layer.update(90);
  assert.notEqual(minnow.x,baseX);
  const swamX = minnow.x;
  visibility.hidden = true;
  layer.update(5000);
  visibility.hidden = false;
  layer.update(20,{active:false});
  assert.equal(minnow.x,swamX);
  media.matches = true;
  layer.update(50);
  assert.equal(minnow.x,swamX); // Reduced motion freezes the current pose without teleporting.

  layer.render([{...placement,x:210,flipX:true,tank:{...tank,slots:['silverMinnow',null,null]}}]);
  assert.equal(sprites.length,3);
  assert.equal(body.x,210);
  assert.ok(minnow.x > body.x);
  assert.equal(carp.destroyed,1);
  layer.render([]);
  assert.deepEqual(sprites.map(sprite => sprite.destroyed),[1,1,1]);
  layer.render([placement]);
  scene.events.emit('shutdown');
  layer.destroy();
  layer.render([placement]);
  assert.equal(sprites.length,6);
  assert.ok(sprites.every(sprite => sprite.destroyed === 1));
  assert.equal(scene.events.listenerCount('destroy'),0);
});

test('held bottom items draw from approved frames, follow the tank and clear without changing the swimming fish', async () => {
  const {createFishTankSceneLayer,preloadFishTankSceneAssets} = await layerModule;
  const {scene,sprites,assets,frames} = makeScene();
  const visible = () => sprites.filter(sprite => !sprite.destroyed);
  preloadFishTankSceneAssets(scene);
  assets.set('approved-bottom','fixture');
  assets.set('approved-decor','fixture');
  frames.set('approved-decor',new Set(['different-frame']));
  const layer = createFishTankSceneLayer(scene);
  const tank = {homeId:'home',furnitureId:'tank',slots:['silverMinnow',null,null]};
  const sleeper = {slotId:'left',itemId:'test-bottom'};
  const pebble = {slotId:'right',itemId:'test-decor'};
  const bottom = {
    bounds:{x:.125,y:.625,width:.625,height:.25},
    slots:[
      {id:'left',category:'bottom',x:0,y:0,width:.5,height:1},
      {id:'right',category:'decoration',x:.5,y:0,width:.5,height:1}
    ],
    contents:[pebble,sleeper],
    catalog:{
      'test-bottom':{category:'bottom',textureKey:'approved-bottom',width:40,height:20},
      'test-decor':{category:'decoration',textureKey:'approved-decor',frame:'pebble',width:25,height:25}
    }
  };
  const placement = {tank,x:200,y:120,width:160,depth:21,bottom};
  layer.render([placement]);
  const [body,fish,bottomItem] = visible();
  assert.deepEqual(visible().map(sprite => sprite.key),['interior-fish-tank','interior-fish-tank-silverMinnow','approved-bottom']);
  assert.equal(bottomItem.originY,1);
  assert.ok(body.depth < bottomItem.depth && bottomItem.depth < fish.depth);
  const firstX = bottomItem.x;
  const firstY = bottomItem.y;
  layer.update(100);
  assert.equal(bottomItem.x,firstX);
  assert.equal(bottomItem.y,firstY);

  frames.get('approved-decor').add('pebble');
  const moved = {...placement,x:280,y:160,flipX:true};
  layer.render([moved]);
  const decoration = visible()[3];
  assert.deepEqual(visible(),[body,fish,bottomItem,decoration]);
  assert.equal(decoration.frame,'pebble');
  assert.equal(bottomItem.x,moved.x - (firstX - placement.x));
  assert.ok(Math.abs(bottomItem.y - firstY - 40) < 1e-9);
  assert.equal(bottomItem.flipX,true);
  assert.ok(bottomItem.x > decoration.x);

  layer.render([{...moved,bottom:{...bottom,contents:[pebble]}}]);
  assert.deepEqual(visible(),[body,fish,decoration]);
  assert.equal(bottomItem.destroyed,1);
  assets.delete('approved-decor');
  layer.render([moved]);
  assert.equal(decoration.destroyed,1);
  assert.deepEqual(visible().map(sprite => sprite.key),['interior-fish-tank','interior-fish-tank-silverMinnow','approved-bottom']);
  layer.render([{...moved,bottom:{...bottom,catalog:{}}}]);
  assert.deepEqual(visible(),[body,fish]);
  layer.render([moved]);
  scene.events.emit('shutdown');
  layer.destroy();
  layer.render([moved]);
  assert.equal(visible().length,0);
  assert.ok(sprites.every(sprite => sprite.destroyed === 1));
});
