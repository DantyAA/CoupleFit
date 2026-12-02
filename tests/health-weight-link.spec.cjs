const {test,expect}=require('@playwright/test');
test.use({baseURL:'http://127.0.0.1:5173'});

test('explicit local mapping updates avatar from the latest valid jin record without modifying health data',async({page,context})=>{
 await page.goto('/game/');await expect.poll(()=>page.evaluate(()=>Boolean(window.CoupleFit2D?.getState().player))).toBe(true);
 await page.locator('#body-profile').click();const dialog=page.locator('.body-profile-dialog'),self=dialog.locator('form[data-role=self]'),partner=dialog.locator('form[data-role=partner]');
 await self.locator('[name=heightCm]').fill('170');await self.locator('[name=weightKg]').fill('55');await self.getByRole('button',{name:'保存我的资料'}).click();
 await self.locator('[name=weightSource]').selectOption('male');await self.getByRole('button',{name:'保存体重来源'}).click();
 await expect(self.getByText('没有有效的本机体重记录，当前使用默认体型。')).toBeVisible();
 await partner.locator('[name=weightSource]').selectOption('male');await partner.getByRole('button',{name:'保存体重来源'}).click();await expect(partner.getByText(/已关联另一位人物/)).toBeVisible();
 await dialog.locator('[data-close]').click();
 const health=await context.newPage();await health.goto('/index.html');
 await health.locator('[data-tab=check]').first().click();
 await health.locator('#date').fill('2020-01-01');await health.locator('#weight').fill('200');
 await health.locator('#form').evaluate(form=>form.requestSubmit());await expect(health.locator('#status')).toHaveText('已保存到本机，尚未同步云端');
 await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.game.scene.getScene('farm').selfBodyLayer?.displayWidth),{timeout:10000}).toBeGreaterThan(105);
 const firstWidth=await page.evaluate(()=>window.CoupleFit2D.game.scene.getScene('farm').selfBodyLayer.displayWidth);
 await health.locator('#date').fill('2099-01-01');await health.locator('#weight').fill('300');await health.locator('#form').evaluate(form=>form.requestSubmit());await expect(health.locator('#status')).toHaveText('已保存到本机，尚未同步云端');
 await page.bringToFront();await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.game.scene.getScene('farm').selfBodyLayer?.displayWidth)).toBeCloseTo(firstWidth,2);
 await page.locator('#body-profile').click();await expect(self.getByText('当前使用 2020-01-01 的本机体重 100 公斤。')).toBeVisible();
 expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('couplefit-body-profiles-v1')).self.weightKg)).toBe(55);
 const savedWeights=await health.evaluate(()=>new Promise((resolve,reject)=>{const request=indexedDB.open('couplefit');request.onerror=()=>reject(request.error);request.onsuccess=()=>{const db=request.result,read=db.transaction('records').objectStore('records').getAll();read.onsuccess=()=>{resolve(read.result.map(({who,date,weight})=>({who,date,weight})));db.close()};read.onerror=()=>reject(read.error)}}));
 expect(savedWeights).toEqual([{who:'男方',date:'2020-01-01',weight:'200'},{who:'男方',date:'2099-01-01',weight:'300'}]);
 await self.locator('[name=weightSource]').selectOption('manual');await self.getByRole('button',{name:'保存体重来源'}).click();await dialog.locator('[data-close]').click();
 await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.game.scene.getScene('farm').selfBodyLayer?.displayWidth)).toBeLessThan(105);
 await health.close();
});
