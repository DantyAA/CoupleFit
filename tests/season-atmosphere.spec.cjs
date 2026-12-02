const {test,expect}=require('@playwright/test');
test.use({baseURL:'http://127.0.0.1:5173'});
const beforeAutumn={schemaVersion:2,revision:1,inventory:{carrotSeed:6,strawberrySeed:3,pumpkinSeed:2,carrot:0,strawberry:0,pumpkin:0},plots:{},pet:{affection:0,interactions:0,lastAction:null},calendar:{year:1,season:'summer',day:28}};

test('the visible atmosphere follows the saved calendar across a season change',async({page})=>{
 await page.addInitScript(state=>localStorage.setItem('couplefit-farm-calendar-v2',JSON.stringify(state)),beforeAutumn);
 await page.goto('/game/');
 await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D?.game.scene.getScene('farm')?.seasonParticles?.[0]?.kind)).toBe('leaf');
 const summer=await page.evaluate(()=>window.CoupleFit2D.game.scene.getScene('farm').seasonParticles[0].color);
 const treesBefore=await page.evaluate(()=>window.CoupleFit2D.game.scene.getScene('farm').treeSprites.map(({sprite})=>({x:sprite.x,y:sprite.y,width:sprite.displayWidth,key:sprite.texture.key})));
 expect(treesBefore.every(tree=>tree.key==='tree-summer')).toBe(true);
 expect(await page.evaluate(()=>window.CoupleFit2D.game.scene.getScene('farm').ground.displayTexture.key)).toBe('grass-summer');
 await page.locator('#game-date').click();await page.locator('#next-day').click();
 await expect(page.locator('#game-date')).toHaveText('秋 · 1日');
 const treesAfter=await page.evaluate(()=>window.CoupleFit2D.game.scene.getScene('farm').treeSprites.map(({sprite})=>({x:sprite.x,y:sprite.y,width:sprite.displayWidth,key:sprite.texture.key})));
 expect(treesAfter).toEqual(treesBefore.map(tree=>({...tree,key:'tree-autumn'})));
 expect(await page.evaluate(()=>{const ground=window.CoupleFit2D.game.scene.getScene('farm').ground;return {key:ground.displayTexture.key,width:ground.width,height:ground.height}})).toEqual({key:'grass-autumn',width:2400,height:1800});
 await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.game.scene.getScene('farm').seasonParticles[0].color)).not.toBe(summer);
 await page.reload();
 await expect(page.locator('#game-date')).toHaveText('秋 · 1日');
 await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D?.game.scene.getScene('farm')?.treeSprites?.[0]?.sprite.texture.key)).toBe('tree-autumn');
 await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D?.game.scene.getScene('farm')?.ground?.displayTexture.key)).toBe('grass-autumn');
 await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D?.game.scene.getScene('farm')?.seasonParticles?.[0]?.color)).not.toBe(summer);
});

test('reduced motion removes ambient particles without disabling the calendar',async({page})=>{
 await page.emulateMedia({reducedMotion:'reduce'});await page.goto('/game/');
 await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D?.game.scene.getScene('farm')?.seasonParticles)).toEqual([]);
 await page.locator('#game-date').click();await page.locator('#next-day').click();
 await expect(page.locator('#game-date')).toHaveText('春 · 2日');
});

test('winter snow and trees appear on season change and after reload',async({page})=>{
 const state=structuredClone(beforeAutumn);state.calendar={year:1,season:'autumn',day:28};
 await page.addInitScript(s=>localStorage.setItem('couplefit-farm-calendar-v2',JSON.stringify(s)),state);
 await page.goto('/game/');
 await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D?.game.scene.getScene('farm')?.ground?.displayTexture.key)).toBe('grass-autumn');
 await page.locator('#game-date').click();await page.locator('#next-day').click();
 await expect(page.locator('#game-date')).toHaveText('冬 · 1日');
 await expect.poll(()=>page.evaluate(()=>{const s=window.CoupleFit2D.game.scene.getScene('farm');return [s.ground.displayTexture.key,s.treeSprites[0].sprite.texture.key,s.cottageSprite.texture.key,s.pondSprite.texture.key,s.seasonParticles?.[0]?.kind]})).toEqual(['grass-winter','tree-winter','cottage-winter','pond-winter','snow']);
 await page.reload();
 await expect.poll(()=>page.evaluate(()=>{const s=window.CoupleFit2D?.game.scene.getScene('farm');return [s?.ground?.displayTexture.key,s?.treeSprites?.[0]?.sprite.texture.key,s?.cottageSprite?.texture.key,s?.pondSprite?.texture.key]})).toEqual(['grass-winter','tree-winter','cottage-winter','pond-winter']);
 await page.evaluate(()=>{const s=window.CoupleFit2D.game.scene.getScene('farm');s.player.setPosition(1480,630);s.player.body.reset(1480,630)});
 await expect(page.locator('#fish')).toBeVisible();await page.locator('#fish').click();await expect(page.getByRole('button',{name:'抛竿',exact:true})).toBeEnabled();
});

