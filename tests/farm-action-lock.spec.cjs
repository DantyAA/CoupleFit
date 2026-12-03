const {test, expect} = require('@playwright/test');
const {clickGameWorld,openGameMenuAction}=require('./helpers/game-world-point.cjs');
const gameUrl = process.env.CF_GAME_TEST_URL || 'http://127.0.0.1:5173/game/';
const lockName = 'couplefit.local-farm.write.v1';
const terrainKey = 'couplefit-farm-terrain-v1';
const farmKey = 'couplefit-farm-calendar-v3';

async function selectPlot(page, x = 504, y = 744) {
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  await clickGameWorld(page,x,y);
}
async function openFarm(page) {
  await page.goto(gameUrl);
  await expect.poll(() => page.evaluate(() => Boolean(window.CoupleFit2D?.getState().player))).toBe(true);
  await selectPlot(page);
  await expect.poll(() => page.evaluate(() => window.CoupleFit2D.getState().selectedPlot)).toBe('tile-10-15');
}
async function holdLock(context, page) {
  test.skip(!await page.evaluate(() => typeof navigator.locks?.request === 'function'), 'Web Locks unavailable');
  const holder = await context.newPage();
  await holder.goto(gameUrl);
  await page.bringToFront();
  await holder.evaluate(name => {
    window.lockAcquired = false;
    navigator.locks.request(name, async () => {
      window.lockAcquired = true;
      await new Promise(resolve => { window.releaseLock = resolve; });
    });
  }, lockName);
  await expect.poll(() => holder.evaluate(() => window.lockAcquired)).toBe(true);
  return holder;
}
async function queueTill(page) {
  await selectPlot(page);
  await page.locator('[data-context-action="till"]').click();
  await expect.poll(() => page.evaluate(async name => (await navigator.locks.query()).pending.some(lock => lock.name === name), lockName), {timeout:15000}).toBe(true);
}
async function snapshot(page) {
  return page.evaluate(keys => keys.map(key => localStorage.getItem(key)), [terrainKey, farmKey]);
}
async function releaseAndDrain(holder) {
  await holder.evaluate(() => window.releaseLock());
  await holder.evaluate(name => navigator.locks.request(name, () => {}), lockName);
}

test('tilling waits for the farm write lock before saving', async ({page, context}) => {
  await openFarm(page);
  const holder = await holdLock(context, page);
  try {
    const before = await snapshot(page);
    await queueTill(page);
    expect(await snapshot(page)).toEqual(before);
    expect(await page.evaluate(() => window.CoupleFit2D.getState().terrain.tiles)).not.toContain('tile-10-15');
    await releaseAndDrain(holder);
    await expect.poll(() => page.evaluate(() => window.CoupleFit2D.getState().terrain.tiles)).toContain('tile-10-15');
    expect(JSON.parse(await page.evaluate(key => localStorage.getItem(key), terrainKey)).tiles).toContain('tile-10-15');
  } finally {
    await holder.evaluate(() => window.releaseLock?.()).catch(() => {});
    await holder.close();
  }
});

test('movement cancels tilling while waiting for the lock', async ({page, context}) => {
  await openFarm(page);
  const holder = await holdLock(context, page);
  try {
    const before = await snapshot(page);
    await queueTill(page);
    await page.keyboard.down('ArrowRight');
    await page.waitForTimeout(150);
    await page.keyboard.up('ArrowRight');
    await releaseAndDrain(holder);
    expect(await snapshot(page)).toEqual(before);
    expect(await page.evaluate(() => window.CoupleFit2D.getState().terrain.tiles)).not.toContain('tile-10-15');
  } finally {
    await holder.evaluate(() => window.releaseLock?.()).catch(() => {});
    await holder.close();
  }
});

test('selecting another plot cancels tilling while waiting for the lock', async ({page, context}) => {
  await openFarm(page);
  const holder = await holdLock(context, page);
  try {
    const before = await snapshot(page);
    await queueTill(page);
    await selectPlot(page, 552, 744);
    await expect.poll(() => page.evaluate(() => window.CoupleFit2D.getState().selectedPlot)).toBe('tile-11-15');
    await releaseAndDrain(holder);
    expect(await snapshot(page)).toEqual(before);
    expect(await page.evaluate(() => window.CoupleFit2D.getState().terrain.tiles)).not.toContain('tile-10-15');
  } finally {
    await holder.evaluate(() => window.releaseLock?.()).catch(() => {});
    await holder.close();
  }
});

test('tilling preserves existing saves when Web Locks are unavailable', async ({page}) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'locks', {configurable:true, value:undefined}));
  await openFarm(page);
  const before = await snapshot(page);
  await selectPlot(page);
  await page.locator('[data-context-action="till"]').click();
  await expect(page.getByRole('status').filter({hasText:'当前环境无法安全协调农场写入'})).toBeVisible({timeout:15000});
  expect(await snapshot(page)).toEqual(before);
  expect(await page.evaluate(() => window.CoupleFit2D.getState().terrain.tiles)).not.toContain('tile-10-15');
});

test('planting waits for the lock before consuming a seed', async ({page, context}) => {
  await page.addInitScript(() => localStorage.setItem('couplefit-farm-terrain-v1', JSON.stringify({schemaVersion:1,revision:1,tiles:['tile-10-15']})));
  await openFarm(page);
  const holder = await holdLock(context, page);
  try {
    const before = await snapshot(page);
    const seeds = await page.evaluate(() => window.CoupleFit2D.getState().save.inventory.carrotSeed);
    await selectPlot(page);
    await page.locator('[data-context-action="plant-carrot"]').click();
    await expect.poll(() => page.evaluate(async name => (await navigator.locks.query()).pending.some(lock => lock.name === name), lockName), {timeout:15000}).toBe(true);
    expect(await snapshot(page)).toEqual(before);
    expect(await page.evaluate(() => window.CoupleFit2D.getState().save.inventory.carrotSeed)).toBe(seeds);
    await releaseAndDrain(holder);
    await expect.poll(() => page.evaluate(() => window.CoupleFit2D.getState().save.plots['tile-10-15']?.crop)).toBe('carrot');
    expect(await page.evaluate(() => window.CoupleFit2D.getState().save.inventory.carrotSeed)).toBe(seeds-1);
  } finally {
    await holder.evaluate(() => window.releaseLock?.()).catch(() => {});
    await holder.close();
  }
});

test('opening and closing help cancels tilling while waiting for the lock', async ({page, context}) => {
  await openFarm(page);
  const holder = await holdLock(context, page);
  try {
    const before = await snapshot(page);
    await queueTill(page);
    await openGameMenuAction(page,'help');
    await page.locator('#close').click();
    await releaseAndDrain(holder);
    expect(await snapshot(page)).toEqual(before);
    expect(await page.evaluate(() => window.CoupleFit2D.getState().terrain.tiles)).not.toContain('tile-10-15');
  } finally {
    await holder.evaluate(() => window.releaseLock?.()).catch(() => {});
    await holder.close();
  }
});
