const {test,expect}=require('@playwright/test');
test.use({baseURL:'http://127.0.0.1:5173'});
test('ripe strawberries remain as a regrowing plant after the harvest animation',async({page})=>{
 await page.addInitScript(()=>{
  if(!localStorage.getItem('couplefit-farm-terrain-v1'))localStorage.setItem('couplefit-farm-terrain-v1',JSON.stringify({schemaVersion:1,revision:1,tiles:['tile-10-15']}));
  if(!localStorage.getItem('couplefit-farm-calendar-v2'))localStorage.setItem('couplefit-farm-calendar-v2',JSON.stringify({schemaVersion:2,revision:1,inventory:{carrotSeed:6,strawberrySeed:2,pumpkinSeed:2,carrot:0,strawberry:0,pumpkin:0},plots:{'tile-10-15':{crop:'strawberry',watered:2,wateredToday:false}},pet:{affection:0,interactions:0,lastAction:null},calendar:{year:1,season:'spring',day:1}}));
 });
 await page.goto('/game/');await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D?.game.scene.getScene('farm').plotSprites?.get('tile-10-15')?.texture.key)).toBe('strawberry');
 const p=await page.evaluate(()=>{const s=window.CoupleFit2D.game.scene.getScene('farm'),c=s.cameras.main;return{x:504-c.scrollX,y:744-c.scrollY}});await page.mouse.click(p.x,p.y);
 await page.locator('#harvest').click();await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.getState().save.inventory.strawberry),{timeout:10000}).toBe(3);
 await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.game.scene.getScene('farm').plotSprites.get('tile-10-15').texture.key)).toBe('strawberry-young');
 await expect(page.locator('#notice')).toContainText('再次结果');
 await page.reload();await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D?.game.scene.getScene('farm').plotSprites?.get('tile-10-15')?.texture.key)).toBe('strawberry-young');
 expect(await page.evaluate(()=>window.CoupleFit2D.getState().save.inventory.strawberrySeed)).toBe(2);
 await page.screenshot({path:test.info().outputPath('strawberry-regrow.png')});
});