test('spring changes to summer artwork and keeps it after reload',async({page})=>{
 const state=structuredClone(beforeAutumn);state.calendar={year:1,season:'spring',day:28};
 await page.addInitScript(s=>localStorage.setItem('couplefit-farm-calendar-v2',JSON.stringify(s)),state);
 await page.goto('/game/');
 await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D?.game.scene.getScene('farm')?.ground?.displayTexture.key)).toBe('grass');
 await page.locator('#game-date').click();await page.locator('#next-day').click();
 await expect(page.locator('#game-date')).toHaveText('夏 · 1日');
 await expect.poll(()=>page.evaluate(()=>{const s=window.CoupleFit2D.game.scene.getScene('farm');return [s.ground.displayTexture.key,s.treeSprites[0].sprite.texture.key]})).toEqual(['grass-summer','tree-summer']);
 await page.reload();
 await expect.poll(()=>page.evaluate(()=>{const s=window.CoupleFit2D?.game.scene.getScene('farm');return [s?.ground?.displayTexture.key,s?.treeSprites?.[0]?.sprite.texture.key]})).toEqual(['grass-summer','tree-summer']);
});

test('rainy days water crops, show rain and persist without advancing real time',async({page})=>{
 const state=structuredClone(beforeAutumn);state.calendar={year:1,season:'spring',day:5};state.plots={'tile-10-15':{crop:'carrot',watered:0,wateredToday:false}};
 await page.addInitScript(s=>localStorage.setItem('couplefit-farm-calendar-v2',JSON.stringify(s)),state);await page.goto('/game/');
 await page.locator('#game-date').click();await page.locator('#next-day').click();await expect(page.locator('#game-date')).toHaveText('春 · 6日');await expect(page.locator('#game-weather')).toContainText('小雨');
 expect(await page.evaluate(()=>window.CoupleFit2D.getState().save.plots['tile-10-15'].wateredToday)).toBe(true);
 await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.game.scene.getScene('farm').seasonParticles?.[0]?.kind)).toBe('rain');await page.screenshot({path:test.info().outputPath('rain.png')});
 await page.reload();await expect(page.locator('#game-weather')).toContainText('小雨');expect(await page.evaluate(()=>window.CoupleFit2D.getState().save.plots['tile-10-15'].wateredToday)).toBe(true);
 await page.locator('#game-date').click();await expect(page.getByRole('dialog')).toContainText('今日小雨');await page.locator('#next-day').click();expect(await page.evaluate(()=>window.CoupleFit2D.getState().save.plots['tile-10-15'].watered)).toBe(1);
});

test('calendar forecasts tomorrow without changing the farm',async({page})=>{
 const state=structuredClone(beforeAutumn);state.calendar={year:1,season:'spring',day:5};await page.addInitScript(s=>localStorage.setItem('couplefit-farm-calendar-v2',JSON.stringify(s)),state);
 await page.goto('/game/');await expect.poll(()=>page.evaluate(()=>Boolean(window.CoupleFit2D?.getState().player))).toBe(true);const before=await page.evaluate(()=>window.CoupleFit2D.getState().save);
 await page.locator('#game-date').click();await expect(page.locator('#weather-forecast')).toHaveText('明日预报：小雨，未成熟作物会自动浇水。');expect(await page.evaluate(()=>window.CoupleFit2D.getState().save)).toEqual(before);
 await page.locator('#next-day').click();await page.locator('#game-date').click();await expect(page.locator('#weather-forecast')).toHaveText('明日预报：晴朗，作物需要自行浇水。');
});
