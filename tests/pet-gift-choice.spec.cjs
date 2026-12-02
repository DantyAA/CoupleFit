const {test,expect}=require('@playwright/test');
const gameUrl=process.env.CF_GAME_TEST_URL||'http://127.0.0.1:5173/game/';
test('choose a farm harvest to give the cat',async({page})=>{
 await page.addInitScript(()=>{if(!localStorage.getItem('couplefit-farm-calendar-v2'))localStorage.setItem('couplefit-farm-calendar-v2',JSON.stringify({schemaVersion:2,revision:1,inventory:{carrotSeed:4,strawberrySeed:3,pumpkinSeed:2,carrot:1,strawberry:2,pumpkin:0},plots:{},pet:{affection:0,interactions:0,lastAction:null},calendar:{year:1,season:'spring',day:1}}))});
 await page.goto(gameUrl);await expect.poll(()=>page.evaluate(()=>Boolean(window.CoupleFit2D?.getState().player))).toBe(true);
 await page.locator('#pet-room').click();const select=page.getByLabel('选择农场礼物');await select.selectOption('carrot');await page.getByRole('button',{name:'送收获礼物'}).click();
 await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.getState().save.inventory.carrot)).toBe(0);
 await expect(page.getByRole('status').filter({hasText:'胡萝卜变成了一份陪伴礼物'})).toBeVisible();
 expect(await page.evaluate(()=>window.CoupleFit2D.getState().save.inventory.strawberry)).toBe(2);
 await expect(select).toHaveValue('strawberry');await page.reload();await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D?.getState().save?.inventory.carrot)).toBe(0);
});
test('a changed inventory cannot cause a different gift to be spent',async({page})=>{
 await page.addInitScript(()=>localStorage.setItem('couplefit-farm-calendar-v2',JSON.stringify({schemaVersion:2,revision:1,inventory:{carrotSeed:4,strawberrySeed:3,pumpkinSeed:2,carrot:1,strawberry:2,pumpkin:0},plots:{},pet:{affection:0,interactions:0,lastAction:null},calendar:{year:1,season:'spring',day:1}})));
 await page.goto(gameUrl);await expect.poll(()=>page.evaluate(()=>Boolean(window.CoupleFit2D?.getState().player))).toBe(true);
 await page.locator('#pet-room').click();await page.getByLabel('选择农场礼物').selectOption('carrot');
 await page.evaluate(()=>{const s=window.CoupleFit2D.getState().save;s.revision++;s.inventory.carrot=0;localStorage.setItem('couplefit-farm-calendar-v3',JSON.stringify(s))});
 await page.getByRole('button',{name:'送收获礼物'}).click();await expect(page.getByRole('status').filter({hasText:'照护未保存'})).toBeVisible();
 expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('couplefit-farm-calendar-v3')).inventory.strawberry)).toBe(2);
});
test('basic care remains available when there are no harvest gifts',async({page})=>{
 await page.goto(gameUrl);await expect.poll(()=>page.evaluate(()=>Boolean(window.CoupleFit2D?.getState().player))).toBe(true);
 await page.locator('#pet-room').click();await page.getByRole('button',{name:'送收获礼物'}).click();await expect(page.getByRole('status').filter({hasText:'先去菜地收获'})).toBeVisible();
 await page.getByRole('button',{name:'轻轻摸摸'}).click();await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.getState().save.pet.affection)).toBe(1);
});
test('touching the cat and keyboard activation give the same local care',async({page})=>{
 await page.goto(gameUrl);await expect.poll(()=>page.evaluate(()=>Boolean(window.CoupleFit2D?.getState().player))).toBe(true);
 await page.locator('#pet-room').click();const cat=page.getByRole('button',{name:'抚摸团团'});await expect(cat.getByRole('img',{name:'银渐层团团的近景'})).toBeVisible();
 await cat.click();await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.getState().save.pet.affection)).toBe(1);
 await expect(page.getByRole('status').filter({hasText:'团团收到了你的温柔抚摸'})).toBeVisible();
 await cat.focus();await page.keyboard.press('Enter');await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.getState().save.pet.affection)).toBe(2);
 await page.reload();await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.getState().save.pet.affection)).toBe(2);
});
