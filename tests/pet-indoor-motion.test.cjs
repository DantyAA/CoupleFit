const {test} = require('node:test');
const assert = require('node:assert/strict');

test('rectangular room motion uses host collision, revalidates a blocked spawn, and pauses cleanly', async () => {
  const {createIndoorPetMotion} = await import('../game/pet-indoor-motion.mjs');
  const {createNavigator} = await import('../game/pathfinding.mjs');
  const {createInteriorLayout, applyInteriorLayout} = await import('../game/interior-layout.mjs');

  const cellSize = {width:64, height:48};
  const origin = {x:96, y:210};
  const doorway = {x:0, y:3};
  const pointForCell = (x, y) => ({x:origin.x+(x+.5)*cellSize.width, y:origin.y+(y+.5)*cellSize.height});
  const footprintForItem = item => ({
    x:origin.x+item.x*cellSize.width, y:origin.y+item.y*cellSize.height,
    width:cellSize.width, height:cellSize.height,
  });
  const motion = createIndoorPetMotion({rng:()=>0});
  let room = createInteriorLayout({homeId:'test-cottage',width:8,height:6,doorway,inventory:{planter:2}});

  function placePlanter(x, y) {
    const result = applyInteriorLayout(room, {type:'place',kind:'planter',x,y,rotation:0}, {
      homeId:room.homeId, expectedRevision:room.revision, actors:[{id:'resident',...doorway}],
    });
    assert.equal(result.ok,true);
    room = result.next;
    const width = room.width * cellSize.width;
    const height = room.height * cellSize.height;
    const navigator = createNavigator({
      width:width+origin.x, height:height+origin.y, cellSize:16, radius:10,
      obstacles:[
        {x:0,y:0,width:width+origin.x,height:origin.y},
        {x:0,y:origin.y,width:origin.x,height},
        ...room.furniture.map(footprintForItem),
      ],
    });
    motion.setGeometry({room,navigator,pointForCell,footprintForItem,cellSize,navigationRadius:10});
    return navigator;
  }

  const entry = pointForCell(doorway.x,doorway.y);
  placePlanter(1,3);
  assert.deepEqual(motion.step({owner:entry,time:0,delta:0}).position,pointForCell(0,2));
  const navigator = placePlanter(0,2);
  const spawn = motion.step({owner:entry,time:0,delta:0}).position;
  assert.deepEqual(spawn,pointForCell(0,4));

  const owner = pointForCell(4,3);
  let position = spawn, time = 0;
  for (let frame=0; frame<70; frame++) {
    const result = motion.step({owner,time:time+=100,delta:100});
    assert.ok(navigator.isWalkable(result.position));
    position = result.position;
    if (Math.hypot(position.x-owner.x,position.y-owner.y) < 60) break;
  }
  assert.ok(Math.hypot(position.x-owner.x,position.y-owner.y) < 60);

  assert.equal(motion.step({owner:entry, time:time+=10000, delta:10000, visiting:false}),null);
  assert.deepEqual(motion.step({owner:entry, time:time+=10000, delta:10000}).position,position);
  const resumed = motion.step({owner:entry, time:time+=100, delta:100});
  assert.equal(resumed.moving,true);
  assert.ok(navigator.segmentClear(position,resumed.position));
  motion.close();
  assert.equal(motion.step({owner:entry, time:time+=100, delta:100}),null);
});

