const {test,expect}=require('@playwright/test');const fs=require('node:fs/promises');
test.use({baseURL:'http://127.0.0.1:5173'});
test('player can download raw farm data without health or profile data',async({page})=>{
 const original=JSON.stringify({schemaVersion:1,revision:1,tiles:['tile-10-15']});
 await page.addInitScript(({original})=>{localStorage.setItem('couplefit-farm-terrain-v1',original);localStorage.setItem('couplefit-world-v1','synthetic-legacy-world');localStorage.setItem('cf-love-pet-v2','synthetic-private-health')},{original});
 await page.goto('/game/');await expect.poll(()=>page.evaluate(()=>Boolean(window.CoupleFit2D?.getState().player))).toBe(true);
 await page.locator('#help').click();await expect(page.getByText(/尚不支持在游戏内自动恢复/)).toBeVisible();
 const downloadPromise=page.waitForEvent('download');await page.getByRole('button',{name:'导出本机农场存档'}).click();const download=await downloadPromise;
 expect(download.suggestedFilename()).toBe('couplefit-farm-export.json');const contents=await fs.readFile(await download.path(),'utf8');const data=JSON.parse(contents);
 expect(data.format).toBe('couplefit-local-farm-export');expect(data.records['couplefit-farm-terrain-v1']).toBe(original);expect(data.records['couplefit-world-v1']).toBe('synthetic-legacy-world');expect(contents).not.toContain('synthetic-private-health');
 expect(await page.evaluate(()=>localStorage.getItem('couplefit-farm-terrain-v1'))).toBe(original);
});
