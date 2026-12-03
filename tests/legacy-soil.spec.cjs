const {openGameMenuAction,openBuildCategory,clickGameWorld,readyGame}=require('./helpers/game-world-point.cjs');
const cropAction=(page,id)=>page.locator(`#context-actions [data-context-action="${id}"]`);
async function landTools(page){if(await page.locator('#build-controls').isHidden())await openGameMenuAction(page,'toggle-build');await openBuildCategory(page,'整理土地');}
async function idle(page){await expect.poll(()=>page.evaluate(()=>Boolean(window.CoupleFit2D.game.scene.getScene('farm').actionSprite))).toBe(false);}
const {test, expect} = require('@playwright/test');
test.use({baseURL: process.env.CF_GAME_TEST_ORIGIN || 'http://127.0.0.1:5173'});

const plots = [
  {id: 'field-4', x: 602, y: 720},
  {id: 'tile-10-15', x: 504, y: 744},
];
async function setup(page, plot) {
  await page.addInitScript(({id}) => {
    // Version 1 predates the separate terrain store; seed it only once so reload
    // really exercises the migrated save rather than recreating the fixture.
    if (!localStorage.getItem('couplefit-overworld-2d-v1')) {
      localStorage.setItem('couplefit-overworld-2d-v1', JSON.stringify({
        schemaVersion: 1, revision: 1,
        inventory: {carrotSeed: 5, strawberrySeed: 3, pumpkinSeed: 2, carrot: 0, strawberry: 0, pumpkin: 0},
        plots: {[id]: {crop: 'carrot', watered: 2}},
        pet: {affection: 0, interactions: 0, lastAction: null}
      }));
    }
  }, plot);
  await page.goto('/game/');
  await readyGame(page);
}
async function selectPlot(page, plot) {
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  await clickGameWorld(page,plot.x,plot.y);
  await expect.poll(() => page.evaluate(() => window.CoupleFit2D.getState().selectedPlot)).toBe(plot.id);
  await expect.poll(() => page.evaluate(({x, y}) => {
    const p = window.CoupleFit2D.getState().player;
    return Math.min(Math.hypot(p.x - (x - 58), p.y - y), Math.hypot(p.x - (x + 58), p.y - y));
  }, plot), {timeout: 10000}).toBeLessThan(16);
}
async function removeCrop(page, mode) {
  if (mode === 'harvest') {
    await cropAction(page,'harvest').click();
  } else {
    await landTools(page);
    await expect(page.locator('#clear-crop')).toBeVisible();
    page.once('dialog', dialog => dialog.accept());
    await page.locator('#clear-crop').click();
  }
}
test('legacy soil is preserved if a crop appears during restoration', async ({page}) => {
  const plot=plots[0];
  await setup(page, plot); await selectPlot(page, plot); await cropAction(page,'harvest').click();
  await expect.poll(() => page.evaluate(id => window.CoupleFit2D.getState().save.plots[id], plot.id), {timeout:10000}).toBeUndefined();
  await idle(page);await landTools(page);await page.locator('#reclaim-soil').click();
  await expect.poll(() => page.evaluate(() => Boolean(window.CoupleFit2D.game.scene.getScene('farm').actionSprite)), {intervals:[20]}).toBe(true);
  await page.evaluate(id => {const s=window.CoupleFit2D.getState().save;s.revision++;s.plots[id]={crop:'carrot',watered:0,wateredToday:false};localStorage.setItem('couplefit-farm-calendar-v3',JSON.stringify(s));},plot.id);
  await expect(page.locator('#notice')).toContainText('农场已变化');
  expect(await page.evaluate(id => JSON.parse(localStorage.getItem('couplefit-legacy-soil-v1')).plots.includes(id),plot.id)).toBe(true);
  expect(await page.evaluate(id => JSON.parse(localStorage.getItem('couplefit-farm-calendar-v3')).plots[id].crop,plot.id)).toBe('carrot');
});
for (const plot of plots) {
  test(`${plot.id} harvested legacy soil can be cleared without changing crops`, async ({page}) => {
    await setup(page, plot);
    await selectPlot(page, plot);
    await cropAction(page,'harvest').click();
    await expect.poll(() => page.evaluate(id => window.CoupleFit2D.getState().save.plots[id], plot.id), {timeout:10000}).toBeUndefined();
    await idle(page);const farmRaw=await page.evaluate(()=>localStorage.getItem('couplefit-farm-calendar-v3'));await landTools(page);
    await expect(page.locator('#reclaim-soil')).toHaveText('整理旧耕地');
    await expect(page.locator('#reclaim-soil')).toBeVisible();
    await page.locator('#reclaim-soil').click();
    await expect(page.locator('#notice')).toContainText('旧耕地已整理');
    expect(await page.evaluate(()=>localStorage.getItem('couplefit-farm-calendar-v3'))).toBe(farmRaw);
    expect(await page.evaluate(id => JSON.parse(localStorage.getItem('couplefit-legacy-soil-v1')).plots.includes(id), plot.id)).toBe(false);
    await page.reload();
    await readyGame(page);
    expect(await page.evaluate(id => JSON.parse(localStorage.getItem('couplefit-legacy-soil-v1')).plots.includes(id), plot.id)).toBe(false);
  });
  for (const mode of ['harvest', 'clear']) {
    test(`${plot.id} legacy crop ${mode} retains usable soil after reload`, async ({page}) => {
      await setup(page, plot);
      await selectPlot(page, plot);
      await removeCrop(page, mode);
      await expect.poll(() => page.evaluate(id => window.CoupleFit2D.getState().save.plots[id], plot.id), {timeout: 10000}).toBeUndefined();
      if (mode === 'clear') await openGameMenuAction(page,'toggle-build');
      await page.reload();
      await readyGame(page);
      await selectPlot(page, plot);
      await cropAction(page,'plant-carrot').click();
      await expect.poll(() => page.evaluate(id => window.CoupleFit2D.getState().save.plots[id]?.crop, plot.id), {timeout: 10000}).toBe('carrot');
      await page.reload();
      await expect.poll(() => page.evaluate(id => window.CoupleFit2D?.getState().save.plots[id]?.crop, plot.id)).toBe('carrot');
      expect(await page.evaluate(id => JSON.parse(localStorage.getItem('couplefit-overworld-2d-v1')).plots[id].watered, plot.id)).toBe(2);
    });
  }
  test(`${plot.id} crop survives when required soil storage fails`, async ({page}) => {
    await setup(page, plot);
    await selectPlot(page, plot);
    await page.evaluate(() => {
      const original = Storage.prototype.setItem;
      window.restoreSoilStorage = () => { Storage.prototype.setItem = original; };
      Storage.prototype.setItem = function(key, value) {
        if (key === 'couplefit-legacy-soil-v1') throw new DOMException('Synthetic quota failure', 'QuotaExceededError');
        return original.call(this, key, value);
      };
    });
    await removeCrop(page, 'harvest');
    await expect.poll(() => page.evaluate(() => Boolean(window.CoupleFit2D.game.scene.getScene('farm').actionSprite)), {intervals: [30], timeout: 10000}).toBe(true);
    await expect.poll(() => page.evaluate(() => Boolean(window.CoupleFit2D.game.scene.getScene('farm').actionSprite)), {timeout: 10000}).toBe(false);
    expect(await page.evaluate(id => window.CoupleFit2D.getState().save.plots[id]?.crop, plot.id)).toBe('carrot');
    await page.evaluate(() => window.restoreSoilStorage());
    await page.reload();
    await expect.poll(() => page.evaluate(id => window.CoupleFit2D?.getState().save.plots[id]?.crop, plot.id)).toBe('carrot');
  });
}

