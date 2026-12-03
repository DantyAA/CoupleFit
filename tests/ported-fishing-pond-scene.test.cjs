const assert = require('node:assert/strict');
const {EventEmitter} = require('node:events');
const test = require('node:test');

function makeScene() {
  const sprites = [];
  const assets = new Map();
  const scene = {
    events:new EventEmitter(),
    textures:{exists:key => assets.has(key)},
    load:{image:(key,url) => assets.set(key,url)},
    add:{image(x,y,key) {
      assert.ok(assets.has(key));
      const sprite = {
        x,y,key,width:224,height:95,destroyed:0,
        setOrigin(originX,originY) { return Object.assign(this,{originX,originY}); },
        setPosition(x,y) { return Object.assign(this,{x,y}); },
        setDisplaySize(displayWidth,displayHeight) { return Object.assign(this,{displayWidth,displayHeight}); },
        setDepth(depth) { return Object.assign(this,{depth}); },
        destroy() { this.destroyed++; }
      };
      sprites.push(sprite);
      return sprite;
    }}
  };
  const visible = () => sprites.filter(sprite => !sprite.destroyed);
  return {scene,sprites,assets,visible};
}

test('the pond layer draws only projected fish, clips their motion and cleans up with the scene', async t => {
  const {createFishPondSceneLayer,preloadFishPondSceneAssets} = await import('../game/ported/fishing/fish-pond-scene-layer.mjs');
  const {applyFishPondCommand,createFishPond,fishPondView} = await import('../game/ported/fishing/pond-rules.mjs');
  const {FISH} = await import('../game/fishing-store.mjs');
  const media = {matches:false};
  const visibility = {hidden:false};
  for (const [key,value] of Object.entries({document:visibility,matchMedia: () => media})) {
    const previous = Object.getOwnPropertyDescriptor(globalThis,key);
    Object.defineProperty(globalThis,key,{value,configurable:true});
    t.after(() => previous ? Object.defineProperty(globalThis,key,previous) : delete globalThis[key]);
  }

  const {scene,sprites,assets,visible} = makeScene();
  let state = {pond:createFishPond({id:'north'}),inventory:Object.fromEntries(Object.keys(FISH).map(id => [id,id === 'silverMinnow' ? 2 : 0]))};
  let calendar = {year:1,season:'spring',day:1};
  const command = action => { state = applyFishPondCommand(state,action,{calendar,expectedRevision:state.pond.revision}); };
  const layer = createFishPondSceneLayer(scene);
  const water = {x:0,y:0,width:140,height:100};
  const clip = {x:45,y:40,width:60,height:30};
  const render = (placement={}) => layer.render([{water,clip,depth:21,pond:fishPondView(state.pond,{calendar}),...placement}]);
  render();
  assert.equal(visible().length,0);
  command({type:'stock',fish:'silverMinnow'});
  command({type:'stock',fish:'silverMinnow'});
  render();
  assert.equal(visible().length,0);
  preloadFishPondSceneAssets(scene);
  assert.ok(assets.get('interior-fish-tank-silverMinnow').endsWith('/fish-silver-minnow.webp'));
  calendar = {...calendar,day:3};
  render();
  assert.equal(visible().length,2);
  const [one,two] = visible();
  calendar = {...calendar,day:4};
  render();
  const fry = visible()[2];
  assert.equal(visible().length,3);
  assert.equal(fry.key,one.key);
  assert.ok(fry.displayWidth < one.displayWidth);
  assert.ok(fry.displayHeight < one.displayHeight);
  assert.ok(visible().every(sprite => sprite.depth === 21 && sprite.originX === .5 && sprite.originY === .5));
  for (const sprite of visible()) assert.ok(sprite.x >= clip.x && sprite.x <= clip.x + clip.width);
  const originalX = one.x;
  layer.update(90);
  assert.notEqual(one.x,originalX);
  const swimmingX = one.x;
  visibility.hidden = true;
  layer.update(5000);
  visibility.hidden = false;
  layer.update(25,{active:false});
  assert.equal(one.x,swimmingX);
  media.matches = true;
  layer.update(25);
  assert.equal(one.x,originalX);

  media.matches = false;
  render({center:{x:100,y:65}});
  for (let frame=0; frame<100; frame++) {
    layer.update(100);
    for (const sprite of visible()) {
      assert.ok(sprite.x - sprite.displayWidth/2 >= clip.x && sprite.x + sprite.displayWidth/2 <= clip.x + clip.width);
      assert.ok(sprite.y - sprite.displayHeight/2 >= clip.y && sprite.y + sprite.displayHeight/2 <= clip.y + clip.height);
    }
  }
  command({type:'withdraw'});
  render();
  assert.deepEqual(visible(),[one,fry]);
  assert.equal(two.destroyed,1);
  command({type:'collect'});
  render();
  assert.deepEqual(visible(),[one]);
  assert.equal(fry.destroyed,1);
  assert.equal(state.inventory.silverMinnow,2);

  render({clip:{x:150,y:150,width:5,height:5}});
  assert.equal(visible().length,0);
  render();
  scene.events.emit('shutdown');
  layer.destroy();
  render();
  assert.equal(visible().length,0);
  assert.ok(sprites.every(sprite => sprite.destroyed === 1));
  assert.equal(scene.events.listenerCount('destroy'),0);
});

