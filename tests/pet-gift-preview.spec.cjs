const {test, expect} = require('@playwright/test');

const gameUrl = process.env.CF_GAME_TEST_URL || 'http://127.0.0.1:5173/game/';

async function openCareWithGifts(page) {
  await page.goto(gameUrl);
  await expect.poll(() => page.evaluate(() => Boolean(window.CoupleFit2D?.getState().player))).toBe(true);
  await page.evaluate(() => {
    const save = window.CoupleFit2D.getState().save;
    save.inventory.strawberry = 2;
    save.dishes.carrot_soup = 1;
    localStorage.setItem('couplefit-farm-calendar-v3', JSON.stringify(save));
  });
  await page.reload();
  await expect.poll(() => page.evaluate(() => window.CoupleFit2D?.getState().save.inventory.strawberry)).toBe(2);
  await page.locator('#pet-room').click();
}

test('farm gift preview is read only and the portrait shows a saved harvest', async ({page}) => {
  await openCareWithGifts(page);
  const preview = page.locator('.pet-room-gift-preview');
  const placedGift = page.locator('.pet-room-placed-gift');
  const select = page.getByLabel('选择农场礼物');
  await select.selectOption('strawberry');
  await expect(preview).toContainText('背包有 2 份');
  await expect(preview.locator('img')).toHaveAttribute('src', /inventory-strawberry/);
  await expect(placedGift).toBeHidden();
  expect(await page.evaluate(() => window.CoupleFit2D.getState().save.inventory.strawberry)).toBe(2);

  await page.getByRole('button', {name:'送收获礼物'}).click();
  await expect(placedGift).toBeVisible();
  await expect(placedGift).toHaveCSS('background-image', /inventory-strawberry/);
  await expect(preview).toContainText('背包有 1 份');
  const save = await page.evaluate(() => window.CoupleFit2D.getState().save);
  expect(save.inventory.strawberry).toBe(1);
  expect(save.dishes.carrot_soup).toBe(1);
  expect(save.pet.interactions).toBe(1);

  await select.selectOption('carrot_soup');
  await expect(preview).toContainText('准备野餐');
  await expect(preview.locator('img')).toHaveAttribute('src', /inventory-carrot-soup/);
  await expect(placedGift).toHaveCSS('background-image', /inventory-strawberry/);
});

test('a stale picnic preview cannot place or spend the dish', async ({page}) => {
  await openCareWithGifts(page);
  await page.getByLabel('选择农场礼物').selectOption('carrot_soup');
  await page.evaluate(() => {
    const key = 'couplefit-farm-calendar-v3';
    const save = JSON.parse(localStorage.getItem(key));
    save.revision++;
    save.dishes.carrot_soup = 0;
    localStorage.setItem(key, JSON.stringify(save));
  });

  await page.getByRole('button', {name:'送收获礼物'}).click();
  await expect(page.locator('.pet-room-feedback')).toContainText('照护未保存');
  await expect(page.locator('.pet-room-placed-gift')).toBeHidden();
  const save = await page.evaluate(() => JSON.parse(localStorage.getItem('couplefit-farm-calendar-v3')));
  expect(save.inventory.strawberry).toBe(2);
  expect(save.pet.interactions).toBe(0);
});
