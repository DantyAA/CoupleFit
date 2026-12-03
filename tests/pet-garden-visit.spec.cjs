const {openGameMenuAction}=require('./helpers/game-world-point.cjs');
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
test('walk with the cat to the pond without spending or changing farm progress',async({page})=>{
 await page.goto('http://127.0.0.1:5173/game/');await expect.poll(()=>page.evaluate(()=>Boolean(window.CoupleFit2D?.getState().player))).toBe(true);
 const before=await page.evaluate(()=>window.CoupleFit2D.getState().save);
 const catBefore=await page.evaluate(()=>{const c=window.CoupleFit2D.game.scene.getScene('farm').cat;return{x:c.x,y:c.y}});
 await page.locator('#pet-room').click();await page.getByRole('button',{name:'一起去池塘'}).click();await expect(page.getByRole('dialog',{name:'和团团待一会儿'})).toHaveCount(0);
 await expect.poll(()=>page.evaluate(()=>{const p=window.CoupleFit2D.getState().player;return Math.hypot(p.x-1480,p.y-630)}),{timeout:25000}).toBeLessThan(25);
 await expect(page.locator('#fish')).toBeVisible();
 await expect.poll(()=>page.evaluate(start=>{const c=window.CoupleFit2D.game.scene.getScene('farm').cat;return Math.hypot(c.x-start.x,c.y-start.y)},catBefore),{timeout:10000}).toBeGreaterThan(100);
 await expect.poll(()=>page.evaluate(()=>{const s=window.CoupleFit2D.game.scene.getScene('farm');return Math.hypot(s.cat.x-s.player.x,s.cat.y-s.player.y)}),{timeout:15000}).toBeLessThan(140);
 expect(await page.evaluate(()=>window.CoupleFit2D.getState().save)).toEqual(before);
});

test('cat can guide the player to a thirsty crop without watering or spending',async({page})=>{
 await page.addInitScript(()=>{
  localStorage.setItem('couplefit-farm-terrain-v1',JSON.stringify({schemaVersion:1,revision:1,tiles:['tile-10-15']}));
  localStorage.setItem('couplefit-overworld-2d-v1',JSON.stringify({schemaVersion:1,revision:1,inventory:{carrotSeed:5,strawberrySeed:3,pumpkinSeed:2,carrot:0,strawberry:0,pumpkin:0},plots:{'tile-10-15':{crop:'carrot',watered:0}},pet:{affection:0,interactions:0,lastAction:null}}));
 });
 await page.goto('http://127.0.0.1:5173/game/');await expect.poll(()=>page.evaluate(()=>Boolean(window.CoupleFit2D?.getState().player))).toBe(true);
 const before=await page.evaluate(()=>window.CoupleFit2D.getState().save);
 await page.locator('#pet-room').click();await expect(page.getByRole('region',{name:'和团团一起出门'}).getByText('有 1 株作物今天还没浇水，可以一起去看看。')).toBeVisible();
 await page.getByRole('button',{name:'去看待浇水作物'}).click();
 await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.getState().selectedPlot)).toBe('tile-10-15');
 expect(await page.evaluate(()=>window.CoupleFit2D.getState().save)).toEqual(before);
});

test('walk to the kitchen with the cat, cook, and choose a picnic explicitly',async({page})=>{
 const legacy={schemaVersion:2,revision:4,inventory:{carrotSeed:6,strawberrySeed:3,pumpkinSeed:2,carrot:2,strawberry:0,pumpkin:0},plots:{},pet:{affection:0,interactions:0,lastAction:null},calendar:{year:1,season:'spring',day:1}};
 await page.addInitScript(value=>localStorage.setItem('couplefit-farm-calendar-v2',JSON.stringify(value)),legacy);
 await page.goto('http://127.0.0.1:5173/game/');await expect.poll(()=>page.evaluate(()=>Boolean(window.CoupleFit2D?.getState().player))).toBe(true);
 await page.evaluate(()=>{const scene=window.CoupleFit2D.game.scene.getScene('farm');scene.player.setPosition(880,900);scene.player.body.reset(880,900)});
 const before=await page.evaluate(()=>window.CoupleFit2D.getState().save);
 await page.locator('#pet-room').click();await page.getByRole('button',{name:'一起去厨房'}).click();
 await expect(page.getByRole('dialog',{name:'和团团待一会儿'})).toHaveCount(0);
 await page.getByLabel('打开更多功能').click();
 await expect(page.locator('#kitchen')).toBeVisible({timeout:20000});
 await expect.poll(()=>page.evaluate(()=>{const s=window.CoupleFit2D.game.scene.getScene('farm');return Math.hypot(s.cat.x-s.player.x,s.cat.y-s.player.y)}),{timeout:15000}).toBeLessThan(150);
 expect(await page.evaluate(()=>window.CoupleFit2D.getState().save)).toEqual(before);
 await openGameMenuAction(page,'kitchen');await page.getByRole('button',{name:'制作胡萝卜汤'}).click();
 await expect(page.getByRole('status').filter({hasText:'胡萝卜汤做好了'})).toBeVisible();
 await page.getByRole('button',{name:'带料理去陪团团'}).click();
 await expect(page.getByRole('dialog',{name:'和团团待一会儿'})).toBeVisible();
 expect((await page.evaluate(()=>window.CoupleFit2D.getState().save)).dishes.carrot_soup).toBe(1);
 await page.getByLabel('选择农场礼物').selectOption('carrot_soup');await page.getByRole('button',{name:'送收获礼物'}).click();
 await expect(page.getByText('准备了胡萝卜汤，记录了一次陪伴。')).toBeVisible();
 const after=await page.evaluate(()=>window.CoupleFit2D.getState().save);expect(after.dishes.carrot_soup).toBe(0);expect(after.pet.interactions).toBe(1);
 expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('couplefit-farm-calendar-v2')))).toEqual(legacy);
});
