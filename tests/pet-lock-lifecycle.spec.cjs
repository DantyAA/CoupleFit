const {test, expect} = require('@playwright/test');
const gameUrl = process.env.CF_GAME_TEST_URL || 'http://127.0.0.1:5173/game/';
const lockName = 'couplefit.local-farm.write.v1';
const saveKey = 'couplefit-farm-calendar-v3';

for (const interruption of ['blur', 'hidden-then-visible']) {
  test(`pet care queued before ${interruption} is cancelled and controls recover`, async ({page, context}) => {
    await page.goto(gameUrl);
    await expect.poll(() => page.evaluate(() => Boolean(window.CoupleFit2D?.getState().player))).toBe(true);
    test.skip(!await page.evaluate(() => typeof navigator.locks?.request === 'function'), 'Web Locks unavailable');
    const holder = await context.newPage();
    await holder.goto(gameUrl);
    await page.bringToFront();
    await page.locator('#pet-room').click();
    const room = page.getByRole('dialog', {name:'和团团待一会儿'});
    const pat = room.getByRole('button', {name:'轻轻摸摸'});
    try {
      await holder.evaluate(name => {
        window.lockAcquired = false;
        navigator.locks.request(name, async () => {
          window.lockAcquired = true;
          await new Promise(resolve => { window.releaseLock = resolve; });
        });
      }, lockName);
      await expect.poll(() => holder.evaluate(() => window.lockAcquired)).toBe(true);
      const before = await page.evaluate(key => localStorage.getItem(key), saveKey);
      await pat.click();
      await expect(pat).toBeDisabled();
      await expect.poll(() => page.evaluate(async name => (await navigator.locks.query()).pending.some(lock => lock.name === name), lockName)).toBe(true);
      await page.evaluate(kind => {
        if (kind === 'blur') window.dispatchEvent(new Event('blur'));
        else {
          Object.defineProperty(document, 'hidden', {configurable:true, value:true});
          document.dispatchEvent(new Event('visibilitychange'));
          Object.defineProperty(document, 'hidden', {configurable:true, value:false});
          document.dispatchEvent(new Event('visibilitychange'));
          delete document.hidden;
        }
      }, interruption);
      await holder.evaluate(() => window.releaseLock());
      await holder.evaluate(name => navigator.locks.request(name, () => {}), lockName);
      await expect(room).toBeVisible();
      await expect(pat).toBeEnabled();
      expect(await page.evaluate(key => localStorage.getItem(key), saveKey)).toBe(before);
      expect(await page.evaluate(() => window.CoupleFit2D.getState().save.pet.interactions)).toBe(0);
    } finally {
      await holder.evaluate(() => window.releaseLock?.()).catch(() => {});
      await holder.close();
    }
  });
}
