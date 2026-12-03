const {clickGameWorld}=require('./helpers/game-world-point.cjs');
const {test,expect}=require('@playwright/test');test.use({baseURL:'http://127.0.0.1:5173'});
test('crop appearance grows only after watering and next day and survives reload',async({page})=>{
 await page.addInitScript(()=>{localStorage.setItem('couplefit-farm-terrain-v1',JSON.stringify({schemaVersion:1,revision:1,tiles:['tile-10-15']}));if(!localStorage.getItem('couplefit-farm-calendar-v2'))localStorage.setItem('couplefit-farm-calendar-v2',JSON.stringify({schemaVersion:2,revision:1,inventory:{carrotSeed:5,strawberrySeed:3,pumpkinSeed:2,carrot:0,strawberry:0,pumpkin:0},plots:{'tile-10-15':{crop:'carrot',watered:0,wateredToday:false}},pet:{affection:0,interactions:0,lastAction:null},calendar:{year:1,season:'spring',day:1}}))});
 await page.goto('/game/');await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D?.game.scene.getScene('farm').plotSprites?.get('tile-10-15')?.texture.key)).toBe('seedling');
 await clickGameWorld(page,504,744);
 await page.locator('[data-context-action="water"]').click();await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.getState().save.plots['tile-10-15'].wateredToday),{timeout:10000}).toBe(true);
 expect(await page.evaluate(()=>window.CoupleFit2D.game.scene.getScene('farm').plotSprites.get('tile-10-15').texture.key)).toBe('seedling');
 const wateredRaw=await page.evaluate(()=>localStorage.getItem('couplefit-farm-calendar-v2'));await clickGameWorld(page,504,744);await expect(page.locator('[data-context-action="water"]')).toBeHidden();expect(await page.evaluate(()=>localStorage.getItem('couplefit-farm-calendar-v2'))).toBe(wateredRaw);
 await page.locator('#game-date').click();await page.locator('#next-day').click();await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.game.scene.getScene('farm').plotSprites.get('tile-10-15').texture.key)).toBe('carrot-young');
 await page.reload();await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D?.game.scene.getScene('farm').plotSprites?.get('tile-10-15')?.texture.key)).toBe('carrot-young');
});
test('old mature and growing plots load directly into their correct visual stages',async({page})=>{
 await page.addInitScript(()=>localStorage.setItem('couplefit-overworld-2d-v1',JSON.stringify({schemaVersion:1,revision:1,inventory:{carrotSeed:5,strawberrySeed:3,pumpkinSeed:2,carrot:0,strawberry:0,pumpkin:0},plots:{'field-1':{crop:'carrot',watered:2},'field-2':{crop:'strawberry',watered:1},'field-3':{crop:'pumpkin',watered:2}},pet:{affection:0,interactions:0,lastAction:null}})));
 await page.goto('/game/');await expect.poll(()=>page.evaluate(()=>{const m=window.CoupleFit2D?.game.scene.getScene('farm').plotSprites;return m&&['field-1','field-2','field-3'].map(id=>m.get(id)?.texture.key)})).toEqual(['carrot','strawberry-young','pumpkin-young']);
});
