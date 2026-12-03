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
