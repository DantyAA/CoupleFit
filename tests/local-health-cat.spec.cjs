const {test,expect}=require('@playwright/test');
const url=process.env.CF_GAME_TEST_URL||'http://127.0.0.1:5173/game/';
const sourceKey='cf-love-pet-v2', preferenceKey='couplefit-health-cat-view-v1';
test('local diary growth is opt-in, survives reload and follows changes without modifying the diary',async({page,context})=>{
 const source=JSON.stringify({active:'1f431',owned:{'1f431':{name:'测试小猫',xp:32}},coins:42});
 await page.addInitScript(({sourceKey,source})=>{if(!localStorage.getItem(sourceKey))localStorage.setItem(sourceKey,source)},{sourceKey,source});
 await page.goto(url);await expect.poll(()=>page.evaluate(()=>Boolean(window.CoupleFit2D?.getState().player))).toBe(true);
 await page.locator('#pet-room').click();const section=page.getByRole('region',{name:'健康手帐的猫咪成长'});
 await expect(section.getByText('测试小猫', {exact:false})).toHaveCount(0);
 await section.getByRole('button',{name:'显示手帐成长'}).click();await expect(section).toContainText('测试小猫 · Lv.2 · 经验 32');
 expect(await page.evaluate(key=>localStorage.getItem(key),sourceKey)).toBe(source);
 await page.reload();await page.locator('#pet-room').click();await expect(section).toContainText('测试小猫 · Lv.2 · 经验 32');
 const other=await context.newPage();await other.goto(url);
 await other.evaluate(({sourceKey})=>localStorage.setItem(sourceKey,JSON.stringify({active:'1f431',owned:{'1f431':{name:'测试小猫',xp:61}},coins:42})),{sourceKey});
 await expect(section).toContainText('测试小猫 · Lv.3 · 经验 61');
 await section.getByRole('button',{name:'隐藏手帐成长'}).click();await expect(section.getByText('测试小猫',{exact:false})).toHaveCount(0);
 expect(await page.evaluate(key=>JSON.parse(localStorage.getItem(key)).enabled,preferenceKey)).toBe(false);await other.close();
});
test('broken diary can be hidden and basic care remains usable',async({page})=>{
 await page.addInitScript(({sourceKey,preferenceKey})=>{localStorage.setItem(sourceKey,'{bad');localStorage.setItem(preferenceKey,JSON.stringify({schemaVersion:1,enabled:true}))},{sourceKey,preferenceKey});
 await page.goto(url);await expect.poll(()=>page.evaluate(()=>Boolean(window.CoupleFit2D?.getState().player))).toBe(true);await page.locator('#pet-room').click();
 const section=page.getByRole('region',{name:'健康手帐的猫咪成长'});await expect(section).toContainText('原内容已保留');await section.getByRole('button',{name:'隐藏手帐成长'}).click();
 await expect(section.getByRole('status')).toHaveText('选择显示后，才会读取本机手帐的小猫资料。');
 const show=section.getByRole('button',{name:'显示手帐成长'});
 await expect(show).toBeEnabled();await show.click();
 await expect(section.getByRole('status')).toContainText('原内容已保留');
 await expect(section.getByRole('link',{name:'打开健康手帐'})).toHaveCount(0);
 expect(await page.evaluate(key=>JSON.parse(localStorage.getItem(key)).enabled,preferenceKey)).toBe(false);expect(await page.evaluate(key=>localStorage.getItem(key),sourceKey)).toBe('{bad');
 await page.getByRole('button',{name:'轻轻摸摸'}).click();await expect(page.getByRole('status').filter({hasText:'团团收到了你的温柔抚摸'})).toBeVisible();
});

test('missing local cat offers the handbook only after explicit opt-in',async({page})=>{
 await page.goto(url);
 await expect.poll(()=>page.evaluate(()=>Boolean(window.CoupleFit2D?.getState().player))).toBe(true);
 await page.locator('#pet-room').click();
 const room=page.getByRole('dialog',{name:'和团团待一会儿'});
 const growth=room.getByRole('region',{name:'健康手帐的猫咪成长'});
 const handbook=growth.getByRole('link',{name:'打开健康手帐'});
 await expect(handbook).toHaveCount(0);
 await growth.getByRole('button',{name:'显示手帐成长'}).click();
 await expect(growth.getByRole('status')).toHaveText('请先在本机健康手帐领养小猫。');
 await expect(handbook).toBeVisible();
 await expect(handbook).toHaveAttribute('href','../index.html');
 await handbook.focus();
 await page.keyboard.press('Tab');
 await expect(room.getByRole('button',{name:'关闭宠物照护'})).toBeFocused();
 expect(await page.evaluate(key=>localStorage.getItem(key),preferenceKey)).toBeNull();
});
