const {test,expect}=require('@playwright/test');
const {readyGame,clickGameWorld,openBuildCategory,openGameMenuAction}=require('./helpers/game-world-point.cjs');test.use({baseURL:'http://127.0.0.1:5173'});
test('interrupting a rotation keeps the original bench direction',async({page})=>{
 await page.addInitScript(()=>localStorage.setItem('couplefit-building-v1',JSON.stringify({schemaVersion:1,revision:1,nextId:2,materials:{wood:8,stone:8},objects:[{id:'object-1',kind:'bench',tileId:'tile-10-15'}]})));
 await page.goto('/game/');await readyGame(page);
 await page.evaluate(()=>{const s=window.CoupleFit2D.game.scene.getScene('farm');s.player.body.reset(562,744);s.partner.setPosition(750,700);s.cat.setPosition(750,700)});
 await openGameMenuAction(page,'toggle-build');
 await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));await clickGameWorld(page,504,744);
 await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.getState().selectedPlot)).toBe('tile-10-15');
 await openBuildCategory(page,'调整家具');await page.locator('#build-rotate').click();
 await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.game.scene.getScene('farm').actionSprite?.anims.currentAnim?.key),{intervals:[30]}).toBe('farm-adjust');
 await page.keyboard.down('ArrowRight');await expect.poll(()=>page.evaluate(()=>Boolean(window.CoupleFit2D.game.scene.getScene('farm').actionSprite))).toBe(false);await page.keyboard.up('ArrowRight');
 await page.waitForTimeout(900);
 const state=await page.evaluate(()=>JSON.parse(localStorage.getItem('couplefit-building-v1')));
 expect(state.revision).toBe(1);expect(state.objects[0].orientation).toBeUndefined();
});
test('rotate an existing bench, preserve it on reload and move its collision footprint',async({page})=>{
 await page.addInitScript(()=>{if(!localStorage.getItem('couplefit-building-v1'))localStorage.setItem('couplefit-building-v1',JSON.stringify({schemaVersion:1,revision:1,nextId:2,materials:{wood:8,stone:8},objects:[{id:'object-1',kind:'bench',tileId:'tile-10-15'}]}))});
 await page.goto('/game/');await readyGame(page);
 await page.evaluate(()=>{const s=window.CoupleFit2D.game.scene.getScene('farm');s.player.body.reset(562,744);s.partner.setPosition(750,700);s.cat.setPosition(750,700)});
 await openGameMenuAction(page,'toggle-build');
 await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));await clickGameWorld(page,504,744);
 await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.getState().selectedPlot)).toBe('tile-10-15');
 await expect(page.locator('#build-preview-info')).toContainText('已选中长椅');await openBuildCategory(page,'调整家具');await page.locator('#build-rotate').click();
 await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.getState().buildings.objects[0].orientation)).toBe('side');
 expect(await page.evaluate(()=>{const s=window.CoupleFit2D.game.scene.getScene('farm');const zone=s.furniturePhysics.find(({zone})=>zone.x===504&&zone.y===744)?.zone;return {texture:s.buildingSprites.get('object-1').texture.key,width:zone?.width,height:zone?.height}})).toEqual({texture:'bench-side',width:18,height:60});
 await page.reload();await readyGame(page);await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D?.getState().buildings?.objects[0]?.orientation)).toBe('side');
 expect(await page.evaluate(()=>window.CoupleFit2D.game.scene.getScene('farm').buildingSprites.get('object-1').texture.key)).toBe('bench-side');
});
