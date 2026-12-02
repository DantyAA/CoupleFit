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
 await expect(page.getByRole('button',{name:'收竿',exact:true})).toBeEnabled({timeout:7000});
 await page.getByRole('button',{name:'收竿',exact:true}).click();
 await expect(page.getByText(/钓到了.*已放入背包/)).toBeVisible();
 const result=await page.evaluate(()=>JSON.parse(localStorage.getItem('couplefit-fishing-v1')));
 expect(Object.values(result.inventory).reduce((a,b)=>a+b,0)).toBe(1);
 await page.locator('#close').click();await page.locator('#bag').click();
 await expect(page.getByRole('heading',{name:'鱼篓'})).toBeVisible();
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