test('a crop write failure after soil preservation can be retried without losing the crop', async ({page}) => {
  const plot = plots[0];
  await setup(page, plot);
  await selectPlot(page, plot);
  await page.evaluate(() => {
    const original = Storage.prototype.setItem;
    window.restoreFarmStorage = () => { Storage.prototype.setItem = original; };
    Storage.prototype.setItem = function(key, value) {
      if (key === 'couplefit-farm-calendar-v3') throw new DOMException('Synthetic quota failure', 'QuotaExceededError');
      return original.call(this, key, value);
    };
  });
  await cropAction(page,'harvest').click();
  await expect.poll(() => page.evaluate(() => Boolean(window.CoupleFit2D.game.scene.getScene('farm').actionSprite)), {intervals: [30]}).toBe(true);
  await expect.poll(() => page.evaluate(() => Boolean(window.CoupleFit2D.game.scene.getScene('farm').actionSprite))).toBe(false);
  expect(await page.evaluate(id => window.CoupleFit2D.getState().save.plots[id]?.crop, plot.id)).toBe('carrot');
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('couplefit-legacy-soil-v1')).plots)).toContain(plot.id);
  await page.evaluate(() => window.restoreFarmStorage());
  await page.reload();
  await readyGame(page);
  await selectPlot(page, plot);
  await cropAction(page,'harvest').click();
  await expect.poll(() => page.evaluate(id => window.CoupleFit2D.getState().save.plots[id], plot.id), {timeout: 10000}).toBeUndefined();
  await idle(page);await selectPlot(page,plot);await cropAction(page,'plant-carrot').click();
  await expect.poll(() => page.evaluate(id => window.CoupleFit2D.getState().save.plots[id]?.crop, plot.id), {timeout: 10000}).toBe('carrot');
});

test('damaged legacy soil bytes block crop removal without being overwritten', async ({page}) => {
  const plot = plots[1], damaged = '{broken synthetic soil';
  await setup(page, plot);
  await selectPlot(page, plot);
  await page.evaluate(raw => localStorage.setItem('couplefit-legacy-soil-v1', raw), damaged);
  await cropAction(page,'harvest').click();
  await expect.poll(() => page.locator('#notice').textContent(), {timeout: 10000}).toMatch(/旧耕地|存档/);
  expect(await page.evaluate(() => localStorage.getItem('couplefit-legacy-soil-v1'))).toBe(damaged);
  expect(await page.evaluate(id => window.CoupleFit2D.getState().save.plots[id]?.crop, plot.id)).toBe('carrot');
  await page.reload();
  expect(await page.evaluate(() => localStorage.getItem('couplefit-legacy-soil-v1'))).toBe(damaged);
  expect(await page.evaluate(id => JSON.parse(localStorage.getItem('couplefit-overworld-2d-v1')).plots[id].crop, plot.id)).toBe('carrot');
});
