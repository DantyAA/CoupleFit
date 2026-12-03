const {openGameMenuAction}=require('./helpers/game-world-point.cjs');
const {test,expect}=require('@playwright/test');
test.use({baseURL:'http://127.0.0.1:5173'});
async function setup(page){
 await page.addInitScript(()=>{if(!localStorage.getItem('couplefit-farm-terrain-v1'))localStorage.setItem('couplefit-farm-terrain-v1',JSON.stringify({schemaVersion:1,revision:1,tiles:['tile-10-15']}))});
 await page.goto('/game/');
 await expect.poll(()=>page.evaluate(()=>Boolean(window.CoupleFit2D?.getState().player))).toBe(true);
 const point=await page.evaluate(()=>{const c=window.CoupleFit2D.game.scene.getScene('farm').cameras.main;return {x:504-c.scrollX,y:744-c.scrollY}});
 await page.mouse.click(point.x,point.y);
 await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.getState().selectedPlot)).toBe('tile-10-15');
 await expect.poll(()=>page.evaluate(()=>{const p=window.CoupleFit2D.getState().player;return Math.min(Math.hypot(p.x-446,p.y-744),Math.hypot(p.x-562,p.y-744))}),{timeout:10000}).toBeLessThan(16);
 await openGameMenuAction(page,'toggle-build');await expect(page.locator('#reclaim-soil')).toBeVisible();
}
test('empty cultivated land can be restored and stays grass after reload',async({page})=>{
 await setup(page);await page.locator('#reclaim-soil').click();
 await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.getState().terrain.tiles)).not.toContain('tile-10-15');
 await expect(page.locator('#notice')).toContainText('恢复成草地');
 await page.reload();await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D?.getState().terrain?.tiles)).not.toContain('tile-10-15');
});
test('a crop appearing during the animation is not removed',async({page})=>{
 await setup(page);await page.locator('#reclaim-soil').click();
 await expect.poll(()=>page.evaluate(()=>Boolean(window.CoupleFit2D.game.scene.getScene('farm').actionSprite)),{intervals:[30]}).toBe(true);
 await page.evaluate(()=>{const s=window.CoupleFit2D.getState().save;s.revision++;s.plots['tile-10-15']={crop:'carrot',watered:0,wateredToday:false};localStorage.setItem('couplefit-farm-calendar-v3',JSON.stringify(s))});
 await expect.poll(()=>page.evaluate(()=>Boolean(window.CoupleFit2D.game.scene.getScene('farm').actionSprite))).toBe(false);
 const state=await page.evaluate(()=>window.CoupleFit2D.getState());
 expect(state.terrain.tiles).toContain('tile-10-15');expect(state.save.plots['tile-10-15'].crop).toBe('carrot');
 await expect(page.locator('#reclaim-soil')).toBeHidden();
});
test('a changed terrain revision is not silently reclaimed',async({page})=>{
 await setup(page);await page.locator('#reclaim-soil').click();
 await expect.poll(()=>page.evaluate(()=>Boolean(window.CoupleFit2D.game.scene.getScene('farm').actionSprite)),{intervals:[20]}).toBe(true);
 await page.evaluate(()=>{const key='couplefit-farm-terrain-v1';const terrain=JSON.parse(localStorage.getItem(key));terrain.revision++;localStorage.setItem(key,JSON.stringify(terrain))});
 await expect(page.locator('#notice')).toContainText('农场已变化');
 const terrain=await page.evaluate(()=>JSON.parse(localStorage.getItem('couplefit-farm-terrain-v1')));
 expect(terrain.revision).toBe(2);expect(terrain.tiles).toContain('tile-10-15');
});
test('closing the building panel during restoration preserves the soil',async({page})=>{
 await setup(page);await page.locator('#reclaim-soil').click();
 await expect.poll(()=>page.evaluate(()=>Boolean(window.CoupleFit2D.game.scene.getScene('farm').actionSprite)),{intervals:[20]}).toBe(true);
 await openGameMenuAction(page,'toggle-build');await expect(page.locator('#notice')).toContainText('位置已改变');
 expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('couplefit-farm-terrain-v1')).tiles)).toContain('tile-10-15');
});
