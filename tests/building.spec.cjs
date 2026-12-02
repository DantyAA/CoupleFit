const {test,expect}=require('@playwright/test');
test.use({baseURL:'http://127.0.0.1:5173'});
test('place a bench, preserve it on reload, and reclaim its materials',async({page})=>{
 await page.goto('/game/');
 await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D?.getState().player)).not.toBeNull();
 const select=async()=>{const point=await page.evaluate(()=>{const s=window.CoupleFit2D.game.scene.getScene('farm'),c=s.cameras.main;return{x:504-c.scrollX,y:744-c.scrollY}});await page.mouse.click(point.x,point.y);await expect.poll(()=>page.evaluate(()=>{const p=window.CoupleFit2D.getState().player;return Math.hypot(p.x-504,p.y-744)}),{timeout:10000}).toBeLessThan(90)};
 await select();await page.locator('#toggle-build').click();await page.locator('#build-place').click();
 await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.getState().buildings.objects.length)).toBe(1);
 expect(await page.evaluate(()=>window.CoupleFit2D.getState().buildings.materials.wood)).toBe(8);
 await page.locator('#till').click();await expect(page.locator('#notice')).toContainText('这里有家具');
 await page.reload();await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D?.getState().buildings?.objects.length)).toBe(1);
 await select();await page.locator('#toggle-build').click();await page.locator('#build-remove').click();
 await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.getState().buildings.objects.length)).toBe(0);
 expect(await page.evaluate(()=>window.CoupleFit2D.getState().buildings.materials.wood)).toBe(12);
});
test('a cultivated tile cannot be covered by furniture',async({page})=>{
 await page.goto('/game/');
 await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D?.getState().player)).not.toBeNull();
 const point=await page.evaluate(()=>{const s=window.CoupleFit2D.game.scene.getScene('farm'),c=s.cameras.main;return{x:504-c.scrollX,y:744-c.scrollY}});
 await page.mouse.click(point.x,point.y);
 await expect.poll(()=>page.evaluate(()=>{const p=window.CoupleFit2D.getState().player;return Math.hypot(p.x-504,p.y-744)}),{timeout:10000}).toBeLessThan(90);
 await page.locator('#till').click();
 await expect(page.locator('#plot-info')).toContainText('已开垦');
 await page.locator('#toggle-build').click();await page.locator('#build-place').click();
 await expect(page.locator('#notice')).toContainText('农田或作物');
 expect(await page.evaluate(()=>window.CoupleFit2D.getState().buildings.objects)).toHaveLength(0);
});
