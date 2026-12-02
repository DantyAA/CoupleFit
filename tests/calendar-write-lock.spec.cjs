const {test, expect} = require('@playwright/test');
const gameUrl = process.env.CF_GAME_TEST_URL || 'http://127.0.0.1:5173/game/';
const lockName = 'couplefit.local-farm.write.v1';
const saveKey = 'couplefit-farm-calendar-v3';

async function setup(page, noLocks = false) {
  await page.addInitScript(({noLocks}) => {
    if (noLocks) Object.defineProperty(navigator, 'locks', {configurable:true, value:undefined});
    localStorage.setItem('couplefit-farm-calendar-v2', JSON.stringify({schemaVersion:2,revision:1,inventory:{carrotSeed:4,strawberrySeed:3,pumpkinSeed:2,carrot:0,strawberry:0,pumpkin:0},plots:{'tile-10-15':{crop:'carrot',watered:0,wateredToday:true}},pet:{affection:0,interactions:0,lastAction:null},calendar:{year:1,season:'spring',day:1}}));
  }, {noLocks});
  await page.goto(gameUrl);
  await expect.poll(() => page.evaluate(() => Boolean(window.CoupleFit2D?.getState().player))).toBe(true);
  await page.locator('#game-date').click();
  await expect(page.locator('#next-day')).toBeVisible();
}
async function hold(context, page) {
  test.skip(!await page.evaluate(() => typeof navigator.locks?.request === 'function'), 'Web Locks unavailable');
  const holder=await context.newPage();
  await holder.goto(gameUrl);
  await page.bringToFront();
  await holder.evaluate(name => { window.acquired=false; navigator.locks.request(name, async () => { window.acquired=true; await new Promise(resolve => { window.release=resolve; }); }); }, lockName);
  await expect.poll(() => holder.evaluate(() => window.acquired)).toBe(true);
  return holder;
}
async function pending(page) {
  await expect.poll(() => page.evaluate(async name => (await navigator.locks.query()).pending.some(lock => lock.name===name),lockName)).toBe(true);
}
async function drain(holder) {
  await holder.evaluate(() => window.release());
  await holder.evaluate(name => navigator.locks.request(name, () => {}),lockName);
}
async function snapshot(page) { return page.evaluate(key => localStorage.getItem(key),saveKey); }

test('advancing a day waits for the lock before growing watered crops', async ({page,context}) => {
  await setup(page); const holder=await hold(context,page);
  try {
    const before=await snapshot(page);
    await page.locator('#next-day').click(); await pending(page);
    expect(await snapshot(page)).toBe(before);
    await drain(holder);
    await expect.poll(() => page.evaluate(() => window.CoupleFit2D.getState().save.calendar.day)).toBe(2);
    const saved=JSON.parse(await snapshot(page));
    expect(saved.calendar.day).toBe(2);
    expect(saved.plots['tile-10-15'].watered).toBe(1);
  } finally { await holder.evaluate(() => window.release?.()).catch(() => {}); await holder.close(); }
});

test('repeated advance clicks while waiting only advance once', async ({page,context}) => {
  await setup(page); const holder=await hold(context,page);
  try {
    const before=await snapshot(page);
    await page.locator('#next-day').click(); await pending(page);
    await page.locator('#next-day').evaluate(button => button.click());
    expect(await snapshot(page)).toBe(before);
    await drain(holder);
    await expect.poll(() => page.evaluate(() => window.CoupleFit2D.getState().save.calendar.day)).toBe(2);
    expect(JSON.parse(await snapshot(page)).calendar.day).toBe(2);
  } finally { await holder.evaluate(() => window.release?.()).catch(() => {}); await holder.close(); }
});

test('closing the calendar cancels a queued day advance', async ({page,context}) => {
  await setup(page); const holder=await hold(context,page);
  try {
    const before=await snapshot(page);
    await page.locator('#next-day').click(); await pending(page);
    await page.locator('#close').click();
    await expect(page.locator('#dialog')).not.toBeVisible();
    await drain(holder);
    expect(await snapshot(page)).toBe(before);
    expect(await page.evaluate(() => window.CoupleFit2D.getState().save.calendar.day)).toBe(1);
  } finally { await holder.evaluate(() => window.release?.()).catch(() => {}); await holder.close(); }
});

test('advancing a day fails closed when Web Locks are unavailable', async ({page}) => {
  await setup(page,true); const before=await snapshot(page);
  await page.locator('#next-day').click();
  await expect(page.getByRole('status').filter({hasText:'当前环境无法安全协调农场写入'})).toBeVisible();
  expect(await snapshot(page)).toBe(before);
  expect(await page.evaluate(() => window.CoupleFit2D.getState().save.calendar.day)).toBe(1);
});

test('reopening the calendar does not revive a cancelled day advance', async ({page,context}) => {
  await setup(page); const holder=await hold(context,page);
  try {
    const before=await snapshot(page);
    await page.locator('#next-day').click(); await pending(page);
    await page.locator('#close').click();
    await page.locator('#game-date').click();
    await expect(page.locator('#next-day')).toBeVisible();
    await drain(holder);
    expect(await snapshot(page)).toBe(before);
    expect(await page.evaluate(() => window.CoupleFit2D.getState().save.calendar.day)).toBe(1);
  } finally { await holder.evaluate(() => window.release?.()).catch(() => {}); await holder.close(); }
});
