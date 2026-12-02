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
test('save a photo to a local album, reopen it and explicitly delete it',async({page})=>{
 await page.goto('/game/');await expect.poll(()=>page.evaluate(()=>Boolean(window.CoupleFit2D?.getState().player))).toBe(true);
 await page.locator('#photo').click();await expect(page.getByRole('dialog',{name:'小岛相片'})).toBeVisible();
 const keep=page.getByRole('button',{name:'收入本机相册'});await keep.click();await expect(page.getByRole('status').filter({hasText:'已收入本机相册'})).toBeVisible();await expect(keep).toBeDisabled();
 await page.getByRole('button',{name:'查看相册'}).click();await expect(page.getByRole('dialog',{name:'小岛相册'})).toContainText('已保存 1 / 20 张');await expect(page.getByRole('img',{name:'保存的小岛照片'})).toHaveCount(1);await page.getByRole('button',{name:'查看完整照片'}).click();await expect(page.getByRole('button',{name:'收起完整照片'})).toHaveAttribute('aria-expanded','true');await page.screenshot({path:test.info().outputPath('island-album-preview.png')});
 await page.reload();await expect.poll(()=>page.evaluate(()=>Boolean(window.CoupleFit2D?.getState().player))).toBe(true);await page.locator('#help').click();await page.getByRole('button',{name:'查看小岛相册'}).click();
 await expect(page.getByRole('img',{name:'保存的小岛照片'})).toHaveCount(1);page.once('dialog',dialog=>dialog.dismiss());await page.getByRole('button',{name:/删除 .* 的照片/}).click();await expect(page.getByRole('img',{name:'保存的小岛照片'})).toHaveCount(1);page.once('dialog',dialog=>dialog.accept());await page.getByRole('button',{name:/删除 .* 的照片/}).click();await expect(page.getByRole('dialog',{name:'小岛相册'})).toContainText('还没有照片');
 await page.reload();await page.locator('#help').click();await page.getByRole('button',{name:'查看小岛相册'}).click();await expect(page.getByRole('img',{name:'保存的小岛照片'})).toHaveCount(0);
});
test('concurrent saves never exceed the album limit',async({page})=>{
 await page.goto('/game/');const result=await page.evaluate(async()=>{const {createIslandAlbum}=await import('/game/island-album.mjs');const png='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aX1sAAAAASUVORK5CYII=';const attempts=await Promise.allSettled(Array.from({length:21},()=>createIslandAlbum().add(png)));const entries=await createIslandAlbum().list();return {ok:attempts.filter(x=>x.status==='fulfilled').length,failed:attempts.filter(x=>x.status==='rejected').length,count:entries.length}});
 expect(result).toEqual({ok:20,failed:1,count:20});
});
test('an unsupported future album database remains untouched',async({page})=>{
 await page.goto('/game/');const result=await page.evaluate(async()=>{
  const name='couplefit-island-album-v1';await new Promise((resolve,reject)=>{const r=indexedDB.open(name,2);r.onupgradeneeded=()=>r.result.createObjectStore('future',{keyPath:'id'});r.onsuccess=()=>{const db=r.result,tx=db.transaction('future','readwrite');tx.objectStore('future').put({id:1,value:'preserve'});tx.oncomplete=()=>{db.close();resolve()};tx.onerror=()=>reject(tx.error)};r.onerror=()=>reject(r.error)});
  const {createIslandAlbum}=await import('/game/island-album.mjs');let rejected=false;try{await createIslandAlbum().list()}catch{rejected=true}
  const preserved=await new Promise((resolve,reject)=>{const r=indexedDB.open(name,2);r.onsuccess=()=>{const db=r.result,tx=db.transaction('future','readonly'),q=tx.objectStore('future').get(1);q.onsuccess=()=>resolve(q.result.value);tx.oncomplete=()=>db.close()};r.onerror=()=>reject(r.error)});return {rejected,preserved};
 });expect(result).toEqual({rejected:true,preserved:'preserve'});
});
test('deleting a stale selection cannot remove a replacement photo',async({page})=>{
 await page.goto('/game/');const result=await page.evaluate(async()=>{
  const {createIslandAlbum}=await import('/game/island-album.mjs');const png='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aX1sAAAAASUVORK5CYII=';const album=createIslandAlbum({now:()=>10});const id=await album.add(png);const before=(await album.list())[0];
  await new Promise((resolve,reject)=>{const r=indexedDB.open('couplefit-island-album-v1',1);r.onsuccess=()=>{const db=r.result,tx=db.transaction('photos','readwrite');tx.objectStore('photos').put({id,createdAt:11,dataUrl:png});tx.oncomplete=()=>{db.close();resolve()};tx.onerror=()=>reject(tx.error)};r.onerror=()=>reject(r.error)});
  let rejected=false;try{await album.remove(id,{expectedCreatedAt:before.createdAt,expectedDataUrl:before.dataUrl})}catch{rejected=true}const remaining=await album.list();return {rejected,count:remaining.length,createdAt:remaining[0].createdAt};
 });expect(result).toEqual({rejected:true,count:1,createdAt:11});
});
