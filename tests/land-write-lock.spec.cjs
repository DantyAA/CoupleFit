const {clickGameWorld,openGameMenuAction,openBuildCategory}=require('./helpers/game-world-point.cjs');
const {test, expect} = require('@playwright/test');
const gameUrl = process.env.CF_GAME_TEST_URL || 'http://127.0.0.1:5173/game/';
const lockName = 'couplefit.local-farm.write.v1';
const keys = ['couplefit-farm-terrain-v1', 'couplefit-farm-calendar-v3', 'couplefit-legacy-soil-v1'];
const plot = 'tile-10-15';

async function setup(page, crop, noLocks = false) {
  await page.addInitScript(({crop, noLocks}) => {
    if (noLocks) Object.defineProperty(navigator, 'locks', {configurable:true, value:undefined});
    localStorage.setItem('couplefit-farm-terrain-v1', JSON.stringify({schemaVersion:1,revision:1,tiles:['tile-10-15']}));
    if (crop) localStorage.setItem('couplefit-farm-calendar-v2', JSON.stringify({schemaVersion:2,revision:1,inventory:{carrotSeed:4,strawberrySeed:3,pumpkinSeed:2,carrot:0,strawberry:0,pumpkin:0},plots:{'tile-10-15':{crop:'carrot',watered:0,wateredToday:false}},pet:{affection:0,interactions:0,lastAction:null},calendar:{year:1,season:'spring',day:1}}));
  }, {crop, noLocks});
  await page.goto(gameUrl);
  await expect.poll(() => page.evaluate(() => Boolean(window.CoupleFit2D?.getState().player))).toBe(true);
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  await clickGameWorld(page,504,744);
  await expect.poll(() => page.evaluate(() => window.CoupleFit2D.getState().selectedPlot)).toBe(plot);
  await expect.poll(() => page.evaluate(() => {const p=window.CoupleFit2D.getState().player;return Math.min(Math.hypot(p.x-446,p.y-744),Math.hypot(p.x-562,p.y-744));}), {timeout:10000}).toBeLessThan(16);
  await openGameMenuAction(page,'toggle-build');
  await openBuildCategory(page,'整理土地');
  await expect(page.locator(crop ? '#clear-crop' : '#reclaim-soil')).toBeVisible();
}
async function snapshot(page) { return page.evaluate(keys => keys.map(key => localStorage.getItem(key)), keys); }
async function hold(context, page) {
  test.skip(!await page.evaluate(() => typeof navigator.locks?.request === 'function'), 'Web Locks unavailable');
  const holder = await context.newPage();
  await holder.goto(gameUrl);
  await page.bringToFront();
  await holder.evaluate(name => { window.acquired=false; navigator.locks.request(name, async () => { window.acquired=true; await new Promise(resolve => window.release=resolve); }); }, lockName);
  await expect.poll(() => holder.evaluate(() => window.acquired)).toBe(true);
  return holder;
}
async function action(page, crop) {
  if (crop) page.once('dialog', dialog => dialog.accept());
  await page.locator(crop ? '#clear-crop' : '#reclaim-soil').click();
}
async function pending(page) {
  await expect.poll(() => page.evaluate(async name => (await navigator.locks.query()).pending.some(lock => lock.name === name), lockName), {timeout:15000}).toBe(true);
}
async function drain(holder) {
  await holder.evaluate(() => window.release());
  await holder.evaluate(name => navigator.locks.request(name, () => {}), lockName);
}
for (const crop of [true, false]) {
  const label = crop ? 'clearing a crop' : 'reclaiming soil';
  test(`${label} waits for the lock then saves`, async ({page, context}) => {
    await setup(page,crop); const holder=await hold(context,page);
    try {
      const before=await snapshot(page); await action(page,crop); await pending(page);
      expect(await snapshot(page)).toEqual(before);
      await drain(holder);
      if (crop) {
        await expect.poll(() => page.evaluate(() => window.CoupleFit2D.getState().save.plots['tile-10-15'])).toBeUndefined();
        expect(await page.evaluate(() => window.CoupleFit2D.getState().terrain.tiles)).toContain(plot);
      } else await expect.poll(() => page.evaluate(() => window.CoupleFit2D.getState().terrain.tiles)).not.toContain(plot);
    } finally { await holder.evaluate(() => window.release?.()).catch(() => {}); await holder.close(); }
  });
  for (const cancel of ['closing the build panel', 'moving']) {
    test(`${cancel} cancels ${label} while waiting`, async ({page, context}) => {
      await setup(page,crop); const holder=await hold(context,page);
      try {
        const before=await snapshot(page); await action(page,crop); await pending(page);
        if (cancel === 'closing the build panel') await openGameMenuAction(page,'toggle-build');
        else { await page.keyboard.down('ArrowRight'); await page.waitForTimeout(150); await page.keyboard.up('ArrowRight'); }
        await drain(holder);
        expect(await snapshot(page)).toEqual(before);
      } finally { await holder.evaluate(() => window.release?.()).catch(() => {}); await holder.close(); }
    });
  }
  test(`${label} fails closed without Web Locks`, async ({page}) => {
    await setup(page,crop,true); const before=await snapshot(page); await action(page,crop);
    await expect(page.getByRole('status').filter({hasText:'当前环境无法安全协调农场写入'})).toBeVisible({timeout:15000});
    expect(await snapshot(page)).toEqual(before);
  });
}
