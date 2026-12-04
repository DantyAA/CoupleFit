const {test} = require('node:test');
const assert = require('node:assert/strict');

test('the Phaser indoor cat uses one sprite and blinks only while visible and still', async () => {
  const {createPhaserIndoorPet} = await import('../game/pet-indoor-phaser.mjs');
  const {createNavigator} = await import('../game/pathfinding.mjs');
  let textureReady = false, blinkAvailable = true, created = 0, destroyed = 0;
  const blinks = [];
  const sprite = {
    active:true, visible:true, frame:{name:0},
    anims:{isPlaying:false, stop(){this.isPlaying = false;}},
    setOrigin(x,y){this.origin = [x,y]; return this;},
    setDisplaySize(width,height){this.size = [width,height]; return this;},
    setPosition(x,y){this.position = {x,y}; return this;},
    setDepth(y){this.depth = y; return this;},
    setFlipX(){return this;},
    setVisible(value){this.visible = value; return this;},
    setFrame(index){this.frame.name = index; return this;},
    play(key){blinks.push(key); this.anims.isPlaying = true; this.setFrame(1); return this;},
    destroy(){destroyed++; this.active = false;},
  };
  const shadow = {
    active:true, visible:true, destroyed:false,
    setPosition(x,y){this.position={x,y};return this;},
    setDepth(y){this.depth=y;return this;},
    setVisible(value){this.visible=value;return this;},
    destroy(){this.destroyed=true;},
  };
  const scene = {
    textures:{exists:key=>key === 'cat-blink' && textureReady},
    anims:{exists:key=>key === 'cat-idle-blink' && blinkAvailable},
    add:{
      sprite(_x,_y,key,index){
        assert.deepEqual([key,index],['cat-blink',0]);
        created++;
        return sprite;
      },
      ellipse(){return shadow;},
    },
  };
  const pet = createPhaserIndoorPet({scene});
  const pointForCell = (x,y) => ({x:(x+.5)*48,y:(y+.5)*48});
  pet.setGeometry({
    room:{homeId:'test-home',width:6,height:4,doorway:{x:0,y:2},furniture:[]},
    navigator:createNavigator({width:288,height:192,radius:9,cellSize:24}),
    pointForCell, footprintForItem:()=>null, cellSize:{width:48,height:48},
  });

  const entrance = pointForCell(0,2);
  const frame = (time, owner=entrance, reducedMotion=false) => pet.update({owner,time,delta:100,reducedMotion});
  assert.equal(frame(0),null);
  assert.equal(created,0);
  textureReady = true;
  const initial = frame(100);
  assert.deepEqual(sprite.origin,[.5,643/724]);
  assert.deepEqual(sprite.size,[48,64]);
  assert.equal(sprite.depth,initial.position.y);
  assert.deepEqual(shadow.position,initial.position);
  assert.ok(shadow.depth<sprite.depth);
  frame(2599);
  assert.deepEqual(blinks,[]);
  frame(2600);
  assert.deepEqual(blinks,['cat-idle-blink']);
  const moved = frame(2700,pointForCell(4,2));
  assert.equal(moved.moving,true);
  assert.equal(sprite.anims.isPlaying,false);
  assert.equal(sprite.frame.name,0);

  frame(9000,moved.position,true);
  blinkAvailable = false;
  frame(9100,moved.position);
  frame(14000,moved.position);
  assert.deepEqual(blinks,['cat-idle-blink']);
  blinkAvailable = true;
  frame(20000,moved.position);
  assert.deepEqual(blinks,['cat-idle-blink','cat-idle-blink']);
  pet.pause();
  assert.equal(sprite.visible,false);
  assert.equal(shadow.visible,false);
  assert.equal(sprite.frame.name,0);
  pet.close();
  pet.close();
  assert.equal(frame(30000),null);
  assert.equal(created,1);
  assert.equal(destroyed,1);
  assert.equal(shadow.destroyed,true);
});
