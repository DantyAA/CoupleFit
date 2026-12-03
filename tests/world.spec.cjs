const {test,expect}=require('@playwright/test');
const {readyGame,clickGameWorld}=require('./helpers/game-world-point.cjs');
test.use({baseURL:process.env.CF_GAME_TEST_ORIGIN||'http://127.0.0.1:5173'});
const state=page=>page.evaluate(()=>window.CoupleFit2D.getState());
const action=(page,id)=>page.locator(`#context-actions [data-context-action="${id}"]`);
async function settled(page){await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));}
async function select(page,x,y,id){await settled(page);await clickGameWorld(page,x,y);await expect.poll(async()=>(await state(page)).selectedPlot).toBe(id);}
async function idle(page){await expect.poll(()=>page.evaluate(()=>Boolean(window.CoupleFit2D.game.scene.getScene('farm').actionSprite))).toBe(false);}
async function rawFarm(page){return page.evaluate(()=>Object.fromEntries(['couplefit-farm-calendar-v3','couplefit-farm-terrain-v1','couplefit-building-v1'].map(key=>[key,localStorage.getItem(key)])));}
async function nextDay(page){await page.locator('#game-date').click();await page.locator('#next-day').click();await expect(page.locator('#dialog')).not.toBeVisible();}
async function chooseAction(page,id){await expect(action(page,id)).toBeVisible();await expect(action(page,id)).toBeEnabled();await action(page,id).click();}

test('choose grass, till, plant, water and harvest persist in the 2D world',async({page})=>{
 test.setTimeout(60000); // Two real day transitions, farm animations and a chosen pet gift.
 await page.goto('/game/');await readyGame(page);const original=await rawFarm(page);
 await select(page,504,744,'tile-10-15');await expect.poll(async()=>{const p=(await state(page)).player;return Math.hypot(p.x-504,p.y-744)},{timeout:10000}).toBeLessThan(90);
 // Untilled grass offers a hoe, never a seed action that could bypass soil.
 await expect(action(page,'till')).toBeVisible();await expect(action(page,'plant-carrot')).not.toBeVisible();expect(await rawFarm(page)).toEqual(original);
 await chooseAction(page,'till');await expect.poll(async()=>(await state(page)).terrain.tiles).toContain('tile-10-15');await idle(page);
 await select(page,504,744,'tile-10-15');await chooseAction(page,'plant-carrot');await expect.poll(async()=>(await state(page)).save.plots['tile-10-15']?.crop).toBe('carrot');await idle(page);
 await select(page,504,744,'tile-10-15');await chooseAction(page,'water');await expect.poll(async()=>(await state(page)).save.plots['tile-10-15']?.wateredToday).toBe(true);await idle(page);
 const watered=await rawFarm(page);await select(page,504,744,'tile-10-15');await expect(action(page,'water')).not.toBeVisible();await expect(action(page,'harvest')).not.toBeVisible();expect(await rawFarm(page)).toEqual(watered);
 await nextDay(page);await expect.poll(async()=>(await state(page)).save.plots['tile-10-15']?.watered).toBe(1);
 await select(page,504,744,'tile-10-15');await chooseAction(page,'water');await expect.poll(async()=>(await state(page)).save.plots['tile-10-15']?.wateredToday).toBe(true);await idle(page);
 await nextDay(page);await expect.poll(async()=>(await state(page)).save.plots['tile-10-15']?.watered).toBe(2);
 await select(page,504,744,'tile-10-15');await chooseAction(page,'harvest');await expect.poll(async()=>(await state(page)).save.inventory.carrot).toBe(3);await idle(page);
 await page.locator('#pet-room').click();await page.getByLabel('选择农场礼物').selectOption('carrot');await page.getByRole('button',{name:'送收获礼物'}).click();await expect(page.getByText('胡萝卜变成了一份陪伴礼物。')).toBeVisible();
 await page.reload();await readyGame(page);await expect.poll(async()=>(await state(page)).save.inventory.carrot).toBe(2);expect((await state(page)).terrain.tiles).toContain('tile-10-15');expect((await state(page)).save.calendar.day).toBe(3);
});

test('road cannot be tilled',async({page})=>{
 await page.goto('/game/');await readyGame(page);const original=await rawFarm(page);await select(page,648,744,null);await expect(action(page,'till')).not.toBeVisible();await expect(page.locator('#context-actions')).toBeHidden();expect((await state(page)).terrain.tiles).toEqual([]);expect(await rawFarm(page)).toEqual(original);
});

test('previously planted fixed plots remain available to finish harvesting',async({page})=>{
 const legacy={schemaVersion:1,revision:1,inventory:{carrotSeed:5,strawberrySeed:3,pumpkinSeed:2,carrot:0,strawberry:0,pumpkin:0},plots:{'field-4':{crop:'carrot',watered:1}},pet:{affection:0,interactions:0,lastAction:null}},legacyRaw=JSON.stringify(legacy);
 await page.addInitScript(raw=>localStorage.setItem('couplefit-overworld-2d-v1',raw),legacyRaw);
 await page.goto('/game/');await readyGame(page);await select(page,602,720,'field-4');await expect.poll(async()=>{const p=(await state(page)).player;return Math.hypot(p.x-602,p.y-720)},{timeout:10000}).toBeLessThan(90);
 await chooseAction(page,'water');await expect.poll(async()=>(await state(page)).save.plots['field-4'].wateredToday).toBe(true);await idle(page);await nextDay(page);await expect.poll(async()=>(await state(page)).save.plots['field-4'].watered).toBe(2);
 await select(page,602,720,'field-4');await chooseAction(page,'harvest');await expect.poll(async()=>(await state(page)).save.inventory.carrot).toBe(3);expect(await page.evaluate(()=>localStorage.getItem('couplefit-overworld-2d-v1'))).toBe(legacyRaw);
});
