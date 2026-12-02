const {test, expect} = require('@playwright/test');
test.setTimeout(60000);
const gameUrl = process.env.CF_GAME_TEST_URL || 'http://127.0.0.1:5173/game/';
const lockName = 'couplefit.local-farm.write.v1';
const farmKey = 'couplefit-farm-calendar-v3';
const terrainKey = 'couplefit-farm-terrain-v1';

async function ready(page) {
  await page.goto(gameUrl);
  await expect.poll(() => page.evaluate(() => Boolean(window.CoupleFit2D?.getState().player)), {timeout:15000}).toBe(true);
}
async function hold(context, page) {
  test.skip(!await page.evaluate(() => typeof navigator.locks?.request === 'function'), 'Web Locks unavailable');
  const holder = await context.newPage();
  await holder.goto(new URL('/icon.svg',gameUrl).href);
  await holder.evaluate(name => {
    window.acquired = false;
    navigator.locks.request(name, async () => { window.acquired = true; await new Promise(resolve => { window.release = resolve; }); });
  }, lockName);
  await expect.poll(() => holder.evaluate(() => window.acquired)).toBe(true);
  return holder;
}
async function pending(page, count) {
  await expect.poll(() => page.evaluate(async name => (await navigator.locks.query()).pending.filter(l => l.name === name).length, lockName), {timeout:15000}).toBe(count);
}
async function drain(holder) {
  await holder.evaluate(() => window.release());
  await holder.evaluate(name => navigator.locks.request(name, () => {}), lockName);
}
async function selectPlot(page) {
  const point = await page.evaluate(() => {
    const camera = window.CoupleFit2D.game.scene.getScene('farm').cameras.main;
    return {x:504-camera.scrollX,y:744-camera.scrollY};
  });
  await page.mouse.click(point.x,point.y);
  await expect.poll(() => page.evaluate(() => window.CoupleFit2D.getState().selectedPlot)).toBe('tile-10-15');
}

test('queued pet care and planting preserve both effects or cancel when changing tabs', async ({page,context}) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem('synthetic-cross-writes-seeded')) {
      localStorage.setItem('couplefit-farm-terrain-v1', JSON.stringify({schemaVersion:1,revision:1,tiles:['tile-10-15']}));
      localStorage.setItem('synthetic-cross-writes-seeded','1');
    }
  });
  await ready(page);
  const care = await context.newPage(); await ready(care);
  const holder = await hold(context,page);
  try {
    await page.bringToFront(); await selectPlot(page);
    const seeds = await page.evaluate(() => window.CoupleFit2D.getState().save.inventory.carrotSeed);
    await page.locator('#plant').click(); await pending(page,1);
    await care.bringToFront(); await care.locator('#pet-room').click();
    await care.getByRole('button',{name:'轻轻摸摸'}).click(); await pending(care,2);
    await drain(holder);
    const saved = await care.evaluate(key => JSON.parse(localStorage.getItem(key)),farmKey);
    // Switching away may cancel the queued planting; whichever result occurred must
    // remain internally consistent with seed consumption and the pet interaction.
    expect([0,1]).toContain(saved.pet.interactions);
    expect(saved.pet.affection).toBe(saved.pet.interactions);
    if (!saved.pet.interactions) await expect(care.getByRole('dialog', {name:'和团团待一会儿'})).toHaveCount(0);
    if (saved.plots['tile-10-15']) {
      expect(saved.plots['tile-10-15'].crop).toBe('carrot');
      expect(saved.inventory.carrotSeed).toBe(seeds-1);
    } else expect(saved.inventory.carrotSeed).toBe(seeds);
    expect(Boolean(saved.plots['tile-10-15']) || saved.pet.interactions === 1).toBe(true);
    expect(JSON.parse(await care.evaluate(key => localStorage.getItem(key),terrainKey)).tiles).toContain('tile-10-15');
  } finally { await holder.evaluate(() => window.release?.()).catch(() => {}); await holder.close(); await care.close(); }
});

test('queued day advance and pet care cannot overwrite each other', async ({page,context}) => {
  await ready(page);
  const care = await context.newPage(); await ready(care);
  const holder = await hold(context,page);
  try {
    await page.bringToFront(); await page.locator('#game-date').click();
    await page.locator('#next-day').click(); await pending(page,1);
    await care.bringToFront(); await care.locator('#pet-room').click();
    await care.getByRole('button',{name:'轻轻摸摸'}).click(); await pending(care,2);
    await drain(holder);
    const saved = await care.evaluate(key => JSON.parse(localStorage.getItem(key)),farmKey);
    expect([0,1]).toContain(saved.pet.interactions);
    expect(saved.pet.affection).toBe(saved.pet.interactions);
    if (!saved.pet.interactions) await expect(care.getByRole('dialog', {name:'和团团待一会儿'})).toHaveCount(0);
    expect([1,2]).toContain(saved.calendar.day);
    expect(saved.calendar.day === 2 || saved.pet.interactions === 1).toBe(true);
    expect(saved.revision).toBe(Number(saved.calendar.day === 2) + saved.pet.interactions);
  } finally { await holder.evaluate(() => window.release?.()).catch(() => {}); await holder.close(); await care.close(); }
});

test('mixed care and farming actions leave storage untouched without Web Locks', async ({page,context}) => {
  await context.addInitScript(() => {
    Object.defineProperty(navigator,'locks',{configurable:true,value:undefined});
    if (!localStorage.getItem('synthetic-cross-no-lock-seeded')) {
      localStorage.setItem('couplefit-farm-terrain-v1',JSON.stringify({schemaVersion:1,revision:1,tiles:['tile-10-15']}));
      localStorage.setItem('synthetic-cross-no-lock-seeded','1');
    }
  });
  await ready(page); const care=await context.newPage(); await ready(care);
  const before=await page.evaluate(keys => keys.map(key=>localStorage.getItem(key)),[farmKey,terrainKey]);
  await page.bringToFront(); await selectPlot(page); await page.locator('#plant').click();
  await expect(page.getByRole('status').filter({hasText:'当前环境无法安全协调农场写入'})).toBeVisible({timeout:15000});
  await care.bringToFront(); await care.locator('#pet-room').click(); await care.getByRole('button',{name:'轻轻摸摸'}).click();
  await expect(care.getByRole('status').filter({hasText:'当前环境无法安全协调农场写入'})).toBeVisible();
  expect(await care.evaluate(keys => keys.map(key=>localStorage.getItem(key)),[farmKey,terrainKey])).toEqual(before);
});
