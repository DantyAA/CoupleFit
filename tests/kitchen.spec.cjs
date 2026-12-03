const {openGameMenuAction}=require('./helpers/game-world-point.cjs');
const {test,expect}=require('@playwright/test');test.use({baseURL:'http://127.0.0.1:5173'});
const old={schemaVersion:2,revision:4,inventory:{carrotSeed:6,strawberrySeed:3,pumpkinSeed:2,carrot:2,strawberry:2,pumpkin:0},plots:{},pet:{affection:0,interactions:0,lastAction:null},calendar:{year:1,season:'spring',day:1}};
test('save produce for seeds in the bag and retain it on reload',async({page})=>{
 await page.addInitScript(v=>localStorage.setItem('couplefit-farm-calendar-v2',JSON.stringify(v)),old);
 await page.goto('/game/');await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D?.getState().player)).not.toBeNull();
 await page.locator('#bag').click();
 const button=page.getByRole('button',{name:'用胡萝卜留种'});
 await button.click();await expect(page.getByRole('status').filter({hasText:'已将 1 个胡萝卜留成 2 个种子'})).toBeVisible();
 await page.getByRole('button',{name:'用胡萝卜留种'}).click();
 await expect(page.getByRole('button',{name:'用胡萝卜留种'})).toBeDisabled();
 expect(await page.evaluate(()=>window.CoupleFit2D.getState().save.inventory)).toMatchObject({carrot:0,carrotSeed:10});
 await page.reload();await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D?.getState().save?.inventory.carrotSeed)).toBe(10);
 expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('couplefit-farm-calendar-v2')))).toEqual(old);
});
test('cook farm produce and persist dishes without changing the legacy save',async({page})=>{
 await page.addInitScript(v=>localStorage.setItem('couplefit-farm-calendar-v2',JSON.stringify(v)),old);
 await page.goto('/game/');await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D?.getState().player)).not.toBeNull();
 await page.getByLabel('打开更多功能').click();await expect(page.locator('#kitchen')).toBeVisible();await openGameMenuAction(page,'kitchen');
 await page.getByRole('button',{name:'制作胡萝卜汤'}).click();await expect(page.getByRole('status').filter({hasText:'胡萝卜汤做好了'})).toBeVisible();
 await expect(page.getByRole('button',{name:'制作胡萝卜汤'})).toBeDisabled();
 await page.getByRole('button',{name:'制作草莓果酱'}).click();
 let state=await page.evaluate(()=>window.CoupleFit2D.getState().save);expect(state.inventory.carrot).toBe(0);expect(state.inventory.strawberry).toBe(0);expect(state.dishes).toEqual({carrot_soup:1,strawberry_jam:1});
 expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('couplefit-farm-calendar-v2')))).toEqual(old);
 await page.reload();await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D?.getState().save?.dishes)).toEqual({carrot_soup:1,strawberry_jam:1});
 await page.locator('#bag').click();await expect(page.getByRole('heading',{name:'料理'})).toBeVisible();await expect(page.getByLabel('胡萝卜汤，1 份')).toBeVisible();
});
test('old tab changes are detected without overwriting either version',async({context})=>{
 const a=await context.newPage();await a.addInitScript(v=>localStorage.setItem('couplefit-farm-calendar-v2',JSON.stringify(v)),old);await a.goto('/game/');await expect.poll(()=>a.evaluate(()=>window.CoupleFit2D?.getState().player)).not.toBeNull();await openGameMenuAction(a,'kitchen');await a.getByRole('button',{name:'制作胡萝卜汤'}).click();await a.locator('#close').click();
 const b=await context.newPage();await b.goto('/game/');await b.evaluate(()=>{const k='couplefit-farm-calendar-v2';const v=JSON.parse(localStorage.getItem(k));v.inventory.carrot=7;v.revision++;localStorage.setItem(k,JSON.stringify(v))});
 await expect(a.locator('#notice')).toContainText('本机存档无法读取');
 expect(await a.evaluate(()=>JSON.parse(localStorage.getItem('couplefit-farm-calendar-v3')).dishes.carrot_soup)).toBe(1);
 expect(await a.evaluate(()=>JSON.parse(localStorage.getItem('couplefit-farm-calendar-v2')).inventory.carrot)).toBe(7);
 await b.close();await a.close();
});

test('cooking leads to an optional pet picnic without consuming food until confirmed',async({page})=>{
 await page.addInitScript(v=>localStorage.setItem('couplefit-farm-calendar-v2',JSON.stringify(v)),old);
 await page.goto('/game/');await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D?.getState().player)).not.toBeNull();await openGameMenuAction(page,'kitchen');
 const picnic=page.getByRole('button',{name:'带料理去陪团团'});await expect(picnic).toBeDisabled();
 await page.getByRole('button',{name:'制作胡萝卜汤'}).click();await expect(picnic).toBeEnabled();await page.screenshot({path:test.info().outputPath('kitchen-picnic.png')});await picnic.click();
 await expect(page.locator('.pet-room')).toBeVisible();expect((await page.evaluate(()=>window.CoupleFit2D.getState().save)).dishes.carrot_soup).toBe(1);
 await page.getByLabel('选择农场礼物').selectOption('carrot_soup');await page.getByRole('button',{name:'送收获礼物'}).click();
 await expect(page.locator('.pet-room-feedback')).toContainText('准备了胡萝卜汤');const state=await page.evaluate(()=>window.CoupleFit2D.getState().save);expect(state.dishes.carrot_soup).toBe(0);expect(state.pet.interactions).toBe(1);
 await page.reload();await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D?.getState().save?.pet.interactions)).toBe(1);expect((await page.evaluate(()=>window.CoupleFit2D.getState().save)).dishes.carrot_soup).toBe(0);
});
