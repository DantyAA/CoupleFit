const {openGameMenuAction,clickGameWorld,readyGame}=require('./helpers/game-world-point.cjs');
const {test,expect}=require('@playwright/test');
test.use({baseURL:'http://127.0.0.1:5173'});
async function select(page){
 await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
 await clickGameWorld(page,504,744);
 await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.getState().selectedPlot)).toBe('tile-10-15');
}
const choice=(page,id)=>page.locator(`[data-context-action="${id}"]`);
test('selected soil and crops offer current actions without bypassing animations',async({page})=>{
 await page.goto('/game/');await readyGame(page);
 await page.evaluate(()=>{const s=window.CoupleFit2D.game.scene.getScene('farm');s.player.body.reset(562,744);s.cameras.main.stopFollow();s.cameras.main.centerOn(562,899)});
 await select(page);await expect(choice(page,'till')).toBeVisible();await expect(choice(page,'water')).toHaveCount(0);
 expect(await page.evaluate(()=>window.CoupleFit2D.getState().terrain.tiles)).not.toContain('tile-10-15');
 await choice(page,'till').click();await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.game.scene.getScene('farm').actionSprite?.anims.currentAnim?.key),{intervals:[20]}).toBe('farm-hoe');
 expect(await page.evaluate(()=>window.CoupleFit2D.getState().terrain.tiles)).not.toContain('tile-10-15');
 await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.getState().terrain.tiles),{timeout:10000}).toContain('tile-10-15');
 await select(page);await expect(choice(page,'till')).toHaveCount(0);await expect(choice(page,'plant-carrot')).toBeVisible();
 await choice(page,'plant-carrot').click();await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.game.scene.getScene('farm').actionSprite?.anims.currentAnim?.key),{intervals:[20]}).toBe('farm-plant');
 expect(await page.evaluate(()=>window.CoupleFit2D.getState().save.plots['tile-10-15'])).toBeUndefined();
 await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.getState().save.plots['tile-10-15']?.crop),{timeout:10000}).toBe('carrot');
 await select(page);await expect(choice(page,'water')).toBeVisible();await expect(choice(page,'harvest')).toHaveCount(0);await choice(page,'water').click();
 await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.getState().save.plots['tile-10-15'].wateredToday),{timeout:10000}).toBe(true);
 await select(page);await expect(choice(page,'water')).toHaveCount(0);
 await page.locator('#game-date').click();await page.locator('#next-day').click();await select(page);await expect(choice(page,'water')).toBeVisible();await page.screenshot({path:test.info().outputPath('farm-guidance.png')});
 await openGameMenuAction(page,'toggle-build');await expect(page.locator('#context-actions')).not.toBeVisible();
});
