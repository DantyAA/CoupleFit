const {test,expect}=require('@playwright/test');const {readyGame}=require('./helpers/game-world-point.cjs');
async function settings(page){for(const selector of ['.more-tools','.settings-tools']){const menu=page.locator(selector);if(!await menu.evaluate(e=>e.open))await menu.locator(':scope > summary').click();}}
async function zoom(page){return page.evaluate(()=>window.CoupleFit2D.game.scene.getScene('farm').cameras.main.zoom);}
test('source camera slider changes real viewport, preserves free view and restores preference',async({page})=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto(process.env.CF_GAME_TEST_URL||'http://127.0.0.1:5173/game/');await readyGame(page);
 await page.evaluate(()=>localStorage.setItem('synthetic-health-sentinel','unchanged'));const farm=await page.evaluate(()=>localStorage.getItem('couplefit-farm-calendar-v3'));
 await settings(page);const slider=page.getByRole('slider',{name:'调整室外视野'});await expect(slider).toBeEnabled();
 await slider.focus();await slider.press('End');await expect.poll(()=>zoom(page)).toBe(1.5);await expect(page.locator('#camera-zoom-value')).toHaveText('150%');
 await page.reload();await readyGame(page);await expect.poll(()=>zoom(page)).toBe(1.5);await settings(page);await slider.focus();await slider.press('Home');await expect.poll(()=>zoom(page)).toBe(.45);
 for(let i=0;i<12;i++)await slider.press('ArrowRight');expect(await zoom(page)).toBeGreaterThan(.5);
 await page.locator('.more-tools > summary').click();await page.mouse.move(300,400);await page.mouse.down();await page.mouse.move(350,420,{steps:6});await page.mouse.up();
 await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.game.scene.getScene('farm').cameraFree)).toBe(true);
 await settings(page);await slider.focus();await slider.press('End');await expect.poll(()=>zoom(page)).toBe(1.5);
 expect(await page.evaluate(()=>window.CoupleFit2D.game.scene.getScene('farm').cameraFree)).toBe(true);
 await page.locator('#toggle-zoom').click();await expect.poll(()=>zoom(page)).toBe(.8);
 expect(await page.evaluate(()=>localStorage.getItem('couplefit-farm-calendar-v3'))).toBe(farm);expect(await page.evaluate(()=>localStorage.getItem('synthetic-health-sentinel'))).toBe('unchanged');expect(errors).toEqual([]);
});
