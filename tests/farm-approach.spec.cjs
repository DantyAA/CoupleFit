const {test,expect}=require('@playwright/test');
test.use({baseURL:'http://127.0.0.1:5173'});
async function selectPlot(page){
 await page.goto('/game/');
 await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D?.getState().player)).not.toBeNull();
 const point=await page.evaluate(()=>{const c=window.CoupleFit2D.game.scene.getScene('farm').cameras.main;return {x:504-c.scrollX,y:744-c.scrollY}});
 await page.mouse.click(point.x,point.y);
 await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.getState().selectedPlot)).toBe('tile-10-15');
}
test('farm action walks to the selected land and executes on arrival',async({page})=>{
 await selectPlot(page);
 await page.locator('#till').click();
 await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.getState().pendingFarmAction?.type)).toBe('till');
 await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.getState().terrain.tiles),{timeout:10000}).toContain('tile-10-15');
 expect(await page.evaluate(()=>window.CoupleFit2D.getState().pendingFarmAction)).toBeNull();
});
test('manual movement cancels an action before arrival',async({page})=>{
 await selectPlot(page);await page.locator('#till').click();
 await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.getState().pendingFarmAction?.type)).toBe('till');
 await page.keyboard.down('ArrowRight');await page.waitForTimeout(150);await page.keyboard.up('ArrowRight');
 await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.getState().pendingFarmAction)).toBeNull();
 await page.waitForTimeout(1200);
 expect(await page.evaluate(()=>window.CoupleFit2D.getState().terrain.tiles)).not.toContain('tile-10-15');
});
test('farm state is checked again when a queued action arrives',async({page})=>{
 await selectPlot(page);await page.locator('#till').click();
 await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.getState().pendingFarmAction?.type)).toBe('till');
 await page.evaluate(()=>localStorage.setItem('couplefit-farm-terrain-v1',JSON.stringify({schemaVersion:1,revision:1,tiles:['tile-10-15']})));
 await expect(page.locator('#notice')).toContainText('已经开垦',{timeout:10000});
 const stored=await page.evaluate(()=>JSON.parse(localStorage.getItem('couplefit-farm-terrain-v1')));
 expect(stored.revision).toBe(1);expect(stored.tiles).toEqual(['tile-10-15']);
});
test('repeated taps while approaching or animating do not replace or duplicate work',async({page})=>{
 await selectPlot(page);await page.locator('#till').click();
 await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.getState().pendingFarmAction?.type)).toBe('till');
 await page.locator('#plant').click();await expect(page.locator('#notice')).toContainText('请稍等');
 await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.getState().terrain.tiles),{timeout:10000}).toContain('tile-10-15');
 await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.game.scene.getScene('farm').actionSprite?.anims.currentAnim?.key)).toBe('farm-hoe');
 await page.locator('#plant').click();await expect(page.locator('#notice')).toContainText('请稍等');
 expect(await page.evaluate(()=>window.CoupleFit2D.getState().save.plots['tile-10-15'])).toBeUndefined();
 await expect.poll(()=>page.evaluate(()=>Boolean(window.CoupleFit2D.game.scene.getScene('farm').actionSprite))).toBe(false);
 await page.locator('#plant').click();await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.getState().save.plots['tile-10-15']?.crop)).toBe('carrot');
});
