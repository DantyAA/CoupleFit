const {clickGameWorld,readyGame}=require('./helpers/game-world-point.cjs');
const {test,expect}=require('@playwright/test');
test.use({baseURL:'http://127.0.0.1:5173'});
test('ripe strawberries remain as a regrowing plant after the harvest animation',async({page})=>{
 await page.addInitScript(()=>{
  if(!localStorage.getItem('couplefit-farm-terrain-v1'))localStorage.setItem('couplefit-farm-terrain-v1',JSON.stringify({schemaVersion:1,revision:1,tiles:['tile-10-15']}));
  if(!localStorage.getItem('couplefit-farm-calendar-v2'))localStorage.setItem('couplefit-farm-calendar-v2',JSON.stringify({schemaVersion:2,revision:1,inventory:{carrotSeed:6,strawberrySeed:2,pumpkinSeed:2,carrot:0,strawberry:0,pumpkin:0},plots:{'tile-10-15':{crop:'strawberry',watered:2,wateredToday:false}},pet:{affection:0,interactions:0,lastAction:null},calendar:{year:1,season:'spring',day:1}}));
 });
 await page.goto('/game/');await readyGame(page);await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D?.game.scene.getScene('farm').plotSprites?.get('tile-10-15')?.texture.key)).toBe('strawberry');
 await clickGameWorld(page,504,744);
 await page.locator('[data-context-action="harvest"]').click();await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.getState().save.inventory.strawberry),{timeout:10000}).toBe(3);
 await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.game.scene.getScene('farm').plotSprites.get('tile-10-15').texture.key)).toBe('strawberry-young');
 await expect(page.locator('#notice')).toContainText('再次结果');
 await page.reload();await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D?.game.scene.getScene('farm').plotSprites?.get('tile-10-15')?.texture.key)).toBe('strawberry-young');
 expect(await page.evaluate(()=>window.CoupleFit2D.getState().save.inventory.strawberrySeed)).toBe(2);
 await page.screenshot({path:test.info().outputPath('strawberry-regrow.png')});
});
