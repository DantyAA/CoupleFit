const {test,expect}=require('@playwright/test');
test.use({baseURL:'http://127.0.0.1:5173'});
test('fish at the pond, collect once, and retain the catch after reload',async({page})=>{
 await page.goto('/game/');
 await expect.poll(()=>page.evaluate(()=>Boolean(window.CoupleFit2D?.game.scene.getScene('farm')?.player))).toBe(true);
 await expect(page.locator('#fish')).toBeHidden();
 await page.evaluate(()=>{const s=window.CoupleFit2D.game.scene.getScene('farm');s.player.setPosition(1480,630);s.player.body.reset(1480,630)});
 await expect(page.locator('#fish')).toBeVisible();
 await page.locator('#fish').click();
 await page.getByRole('button',{name:'抛竿',exact:true}).click();
 await expect(page.locator('.fishing-view__angler')).toBeVisible();
 await expect(page.getByRole('button',{name:'收竿',exact:true})).toBeEnabled({timeout:7000});
 await page.getByRole('button',{name:'收竿',exact:true}).click();
 await expect(page.getByText(/钓到了.*已放入背包/)).toBeVisible();
 await expect(page.locator('.fishing-view__catch')).toBeVisible();
 await expect(page.getByRole('button',{name:'再抛一竿'})).toBeEnabled();
 const result=await page.evaluate(()=>JSON.parse(localStorage.getItem('couplefit-fishing-v1')));
 expect(Object.values(result.inventory).reduce((a,b)=>a+b,0)).toBe(1);
 await page.getByRole('button',{name:'再抛一竿'}).click();
 await expect(page.getByRole('button',{name:'等待鱼儿'})).toBeDisabled();
 await page.locator('#close').click();await page.locator('#bag').click();
 await expect(page.getByRole('heading',{name:'鱼篓'})).toBeVisible();
 await expect(page.locator('.inventory-section').filter({has:page.getByRole('heading',{name:'鱼篓'})}).locator('img')).toHaveCount(3);
 await page.reload();
 expect(await page.evaluate(()=>Object.values(JSON.parse(localStorage.getItem('couplefit-fishing-v1')).inventory).reduce((a,b)=>a+b,0))).toBe(1);
});
test('damaged fishing data does not stop the farm or overwrite the save',async({page})=>{
 await page.addInitScript(()=>localStorage.setItem('couplefit-fishing-v1','broken'));
 await page.goto('/game/');await expect.poll(()=>page.evaluate(()=>Boolean(window.CoupleFit2D?.game.scene.getScene('farm')?.player))).toBe(true);
 await page.evaluate(()=>{const s=window.CoupleFit2D.game.scene.getScene('farm');s.player.setPosition(1480,630);s.player.body.reset(1480,630)});
 await page.locator('#fish').click();await expect(page.locator('#notice')).toContainText('钓鱼存档');
 expect(await page.evaluate(()=>localStorage.getItem('couplefit-fishing-v1'))).toBe('broken');
});
test('a cast can be cancelled after reopening without adding a fish',async({page})=>{
 await page.goto('/game/');
 await expect.poll(()=>page.evaluate(()=>Boolean(window.CoupleFit2D?.getState().player))).toBe(true);
 await page.evaluate(()=>{const s=window.CoupleFit2D.game.scene.getScene('farm');s.player.setPosition(1480,630);s.player.body.reset(1480,630)});
 await page.locator('#fish').click();
 await expect(page.getByRole('button',{name:'收起鱼竿'})).toBeHidden();
 await page.getByRole('button',{name:'抛竿',exact:true}).click();
 await page.locator('#close').click();
 await page.locator('#fish').click();
 await page.getByRole('button',{name:'收起鱼竿'}).click();
 await expect(page.getByText('鱼竿收好了，随时可以再来。')).toBeVisible();
 await expect(page.getByRole('button',{name:'抛竿',exact:true})).toBeEnabled();
 const state=await page.evaluate(()=>JSON.parse(localStorage.getItem('couplefit-fishing-v1')));
 expect(state.pending).toBeNull();
 expect(Object.values(state.inventory).reduce((a,b)=>a+b,0)).toBe(0);
});
test('pond collision prevents walking through the water from the south bank',async({page})=>{
 await page.goto('/game/');await expect.poll(()=>page.evaluate(()=>Boolean(window.CoupleFit2D?.getState().player))).toBe(true);
 await page.evaluate(()=>{const s=window.CoupleFit2D.game.scene.getScene('farm');s.player.setPosition(1480,630);s.player.body.reset(1480,630)});
 await page.keyboard.down('ArrowUp');await page.waitForTimeout(1500);await page.keyboard.up('ArrowUp');
 const pos=await page.evaluate(()=>window.CoupleFit2D.getState().player);
 expect(pos.y).toBeGreaterThan(550);expect(pos.y).toBeLessThan(615);
 await expect(page.locator('#fish')).toBeVisible();
});

test('fishing respects reduced motion',async({page})=>{
 await page.emulateMedia({reducedMotion:'reduce'});await page.goto('/game/');
 await expect.poll(()=>page.evaluate(()=>Boolean(window.CoupleFit2D?.getState().player))).toBe(true);
 await page.evaluate(()=>{const s=window.CoupleFit2D.game.scene.getScene('farm');s.player.setPosition(1480,630);s.player.body.reset(1480,630)});
 await page.locator('#fish').click();await page.getByRole('button',{name:'抛竿',exact:true}).click();
 await expect(page.locator('.fishing-view__angler')).toHaveCSS('animation-name','none');
});
test('release a chosen fish once and preserve its legacy save and new record after reload',async({page})=>{
 const legacy=JSON.stringify({schemaVersion:1,revision:4,inventory:{silverMinnow:2,goldenCarp:1,moonGoby:0},pending:null});
 await page.addInitScript(value=>{if(!localStorage.getItem('couplefit-fishing-v1'))localStorage.setItem('couplefit-fishing-v1',value)},legacy);
 await page.goto('/game/');await expect.poll(()=>page.evaluate(()=>Boolean(window.CoupleFit2D?.getState().player))).toBe(true);
 await page.evaluate(()=>{const s=window.CoupleFit2D.game.scene.getScene('farm');s.player.setPosition(1480,630);s.player.body.reset(1480,630)});
 await page.locator('#fish').click();await page.getByText('看看鱼篓与放生记录').click();await page.getByRole('button',{name:'放生一条银光小鱼'}).click();
 await expect(page.getByText('一条银光小鱼游回池塘了。')).toBeVisible();await expect(page.getByText('银光小鱼 · 鱼篓 1 · 已放生 1')).toBeVisible();
 expect(await page.evaluate(()=>localStorage.getItem('couplefit-fishing-v1'))).toBe(legacy);
 await page.locator('#close').click();await page.locator('#bag').click();await expect(page.getByLabel('银光小鱼，1 条')).toBeVisible();
 await page.reload();await expect.poll(()=>page.evaluate(()=>JSON.parse(localStorage.getItem('couplefit-fishing-v2')).released.silverMinnow)).toBe(1);
});
