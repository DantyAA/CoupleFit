const {openGameMenuAction}=require('./helpers/game-world-point.cjs');
const {test,expect}=require('@playwright/test');
test.use({baseURL:'http://127.0.0.1:5173'});
async function start(page){await page.goto('/game/');await expect.poll(()=>page.evaluate(()=>Boolean(window.CoupleFit2D?.game.scene.getScene('farm').player))).toBe(true);await openGameMenuAction(page,'toggle-build')}
async function standAt(page,x,y){await page.evaluate(([x,y])=>{const s=window.CoupleFit2D.game.scene.getScene('farm');s.player.setPosition(x,y);s.player.body.reset(x,y)},[x,y])}
test('nearby materials animate, persist, and cannot be collected twice on the same day',async({page})=>{
 await start(page);await page.locator('#gather').click();await expect(page.locator('#notice')).toContainText('走近');
 await standAt(page,300,720);await expect(page.locator('#gather-info')).toContainText('可以拾取');await page.locator('#gather').click();
 await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.game.scene.getScene('farm').actionSprite?.anims.currentAnim?.key),{intervals:[50]}).toBe('farm-harvest');
 expect(await page.evaluate(()=>window.CoupleFit2D.getState().buildings.materials.wood)).toBe(12);
 await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.getState().buildings.materials.wood)).toBe(15);
 await page.locator('#gather').click();await expect(page.locator('#notice')).toContainText('休息');
 await page.reload();await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D?.getState().buildings.materials.wood)).toBe(15);
});
test('interrupting pickup does not grant material; occupied old land hides the stone',async({page})=>{
 await page.addInitScript(()=>localStorage.setItem('couplefit-farm-terrain-v1',JSON.stringify({schemaVersion:1,revision:1,tiles:['tile-22-20']})));
 await start(page);expect(await page.evaluate(()=>window.CoupleFit2D.game.scene.getScene('farm').resourceSprites.get('stone-south').image.visible)).toBe(false);
 await standAt(page,300,720);await page.locator('#gather').click();await expect.poll(()=>page.evaluate(()=>Boolean(window.CoupleFit2D.game.scene.getScene('farm').actionSprite))).toBe(true);
 await page.locator('#help').click();await page.waitForTimeout(900);expect(await page.evaluate(()=>window.CoupleFit2D.getState().buildings.materials.wood)).toBe(12);
});
