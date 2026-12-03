const assert = require('node:assert/strict');
const {EventEmitter} = require('node:events');
const test = require('node:test');

const layerModule = import('../game/ported/fishing/fish-tank-scene-layer.mjs');

function makeScene() {
  const sprites = [];
  const assets = new Map();
  const scene = {
    events: new EventEmitter(),
    textures: {exists: key => assets.has(key)},
    load: {image: (key,url) => assets.set(key,url)},
    add: {image(x,y,key) {
      assert.ok(assets.has(key));
      const sprite = {
        x,y,key,width:70,height:40,destroyed:0,
        setOrigin(originX,originY) { return Object.assign(this,{originX,originY}); },
        setPosition(x,y) { return Object.assign(this,{x,y}); },
        setDisplaySize(displayWidth,displayHeight) {return Object.assign(this,{displayWidth,displayHeight});},
        setDepth(depth) { return Object.assign(this,{depth}); },
        setFlipX(flipX) { return Object.assign(this,{flipX}); },
        destroy() { this.destroyed++; }
      };
      sprites.push(sprite);
      return sprite;
    }}
  };
  return {scene,sprites,assets};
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
  assert.equal(minnow.x,baseX);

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
