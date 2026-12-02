const {test, expect} = require('@playwright/test');

test('walking pose follows movement, stops when blocked, and preserves action facing', async ({page}) => {
  await page.goto('http://127.0.0.1:5173/game/');
  await expect.poll(() => page.evaluate(() => Boolean(window.CoupleFit2D?.getState().player))).toBe(true);
  await page.keyboard.down('ArrowLeft');
  await expect.poll(() => page.evaluate(() => {
    const s=window.CoupleFit2D.game.scene.getScene('farm');
    return Boolean(s.walkSprite && s.walkSprite.flipX);
  })).toBe(true);
  // A motionless body models sustained contact with an obstacle while input remains held.
  await page.evaluate(() => { window.CoupleFit2D.game.scene.getScene('farm').player.body.moves=false; });
  await expect.poll(() => page.evaluate(() => Boolean(window.CoupleFit2D.game.scene.getScene('farm').walkSprite))).toBe(false);
  await page.keyboard.up('ArrowLeft');
  await expect.poll(() => page.evaluate(() => window.CoupleFit2D.game.scene.getScene('farm').keys.LEFT.isDown)).toBe(false);
  await page.evaluate(() => {
    const s=window.CoupleFit2D.game.scene.getScene('farm');
    s.player.body.moves=true;
    s.playFarmAction('till',{x:s.player.x+50,y:s.player.y});
  });
  await expect.poll(() => page.evaluate(() => Boolean(window.CoupleFit2D.game.scene.getScene('farm').actionSprite))).toBe(false);
  expect(await page.evaluate(() => window.CoupleFit2D.game.scene.getScene('farm').player.flipX)).toBe(false);
});
