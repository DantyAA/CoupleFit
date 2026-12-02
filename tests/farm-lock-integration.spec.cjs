const {test, expect} = require('@playwright/test');
const gameUrl = process.env.CF_GAME_TEST_URL || 'http://127.0.0.1:5173/game/';
const lockName = 'couplefit.local-farm.write.v1';
const saveKey = 'couplefit-farm-calendar-v3';

async function openCare(page) {
  await page.goto(gameUrl);
  await expect.poll(() => page.evaluate(() => Boolean(window.CoupleFit2D?.getState().player))).toBe(true);
  await page.locator('#pet-room').click();
}

test('pet care waits for another tab to release the farm write lock', async ({page, context}) => {
  await openCare(page);
  test.skip(!await page.evaluate(() => typeof navigator.locks?.request === 'function'), 'Web Locks not available in this browser');
  const holder = await context.newPage();
  await holder.goto(gameUrl);
  await page.bringToFront();
  try {
    await holder.evaluate(name => {
      window.lockAcquired = false;
      window.lockHold = navigator.locks.request(name, async () => {
        window.lockAcquired = true;
        await new Promise(resolve => { window.releaseLock = resolve; });
      });
    }, lockName);
    await expect.poll(() => holder.evaluate(() => window.lockAcquired)).toBe(true);
    const before = await page.evaluate(key => localStorage.getItem(key), saveKey);
    await page.getByRole('button', {name:'轻轻摸摸'}).click();
    await expect.poll(async () => page.evaluate(async name => (await navigator.locks.query()).pending.some(lock => lock.name === name), lockName)).toBe(true);
    expect(await page.evaluate(key => localStorage.getItem(key), saveKey)).toBe(before);
    expect(await page.evaluate(() => window.CoupleFit2D.getState().save.pet.interactions)).toBe(0);
    await holder.evaluate(() => window.releaseLock());
    await expect.poll(() => page.evaluate(() => window.CoupleFit2D.getState().save.pet.interactions)).toBe(1);
    const saved = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), saveKey);
    expect(saved.pet.interactions).toBe(1);
    expect(saved.pet.affection).toBe(1);
  } finally {
    await holder.evaluate(() => window.releaseLock?.()).catch(() => {});
    await holder.close();
  }
});

test('pet care does not write when Web Locks are unavailable', async ({page}) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'locks', {configurable:true, value:undefined}));
  await openCare(page);
  const before = await page.evaluate(key => localStorage.getItem(key), saveKey);
  await page.getByRole('button', {name:'轻轻摸摸'}).click();
  await expect(page.getByRole('status').filter({hasText:'当前环境无法安全协调农场写入'})).toBeVisible();
  expect(await page.evaluate(key => localStorage.getItem(key), saveKey)).toBe(before);
  expect(await page.evaluate(() => window.CoupleFit2D.getState().save.pet.interactions)).toBe(0);
});


test('closing the care room while waiting cancels the queued action', async ({page, context}) => {
  await openCare(page);
  test.skip(!await page.evaluate(() => typeof navigator.locks?.request === 'function'), 'Web Locks not available in this browser');
  const holder = await context.newPage();
  await holder.goto(gameUrl);
  await page.bringToFront();
  try {
    await holder.evaluate(name => {
      window.lockAcquired = false;
      window.lockHold = navigator.locks.request(name, async () => {
        window.lockAcquired = true;
        await new Promise(resolve => { window.releaseLock = resolve; });
      });
    }, lockName);
    await expect.poll(() => holder.evaluate(() => window.lockAcquired)).toBe(true);
    const before = await page.evaluate(key => localStorage.getItem(key), saveKey);
    await page.getByRole('button', {name:'轻轻摸摸'}).click();
    await expect.poll(() => page.evaluate(async name => (await navigator.locks.query()).pending.some(lock => lock.name === name), lockName)).toBe(true);
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog', {name:'和团团待一会儿'})).toHaveCount(0);
    await holder.evaluate(() => window.releaseLock());
    // This barrier acquires the same exclusive lock behind the queued care request.
    await holder.evaluate(name => navigator.locks.request(name, () => {}), lockName);
    expect(await page.evaluate(key => localStorage.getItem(key), saveKey)).toBe(before);
    expect(await page.evaluate(() => window.CoupleFit2D.getState().save.pet.interactions)).toBe(0);
  } finally {
    await holder.evaluate(() => window.releaseLock?.()).catch(() => {});
    await holder.close();
  }
});
