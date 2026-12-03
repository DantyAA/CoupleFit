const {test,expect}=require('@playwright/test');
const {openGameMenuAction}=require('./helpers/game-world-point.cjs');
test.use({baseURL:'http://127.0.0.1:5173'});
test('crop draw order follows the player position north and south',async({page})=>{
 await page.addInitScript(()=>localStorage.setItem('couplefit-overworld-2d-v1',JSON.stringify({schemaVersion:1,revision:1,inventory:{carrotSeed:5,strawberrySeed:3,pumpkinSeed:2,carrot:0,strawberry:0,pumpkin:0},plots:{'field-1':{crop:'carrot',watered:2}},pet:{affection:0,interactions:0,lastAction:null}})));
 await page.goto('/game/');await expect.poll(()=>page.evaluate(()=>Boolean(window.CoupleFit2D?.game.scene.getScene('farm')?.plotSprites?.get('field-1')))).toBe(true);
 const check=async y=>{await page.evaluate(y=>{const s=window.CoupleFit2D.game.scene.getScene('farm');s.player.setPosition(410,y);s.player.body.reset(410,y)},y);await page.waitForTimeout(100);return page.evaluate(()=>{const s=window.CoupleFit2D.game.scene.getScene('farm');s.children.depthSort();return {crop:s.plotSprites.get('field-1').depth,player:s.player.depth,cropIndex:s.children.getIndex(s.plotSprites.get('field-1')),playerIndex:s.children.getIndex(s.player)}})};
 await expect.poll(()=>page.evaluate(()=>{const s=window.CoupleFit2D.game.scene.getScene('farm');return s.cropIndicators.get('field-1')?.depth>s.plotSprites.get('field-1')?.depth})).toBe(true);
 const north=await check(670);expect(north.crop).toBeGreaterThan(north.player);expect(north.cropIndex).toBeGreaterThan(north.playerIndex);
 const south=await check(780);expect(south.crop).toBeLessThan(south.player);expect(south.cropIndex).toBeLessThan(south.playerIndex);
});
test('arrow keys in the seed selector do not move the player or leave a held key',async({page})=>{
 await page.goto('/game/');await expect.poll(()=>page.evaluate(()=>Boolean(window.CoupleFit2D?.getState().player))).toBe(true);
 // The seed selector is in the advanced notebook; open its real ancestors
 // before testing form focus suppression.
 await openGameMenuAction(page,'tool-hand');
 await page.locator('#crop').focus();const before=await page.evaluate(()=>window.CoupleFit2D.getState().player);
 await page.keyboard.down('ArrowDown');await page.waitForTimeout(500);await page.keyboard.up('ArrowDown');
 const after=await page.evaluate(()=>window.CoupleFit2D.getState().player);expect(Math.hypot(after.x-before.x,after.y-before.y)).toBeLessThan(1);
 await page.locator('#crop').blur();await page.waitForTimeout(200);
 const settled=await page.evaluate(()=>window.CoupleFit2D.getState().player);expect(Math.hypot(settled.x-before.x,settled.y-before.y)).toBeLessThan(1);
 await page.keyboard.down('ArrowRight');await page.waitForTimeout(400);await page.keyboard.up('ArrowRight');
 expect((await page.evaluate(()=>window.CoupleFit2D.getState().player)).x).toBeGreaterThan(before.x+5);
});
test('on-screen direction buttons respond to keyboard hold and release on blur',async({page})=>{
 await page.goto('/game/');await expect.poll(()=>page.evaluate(()=>Boolean(window.CoupleFit2D?.getState().player))).toBe(true);
 await openGameMenuAction(page,'toggle-dpad');const button=page.getByRole('button',{name:'向右'});await button.focus();
 const before=await page.evaluate(()=>window.CoupleFit2D.getState().player);
 await page.keyboard.down('Space');await page.waitForTimeout(400);await page.keyboard.up('Space');
 const after=await page.evaluate(()=>window.CoupleFit2D.getState().player);expect(after.x).toBeGreaterThan(before.x+5);
 await page.keyboard.down('Enter');await page.waitForTimeout(100);await button.blur();await page.keyboard.up('Enter');
 await page.waitForTimeout(100);const stopped=await page.evaluate(()=>window.CoupleFit2D.getState().player);await page.waitForTimeout(250);
 const settled=await page.evaluate(()=>window.CoupleFit2D.getState().player);expect(Math.abs(settled.x-stopped.x)).toBeLessThan(1);
});
