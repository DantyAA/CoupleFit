const {clickGameWorld}=require('./helpers/game-world-point.cjs');
const {test,expect}=require('@playwright/test');
test.use({baseURL:'http://127.0.0.1:5173'});
test('inventory displays actual quantities and choosing seeds does not spend them',async({page})=>{
 await page.goto('/game/');await expect.poll(()=>page.evaluate(()=>Boolean(window.CoupleFit2D?.getState().player))).toBe(true);
 const before=await page.evaluate(()=>window.CoupleFit2D.getState().save.inventory);
 await page.locator('#bag').click();const dialog=page.getByRole('dialog',{name:'随身背包'});await expect(dialog).toBeVisible();
 await expect(dialog.getByRole('button',{name:'胡萝卜种子，6 个，已选择'})).toHaveAttribute('aria-pressed','true');
 await expect(dialog.getByText('木材',{exact:true})).toBeVisible();await expect(dialog.getByText('石材',{exact:true})).toBeVisible();
 await dialog.getByRole('button',{name:'草莓种子，3 个'}).click();await expect(dialog).toBeHidden();await expect(page.locator('#crop')).toHaveValue('strawberry');
 expect(await page.evaluate(()=>window.CoupleFit2D.getState().save.inventory)).toEqual(before);
 await page.locator('#bag').click();await expect(page.getByRole('button',{name:'草莓种子，3 个，已选择'})).toHaveAttribute('aria-pressed','true');
 await page.locator('#close').click();
 await clickGameWorld(page,504,744);await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.getState().selectedPlot)).toBe('tile-10-15');
 await page.locator('[data-context-action="till"]').click();await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.getState().terrain.tiles),{timeout:10000}).toContain('tile-10-15');
 await clickGameWorld(page,504,744);await page.locator('[data-context-action="plant-strawberry"]').click();await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.getState().save.plots['tile-10-15']?.crop),{timeout:10000}).toBe('strawberry');
 expect(await page.evaluate(()=>window.CoupleFit2D.getState().save.inventory.strawberrySeed)).toBe(2);
});
test('corrupt external inventory cannot be presented as current',async({context})=>{
 const first=await context.newPage(),second=await context.newPage();await first.goto('/game/');await second.goto('/game/');
 await expect.poll(()=>first.evaluate(()=>Boolean(window.CoupleFit2D?.getState().player))).toBe(true);
 await second.evaluate(()=>localStorage.setItem('couplefit-farm-calendar-v2','{broken'));
 await expect(first.locator('#notice')).toContainText('存档无法读取');await first.locator('#bag').click();
 await expect(first.locator('#dialog')).not.toBeVisible();expect(await second.evaluate(()=>localStorage.getItem('couplefit-farm-calendar-v2'))).toBe('{broken');
});
test('an exhausted farm can receive a basic seed supply',async({page})=>{
 await page.addInitScript(()=>localStorage.setItem('couplefit-farm-calendar-v2',JSON.stringify({schemaVersion:2,revision:1,inventory:{carrotSeed:0,strawberrySeed:0,pumpkinSeed:0,carrot:0,strawberry:0,pumpkin:0},plots:{},pet:{affection:0,interactions:0,lastAction:null},calendar:{year:1,season:'spring',day:1}})));
 await page.goto('/game/');await expect.poll(()=>page.evaluate(()=>Boolean(window.CoupleFit2D?.getState().player))).toBe(true);
 await page.locator('#bag').click();await page.getByRole('button',{name:'领取 3 个胡萝卜种子'}).click();
 await expect(page.getByRole('button',{name:'领取 3 个胡萝卜种子'})).toHaveCount(0);
 await expect(page.getByRole('button',{name:'胡萝卜种子，3 个，已选择'})).toBeVisible();
 await page.reload();await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D?.getState().save?.inventory.carrotSeed)).toBe(3);
});
test('harvest can be exchanged for a different seed and survives reload',async({page})=>{
 await page.addInitScript(()=>{if(!localStorage.getItem('couplefit-farm-calendar-v2'))localStorage.setItem('couplefit-farm-calendar-v2',JSON.stringify({schemaVersion:2,revision:1,inventory:{carrotSeed:0,strawberrySeed:0,pumpkinSeed:0,carrot:2,strawberry:0,pumpkin:0},plots:{},pet:{affection:0,interactions:0,lastAction:null},calendar:{year:1,season:'spring',day:1}}))});
 await page.goto('/game/');await expect.poll(()=>page.evaluate(()=>Boolean(window.CoupleFit2D?.getState().player))).toBe(true);
 await page.locator('#bag').click();const swap=page.getByRole('button',{name:'用 2 个胡萝卜换 1 个草莓种子'});await expect(swap).toBeEnabled();await swap.click();
 await expect(page.getByRole('button',{name:'草莓种子，1 个'})).toBeVisible();await expect(page.getByRole('button',{name:'用 2 个胡萝卜换 1 个草莓种子'})).toBeDisabled();
 await page.reload();await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D?.getState().save?.inventory.strawberrySeed)).toBe(1);
 expect(await page.evaluate(()=>window.CoupleFit2D.getState().save.inventory.carrot)).toBe(0);
});
