const {test,expect}=require('@playwright/test');
test('a garden visit guides the player to an existing crop without spending inventory',async({page})=>{
 await page.addInitScript(()=>{
  localStorage.setItem('couplefit-farm-terrain-v1',JSON.stringify({schemaVersion:1,revision:1,tiles:['tile-10-15']}));
  localStorage.setItem('couplefit-overworld-2d-v1',JSON.stringify({schemaVersion:1,revision:1,inventory:{carrotSeed:5,strawberrySeed:3,pumpkinSeed:2,carrot:0,strawberry:0,pumpkin:0},plots:{'tile-10-15':{crop:'carrot',watered:0}},pet:{affection:0,interactions:0,lastAction:null}}));
 });
 await page.goto('http://127.0.0.1:5173/game/');await expect.poll(()=>page.evaluate(()=>Boolean(window.CoupleFit2D?.getState().player))).toBe(true);
 const before=await page.evaluate(()=>window.CoupleFit2D.getState().save);
 const initialCat=await page.evaluate(()=>{const cat=window.CoupleFit2D.game.scene.getScene('farm').cat;return {x:cat.x,y:cat.y}});
 await page.locator('#pet-room').click();await expect(page.getByRole('button',{name:'一起去菜园'})).toBeVisible();
 await page.getByRole('button',{name:'一起去菜园'}).click();await expect(page.getByRole('dialog',{name:'和团团待一会儿'})).toHaveCount(0);
 await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.getState().selectedPlot)).toBe('tile-10-15');
 await expect.poll(()=>page.evaluate(()=>{const p=window.CoupleFit2D.getState().player;return Math.min(Math.hypot(p.x-446,p.y-744),Math.hypot(p.x-562,p.y-744))}),{timeout:10000}).toBeLessThan(16);
 await expect.poll(()=>page.evaluate(start=>{const cat=window.CoupleFit2D.game.scene.getScene('farm').cat;return Math.hypot(cat.x-start.x,cat.y-start.y)},initialCat),{timeout:10000}).toBeGreaterThan(30);
 expect(await page.evaluate(()=>window.CoupleFit2D.getState().save)).toEqual(before);
});
test('unavailable garden visits do not offer a misleading action',async({page})=>{
 await page.goto('http://127.0.0.1:5173/game/');await expect.poll(()=>page.evaluate(()=>Boolean(window.CoupleFit2D?.getState().player))).toBe(true);
 await page.locator('#pet-room').click();await expect(page.getByRole('button',{name:'一起去菜园'})).toHaveCount(0);await expect(page.getByText('先在菜地种下一颗种子。')).toBeVisible();
});