test('the indoor cat looks from the edge only when a table has a vase or fruit bowl', async () => {
  const {createIndoorPetMotion} = await import('../game/pet-indoor-motion.mjs');
  const {createNavigator} = await import('../game/pathfinding.mjs');
  const {createInteriorLayout, applyInteriorLayout, INTERIOR_CATALOG} = await import('../game/interior-layout.mjs');
  const {upgradeInteriorDecorations} = await import('../game/interior-decorations.mjs');
  const cellSize = {width:64,height:48};
  const doorway = {x:0,y:3};
  const actor = {id:'resident',x:1,y:3};
  const pointForCell = (x,y) => ({x:(x+.5)*cellSize.width,y:(y+.5)*cellSize.height});
  const motion = createIndoorPetMotion({rng:()=>0});
  let room = createInteriorLayout({homeId:'test-cottage',width:8,height:6,doorway,inventory:{table:1}});
  let time = 0;

  function apply(command) {
    const result = applyInteriorLayout(room, command, {
      homeId:room.homeId, expectedRevision:room.revision, actors:[actor],
    });
    assert.equal(result.ok,true);
    room = result.next;
  }

  apply({type:'place',kind:'table',x:2,y:2,rotation:90});
  const [table] = room.furniture;
  const footprintForItem = item => {
    const spec = INTERIOR_CATALOG[item.kind], turned = item.rotation % 180 !== 0;
    return {
      x:item.x*cellSize.width,y:item.y*cellSize.height,
      width:(turned ? spec.height : spec.width)*cellSize.width,
      height:(turned ? spec.width : spec.height)*cellSize.height,
    };
  };
  const footprint = footprintForItem(table);
  const navigator = createNavigator({
    width:room.width*cellSize.width,height:room.height*cellSize.height,cellSize:16,radius:10,
    obstacles:[footprint],
  });
  const refresh = () => motion.setGeometry({room,navigator,pointForCell,footprintForItem,cellSize,navigationRadius:10});
  const frame = () => motion.step({owner:pointForCell(actor.x,actor.y),time:time+=100,delta:100});
  const placeSurface = (kind, slot) => apply({type:'surfacePlace',furnitureId:table.id,slot,kind});

  refresh();
  motion.step({owner:pointForCell(doorway.x,doorway.y),time,delta:0});
  for (let i=0;i<100;i++) assert.equal(frame().interestId,undefined);

  room = upgradeInteriorDecorations(room);
  room.decorationInventory = {wooden_cup:1,flower_vase:1,fruit_bowl:1};
  placeSurface('wooden_cup',0);
  refresh();
  for (let i=0;i<100;i++) assert.equal(frame().interestId,undefined);

  for (const kind of ['flower_vase','fruit_bowl']) {
    placeSurface(kind,1);
    refresh();
    const before = structuredClone(room);
    let observation;
    for (let i=0;i<140;i++) {
      const result = frame();
      assert.ok(navigator.isWalkable(result.position));
      if (result.pose === 'look') { observation = result; break; }
    }
    assert.equal(observation?.interestId,`indoor:${room.homeId}:${table.id}`);
    assert.equal(observation.moving,false);
    assert.equal(navigator.isWalkable(observation.lookAt),false);
    assert.deepEqual(room,before);

    apply({type:'surfaceTake',furnitureId:table.id,slot:1});
    refresh();
    assert.equal(frame().interestId,undefined);
  }
});

test('the cat takes a short walk in an empty room and stops to look at the owner', async () => {
  const {createIndoorPetMotion} = await import('../game/pet-indoor-motion.mjs');
  const {createNavigator} = await import('../game/pathfinding.mjs');
  const {createInteriorLayout} = await import('../game/interior-layout.mjs');
  const cellSize = {width:64,height:48};
  const doorway = {x:3,y:5};
  const room = createInteriorLayout({homeId:'test-cottage',width:8,height:6,doorway});
  const pointForCell = (x,y) => ({x:(x+.5)*cellSize.width,y:(y+.5)*cellSize.height});
  const navigator = createNavigator({
    width:room.width*cellSize.width,height:room.height*cellSize.height,radius:10,cellSize:16,
  });
  const motion = createIndoorPetMotion({rng:()=>0});
  motion.setGeometry({room,navigator,pointForCell,footprintForItem:()=>null,cellSize,navigationRadius:10});
  const owner = pointForCell(doorway.x,doorway.y);
  const spawn = motion.step({owner,time:0,delta:0}).position;
  let previous = spawn, walked = false, attention;
  for (let time=100;time<=6000;time+=100) {
    const frame = motion.step({owner,time,delta:100});
    assert.ok(navigator.segmentClear(previous,frame.position));
    assert.ok(Math.hypot(frame.position.x-owner.x,frame.position.y-owner.y) <= 83);
    if (walked && frame.lookAt) {
      attention = frame;
      break;
    }
    walked ||= frame.moving;
    previous = frame.position;
  }
  assert.deepEqual(attention?.lookAt,owner);
  assert.equal(attention.pose,'idle');
  assert.equal(attention.moving,false);
  assert.deepEqual(attention.position,previous);
  const wandered = Math.hypot(attention.position.x-spawn.x,attention.position.y-spawn.y);
  assert.ok(wandered > 0 && wandered <= 30);
});
