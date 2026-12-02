const {test,expect}=require('@playwright/test');test.use({baseURL:'http://127.0.0.1:5173'});
test('preview explains invalid terrain and shows the selected furniture at a valid tile',async({page})=>{
 await page.goto('/game/');await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D?.getState().player)).not.toBeNull();await page.locator('#toggle-build').click();
 const clickWorld=async(x,y)=>{const p=await page.evaluate(([x,y])=>{const c=window.CoupleFit2D.game.scene.getScene('farm').cameras.main;return{x:x-c.scrollX,y:y-c.scrollY}},[x,y]);await page.mouse.click(p.x,p.y)};
 await clickWorld(648,744);await expect(page.locator('#build-preview-info')).toContainText('远离道路');
 expect(await page.evaluate(()=>window.CoupleFit2D.game.scene.getScene('farm').buildPreviewSprite.visible)).toBe(true);
 await clickWorld(504,744);await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.getState().selectedPlot)).toBe('tile-10-15');
 await page.locator('#build-kind').selectOption('lantern');await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.game.scene.getScene('farm').buildPreviewSprite.texture.key)).toBe('lantern');
 await expect.poll(()=>page.evaluate(()=>{const p=window.CoupleFit2D.getState().player;return Math.hypot(p.x-504,p.y-744)}),{timeout:10000}).toBeLessThan(90);
 await expect(page.locator('#build-preview-info')).toContainText('可以放置');expect(await page.evaluate(()=>window.CoupleFit2D.getState().buildings.objects.length)).toBe(0);
 const visible=await page.evaluate(()=>{const s=window.CoupleFit2D.game.scene.getScene('farm'),c=s.cameras.main;return {y:s.buildPreviewSprite.y-c.scrollY,bar:document.querySelector('.actions').getBoundingClientRect().top}});expect(visible.y).toBeLessThan(visible.bar-20);
 await page.locator('#toggle-build').click();expect(await page.evaluate(()=>window.CoupleFit2D.game.scene.getScene('farm').buildPreviewSprite.visible)).toBe(false);
});
