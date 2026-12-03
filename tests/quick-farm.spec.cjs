const {openGameMenuAction}=require('./helpers/game-world-point.cjs');
const {test,expect}=require('@playwright/test');
test.use({baseURL:'http://127.0.0.1:5173'});
test('selected soil and crops highlight the appropriate tool without bypassing animations',async({page})=>{
 await page.goto('/game/');await expect.poll(()=>page.evaluate(()=>Boolean(window.CoupleFit2D?.getState().player))).toBe(true);
 const point=await page.evaluate(()=>{const s=window.CoupleFit2D.game.scene.getScene('farm');s.player.setPosition(562,744);s.player.body.reset(562,744);s.cameras.main.stopFollow();s.cameras.main.centerOn(562,899);return {x:504-s.cameras.main.scrollX,y:744-s.cameras.main.scrollY}});await page.mouse.click(point.x,point.y);
 await expect(page.locator('#till')).toHaveAttribute('data-suggested','true');await page.locator('#till').click();await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.getState().terrain.tiles),{timeout:10000}).toContain('tile-10-15');
 await expect(page.locator('#plant')).toHaveAttribute('data-suggested','true');await page.locator('#plant').click();await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.getState().save.plots['tile-10-15']?.crop),{timeout:10000}).toBe('carrot');
 await expect(page.locator('#water')).toHaveAttribute('data-suggested','true');await page.locator('#water').click();await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.getState().save.plots['tile-10-15'].wateredToday),{timeout:10000}).toBe(true);await expect(page.locator('.actions [data-suggested]')).toHaveCount(0);
 await page.locator('#game-date').click();await page.locator('#next-day').click();await expect(page.locator('#water')).toHaveAttribute('data-suggested','true');await page.screenshot({path:test.info().outputPath('farm-guidance.png')});
 await openGameMenuAction(page,'toggle-build');await expect(page.locator('.actions [data-suggested]')).toHaveCount(0);
});