test('six-slot projections reuse real fish through expansion and withdraw without drawing unused capacity', async () => {
  const {createFishPondSceneLayer,preloadFishPondSceneAssets} = await import('../game/ported/fishing/fish-pond-scene-layer.mjs');
  const {scene,sprites,visible} = makeScene();
  preloadFishPondSceneAssets(scene);
  const layer = createFishPondSceneLayer(scene);
  const water = {x:0,y:0,width:240,height:125};
  const clip = {x:34,y:18,width:190,height:90};
  const render = (capacity,adults,readyFish) => layer.render([{water,clip,depth:26,pond:{
    id:'north',capacity,adults,species:'silverMinnow',readyFish
  }}]);
  render(4,3,'silverMinnow');
  const [first,second,third,fry] = visible();
  assert.equal(sprites.length,4);
  assert.equal(first.x,clip.x + clip.width/2 - clip.width*.22);
  assert.equal(fry.x,clip.x + clip.width/2 + clip.width*.23);

  render(6,3,'silverMinnow');
  assert.equal(sprites.length,4);
  render(6,5,'silverMinnow');
  const [,,,,fourth,fifth] = sprites;
  assert.equal(visible().length,6);
  assert.equal(new Set(visible().map(sprite => `${sprite.x},${sprite.y}`)).size,6);
  assert.ok(fry.displayWidth < fifth.displayWidth);
  for (let frame = 0; frame < 30; frame++) {
    layer.update(100);
    for (const sprite of visible()) {
      assert.ok(sprite.x-sprite.displayWidth/2 >= clip.x && sprite.x+sprite.displayWidth/2 <= clip.x+clip.width);
      assert.ok(sprite.y-sprite.displayHeight/2 >= clip.y && sprite.y+sprite.displayHeight/2 <= clip.y+clip.height);
    }
  }

  render(6,4,'silverMinnow');
  assert.deepEqual(visible(),[first,second,third,fry,fourth]);
  assert.equal(fifth.destroyed,1);
  render(6,4,null);
  assert.deepEqual(visible(),[first,second,third,fourth]);
  assert.equal(fry.destroyed,1);
  assert.equal(sprites.length,6);
  layer.destroy();
  assert.ok(sprites.every(sprite => sprite.destroyed === 1));
});

test('a saved collectible roe marker follows its own pond and disappears independently of a ready fry', async t => {
  const {createFishPondSceneLayer,preloadFishPondSceneAssets} = await import('../game/ported/fishing/fish-pond-scene-layer.mjs');
  const {pondProductionView} = await import('../game/ported/fishing/pond-production.mjs');
  const {scene,assets,visible} = makeScene();
  const media = {matches:false};
  const previous = Object.getOwnPropertyDescriptor(globalThis,'matchMedia');
  Object.defineProperty(globalThis,'matchMedia',{value:() => media,configurable:true});
  t.after(() => previous ? Object.defineProperty(globalThis,'matchMedia',previous) : delete globalThis.matchMedia);
  preloadFishPondSceneAssets(scene);
  assert.ok(assets.get('fish-pond-roe-ready').endsWith('/pond-roe.webp'));
  const layer = createFishPondSceneLayer(scene);
  const pond = {id:'north',revision:3,species:'silverMinnow',adults:2,capacity:4,readyFish:'silverMinnow'};
  const water = {x:60,y:80,width:60,height:35};
  const ready = {schemaVersion:1,pondId:'north',revision:1,lastDay:0,pending:{itemId:'pond_roe',quantity:2,producedDay:0}};
  const project = (state,canAdd) => pondProductionView({state,pond,catalog:{pond_roe:{name:'鱼卵'}},
    inventory:{},inventoryRevision:1,canAdd},{calendar:{year:1,season:'spring',day:1}});
  const render = (production,area=water) => layer.render([{pond,water:area,production,depth:21}]);

  render(project(ready,() => false));
  const fish = visible();
  assert.equal(fish.length,3);
  const production = project(ready,() => true);
  render({...production,pondId:'other'});
  assert.deepEqual(visible(),fish);
  render(production);
  const marker = visible()[3];
  assert.equal(marker.key,'fish-pond-roe-ready');
  assert.equal(marker.displayWidth,28);
  assert.equal(marker.originY,1);
  assert.ok(marker.y < water.y && marker.depth > fish[2].depth);

  layer.update(100);
  assert.notEqual(marker.y,water.y-4);
  media.matches = true;
  const moved = {...water,x:120,y:110};
  render(production,moved);
  assert.equal(visible()[3],marker);
  assert.equal(marker.x,166);
  layer.update(100);
  assert.equal(marker.y,106);
  render(project({...ready,revision:2,pending:null},() => true),moved);
  assert.deepEqual(visible(),fish);
  assert.equal(marker.destroyed,1);
  render(production,moved);
  scene.events.emit('shutdown');
  assert.equal(visible().length,0);
});
