const {test,expect}=require('@playwright/test');
const {clickGameWorld,readyGame}=require('./helpers/game-world-point.cjs');
test.use({baseURL:'http://127.0.0.1:5173'});
test('water empty tilled soil, plant into wet ground, and grow on the next day',async({page})=>{
 await page.addInitScript(()=>{localStorage.setItem('couplefit-farm-terrain-v1',JSON.stringify({schemaVersion:1,revision:1,tiles:['tile-10-15']}));localStorage.setItem('synthetic-health-sentinel','preserved');});
 await page.goto('/game/');await readyGame(page);await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
 await clickGameWorld(page,504,744);await page.locator('[data-context-action="water"]').click();
 await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.getState().save.soil?.watered.includes('tile-10-15')),{timeout:12000}).toBe(true);
 await clickGameWorld(page,504,744);await page.locator('[data-context-action="plant-carrot"]').click();
 await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.getState().save.plots['tile-10-15']?.wateredToday),{timeout:12000}).toBe(true);
 await page.reload();await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D?.getState().save.plots['tile-10-15']?.wateredToday)).toBe(true);
 await page.locator('#game-date').click();await page.locator('#next-day').click();
 await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.getState().save.plots['tile-10-15'].watered)).toBe(1);
 expect(await page.evaluate(()=>localStorage.getItem('synthetic-health-sentinel'))).toBe('preserved');
 expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('couplefit-farm-terrain-v1')).revision)).toBe(1);
 await page.screenshot({path:test.info().outputPath('empty-soil-planted-wet.png')});
});
test('a ripe regrowing crop offers watering and carries that water into the next crop cycle',async({page})=>{
 await page.addInitScript(()=>localStorage.setItem('couplefit-farm-calendar-v2',JSON.stringify({schemaVersion:2,revision:1,inventory:{carrotSeed:6,strawberrySeed:2,pumpkinSeed:2,carrot:0,strawberry:0,pumpkin:0},plots:{'tile-10-15':{crop:'strawberry',watered:2,wateredToday:false}},pet:{affection:0,interactions:0,lastAction:null},calendar:{year:1,season:'spring',day:1}})));
 await page.goto('/game/');await readyGame(page);await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
 await clickGameWorld(page,504,744);await page.locator('[data-context-action="water"]').click();
 await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.getState().save.plots['tile-10-15'].wateredToday),{timeout:12000}).toBe(true);
 await clickGameWorld(page,504,744);await page.locator('[data-context-action="harvest"]').click();
 await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.getState().save.plots['tile-10-15'].lifecycle.dayOfPhase),{timeout:12000}).toBe(1);
 await page.locator('#game-date').click();await page.locator('#next-day').click();
 await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.getState().save.plots['tile-10-15'].lifecycle.dayOfPhase)).toBe(0);
 expect(await page.evaluate(()=>window.CoupleFit2D.getState().save.plots['tile-10-15'].watered)).toBe(2);
});
