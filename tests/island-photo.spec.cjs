const {test,expect}=require('@playwright/test');const fs=require('node:fs/promises');
test.use({baseURL:'http://127.0.0.1:5173'});
test('capture and save the current island view without changing farm progress',async({page})=>{
 await page.goto('/game/');await expect.poll(()=>page.evaluate(()=>Boolean(window.CoupleFit2D?.getState().player))).toBe(true);
 const before=await page.evaluate(()=>window.CoupleFit2D.getState().save);
 await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await page.getByRole('button',{name:'拍摄当前地图'}).click();
 const dialog=page.getByRole('dialog',{name:'小岛相片'}),image=dialog.getByRole('img',{name:'刚刚拍摄的小岛地图画面'});
 await expect(image).toBeVisible();await expect.poll(()=>image.evaluate(el=>el.naturalWidth)).toBeGreaterThan(100);
 await expect(dialog).toContainText('当前地图画面');
 await page.screenshot({path:test.info().outputPath('island-photo-preview.png')});
 const downloadPromise=page.waitForEvent('download');await dialog.getByRole('link',{name:'保存照片'}).click();const download=await downloadPromise;
 expect(download.suggestedFilename()).toBe('couplefit-island.png');const bytes=await fs.readFile(await download.path());expect(bytes.subarray(0,8).toString('hex')).toBe('89504e470d0a1a0a');expect(bytes.length).toBeGreaterThan(1000);
 await page.locator('#close').click();expect(await page.evaluate(()=>window.CoupleFit2D.getState().save)).toEqual(before);
});
test('a late photo cannot replace another open dialog',async({page})=>{
 await page.goto('/game/');await expect.poll(()=>page.evaluate(()=>Boolean(window.CoupleFit2D?.getState().player))).toBe(true);
 await page.evaluate(()=>{const renderer=window.CoupleFit2D.game.renderer;renderer.snapshot=callback=>{window.testPhotoCallback=callback}});
 await page.getByRole('button',{name:'拍摄当前地图'}).click();await expect(page.locator('#photo')).toBeDisabled();
 await page.locator('#help').click();await expect(page.getByRole('dialog',{name:'在晴屿慢慢生活'})).toBeVisible();
 await page.evaluate(()=>{const image=new Image();image.src='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aX1sAAAAASUVORK5CYII=';window.testPhotoCallback(image)});
 await expect(page.getByRole('dialog',{name:'在晴屿慢慢生活'})).toBeVisible();await expect(page.getByRole('dialog',{name:'小岛相片'})).toHaveCount(0);await expect(page.locator('#photo')).toBeEnabled();
});
