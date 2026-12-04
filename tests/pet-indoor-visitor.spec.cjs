const {test, expect} = require('@playwright/test');

test('the indoor cat follows around furniture and stops when the room leaves visiting mode', async ({page}) => {
  const fixture = 'http://127.0.0.1:5173/test-indoor-pet';
  await page.route(fixture, route => route.fulfill({
    contentType: 'text/html',
    body: '<!doctype html><div id="floor" style="position:relative;width:384px;height:288px"></div>',
  }));
  await page.goto(fixture);

  const start = await page.evaluate(async () => {
    const {createIndoorPetVisitor} = await import('/game/pet-indoor-visitor.mjs');
    const {applyInteriorLayout, createInteriorLayout} = await import('/game/interior-layout.mjs');
    const doorway = {x:0, y:3};
    const empty = createInteriorLayout({homeId:'test-home', width:8, height:6, doorway, inventory:{planter:1,rug:1}});
    const placed = applyInteriorLayout(empty, {type:'place', kind:'planter', x:2, y:3, rotation:0}, {
      homeId: empty.homeId, expectedRevision: empty.revision, actors:[{id:'resident', ...doorway}],
    });
    if (!placed.ok) throw Error('Could not place the room fixture planter');
    const rugPlaced=applyInteriorLayout(placed.next,{type:'place',kind:'rug',x:4,y:2,rotation:0},{
      homeId:empty.homeId,expectedRevision:placed.next.revision,actors:[{id:'resident',...doorway}],
    });
    if(!rugPlaced.ok)throw Error('Could not place the room fixture rug');
    const room = rugPlaced.next;
    const planter = room.furniture.find(item=>item.kind==='planter');
    const blocked = new Set([`${planter.x},${planter.y}`]);
    const visitor = createIndoorPetVisitor();
    document.querySelector('#floor').append(visitor.element);

    const update = (owner, visiting = true) => visitor.update({room, blocked, owner, visiting});
    const spot = () => ({
      x: parseFloat(visitor.element.style.left) * room.width / 100,
      y: parseFloat(visitor.element.style.top) * room.height / 100 - .5,
    });
    const trace = [];
    function record() {
      if (visitor.element.hidden || !visitor.element.isConnected) return;
      trace.push(spot());
      requestAnimationFrame(record);
    }
    window.indoorPetProof = {visitor, update, trace, spot};
    update(doorway);
    requestAnimationFrame(record);
    return spot();
  });

  const cat = page.getByRole('img', {name:'团团'});
  await expect(cat).toBeVisible();
  expect(start.x).toBeCloseTo(1.5);
  expect(start.y).toBeCloseTo(3.5);
  await page.evaluate(() => window.indoorPetProof.update({x:5, y:3}));
  await expect.poll(() => page.evaluate(() => {
    const {x, y} = window.indoorPetProof.spot();
    return Math.hypot(x - 5.5, y - 3.5);
  }), {timeout:12000}).toBeLessThan(1);

  const trace = await page.evaluate(() => window.indoorPetProof.trace);
  expect(trace.some(({y}) => y < 3 || y >= 4)).toBe(true);
  expect(trace.some(({x, y}) => Math.floor(x) === 2 && Math.floor(y) === 3)).toBe(false);

  const actor=page.locator('.pet-indoor-visitor');
  await expect(actor).toHaveAttribute('data-pose','rest',{timeout:16000});
  const rest=await page.evaluate(()=>window.indoorPetProof.spot());
  expect(Math.floor(rest.x)).toBeGreaterThanOrEqual(4);
  expect(Math.floor(rest.x)).toBeLessThan(7);
  expect(Math.floor(rest.y)).toBeGreaterThanOrEqual(2);
  expect(Math.floor(rest.y)).toBeLessThan(4);

  await page.evaluate(({x,y})=>window.indoorPetProof.update({x:Math.floor(x),y:Math.floor(y)}),rest);
  await expect(actor).not.toHaveAttribute('data-pose','rest');

  const paused = await page.evaluate(async () => {
    const {update, visitor, spot} = window.indoorPetProof;
    update({x:0, y:3});
    update({x:0, y:3}, false);
    const before = spot();
    for (let frame = 0; frame < 8; frame++) {
      await new Promise(resolve => requestAnimationFrame(resolve));
    }
    return {hidden:visitor.element.hidden, before, after:spot()};
  });
  expect(paused.hidden).toBe(true);
  expect(paused.after).toEqual(paused.before);
  await expect(cat).toBeHidden();

  await page.evaluate(() => window.indoorPetProof.visitor.close());
  await expect(page.locator('.pet-indoor-visitor')).toHaveCount(0);
});
