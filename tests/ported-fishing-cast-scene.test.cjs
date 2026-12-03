const assert = require('node:assert/strict');
const {EventEmitter} = require('node:events');
const test = require('node:test');

function makeScene() {
  const assets = new Map();
  const sprites = [];
  const graphics = [];
  const scene = {
    events:new EventEmitter(),
    game:{events:new EventEmitter()},
    textures:{exists:key => assets.has(key)},
    load:{image:(key, url) => assets.set(key,url)},
    add:{
      image(x,y,key) {
        assert.ok(assets.has(key));
        const sprite = {
          x,y,width:111,height:144,key,destroyed:0,
          setOrigin() { return this; },
          setDepth(depth) { return Object.assign(this,{depth}); },
          setDisplaySize(width,height) { return Object.assign(this,{displayWidth:width,displayHeight:height}); },
          setPosition(x,y) { return Object.assign(this,{x,y}); },
          destroy() { this.destroyed++; }
        };
        sprites.push(sprite);
        return sprite;
      },
      graphics() {
        const drawing = {
          destroyed:0,
          setDepth() { return this; },
          clear() { this.line = this.ripple = undefined; return this; },
          lineStyle() { return this; },
          lineBetween(...points) { this.line = points; },
          strokeEllipse(...ellipse) { this.ripple = ellipse; },
          destroy() { this.destroyed++; }
        };
        graphics.push(drawing);
        return drawing;
      }
    }
  };
  const update = delta => scene.events.emit('update',0,delta);
  return {scene, assets, sprites, graphics, update};
}

test('a cast draws the existing float above the straight line before signalling its exact world landing once', async () => {
  const {createFishingCastSceneLayer,preloadFishingCastSceneAssets} =
    await import('../game/ported/fishing/cast-scene-layer.mjs');
  const {scene,assets,sprites,graphics,update} = makeScene();
  const layer = createFishingCastSceneLayer(scene);
  const touches = [];
  const target = {x:190,y:60};
  const request = {origin:{x:50,y:100},target,depth:200,onLand:point => touches.push(point)};
  assert.equal(layer.launch(request),false);
  assert.equal(sprites.length,0);
  preloadFishingCastSceneAssets(scene);
  assert.equal(assets.size,1);
  assert.ok([...assets.values()][0].endsWith('/cork-float.webp'));
  assert.equal(layer.launch(request),true);
  target.y = 75;
  const [float] = sprites;
  const [drawing] = graphics;
  assert.deepEqual([float.x,float.y],[50,100]);
  assert.equal(float.depth,200);

  update(100);
  assert.ok(float.x > 50 && float.x < 190);
  const progress = (float.x - 50) / 140;
  assert.ok(float.y < 100 - 40 * progress);
  assert.deepEqual(drawing.line,[50,100,float.x,float.y]);
  assert.deepEqual(touches,[]);
  for (const delta of [100,100,100,20]) update(delta);
  assert.deepEqual([float.x,float.y],[190,60]);
  assert.deepEqual(touches,[{x:190,y:60}]);
  assert.deepEqual(drawing.ripple.slice(0,2),[190,60]);

  for (const delta of [100,100,100]) update(delta);
  assert.equal(float.destroyed,1);
  assert.equal(drawing.destroyed,1);
  assert.equal(touches.length,1);
  layer.destroy();
});

test('lifecycle cancellation and replacement never land the old cast, while reduced motion still signals landing', async () => {
  const {createFishingCastSceneLayer,preloadFishingCastSceneAssets} =
    await import('../game/ported/fishing/cast-scene-layer.mjs');
  const {scene,sprites,graphics,update} = makeScene();
  preloadFishingCastSceneAssets(scene);
  const layer = createFishingCastSceneLayer(scene);
  const touches = [];
  const request = {origin:{x:50,y:100},target:{x:190,y:60},depth:200,onLand:point => touches.push(point)};
  const cancel = [
    layer.cancel,
    () => scene.events.emit('pause'),
    () => scene.events.emit('sleep'),
    () => scene.game.events.emit('blur'),
    () => scene.game.events.emit('hidden')
  ];
  for (const stop of cancel) {
    assert.equal(layer.launch(request),true);
    update(100);
    stop();
    for (let i=0;i<5;i++) update(100);
    assert.equal(sprites.at(-1).destroyed,1);
    assert.equal(graphics.at(-1).destroyed,1);
    assert.deepEqual(touches,[]);
  }

  layer.launch(request);
  const replaced = sprites.at(-1);
  layer.launch({...request,reducedMotion:true});
  assert.equal(replaced.destroyed,1);
  assert.deepEqual([sprites.at(-1).x,sprites.at(-1).y],[190,60]);
  assert.equal(touches.length,0);
  update(16);
  assert.deepEqual(touches,[{x:190,y:60}]);
  scene.events.emit('shutdown');
  layer.destroy();
  assert.equal(layer.launch(request),false);
  assert.equal(scene.events.listenerCount('update'),0);
  assert.equal(scene.game.events.listenerCount('hidden'),0);
  assert.ok(sprites.every(sprite => sprite.destroyed === 1));
});
