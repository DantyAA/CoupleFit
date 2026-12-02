const {test,expect}=require('@playwright/test');
test('mobile navigation and multi-image local check-in',async({page})=>{
 await page.context().route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());
 await page.goto('/');
 await expect(page.locator('[data-page=home]').first()).toBeVisible();
 await page.locator('[data-tab=check]').click();
 await expect(page.locator('#form')).toBeVisible();
 await page.locator('#weight').fill('160');
 await page.locator('#fat').fill('25');
 await page.locator('#photos').setInputFiles([{name:'test1.png',mimeType:'image/png',buffer:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aX1sAAAAASUVORK5CYII=','base64')},{name:'test2.png',mimeType:'image/png',buffer:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aX1sAAAAASUVORK5CYII=','base64')}]);
 await expect(page.locator('#preview img')).toHaveCount(2);
 await expect(page.locator('#photoCount')).toContainText('2 张截图');
 await page.locator('#form button').click();
 await expect(page.locator('#status')).toContainText('已保存');
 await page.locator('[data-tab=history]').click();
 await expect(page.locator('#history')).toContainText('160斤');
 await expect(page.locator('#history img')).toHaveCount(2);
 await page.reload();
 await page.locator('[data-tab=history]').click();
 await expect(page.locator('#history')).toContainText('160斤');
 await expect(page.locator('#history img')).toHaveCount(2);
 await page.locator('[data-tab=trend]').click();
 await expect(page.locator('#trend')).toContainText('160.0 斤');
 await expect(page.locator('#trend svg circle')).toHaveCount(1);
 await page.locator('[data-metric=fat]').click();
 await expect(page.locator('#trend')).toContainText('25.0 %');
 await page.locator('[data-tab=race]').click();
 await expect(page.locator('#schedule')).toContainText('2026-12-02');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
 await page.locator('[data-tab=home]').click();
 await page.screenshot({path:test.info().outputPath('home.png'),fullPage:true});
});

test('local numeric records, independent trend series and all screen widths',async({page})=>{
 await page.context().route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());
 await page.goto('/');
 await page.locator('[data-tab=check]').click();
 async function save(who,date,weight,fat){
  await page.locator('#who').selectOption(who);
  await page.locator('#date').fill(date);
  await page.locator('#weight').fill(weight);
  await page.locator('#fat').fill(fat);
  await page.locator('#form button').click();
  await expect(page.locator('#status')).toHaveText('已保存到本机，尚未同步云端');
  await expect.poll(async()=>await page.evaluate(({date,who,weight})=>window.cfLocal.getRecords().some(r=>r.date===date&&r.who===who&&Number(r.weight)===Number(weight)),{date,who,weight})).toBeTruthy();
 }
 await save('男方','2026-11-01','160','25');
 await save('男方','2026-11-04','159.5','');
 await save('女方','2026-11-02','120','30');
 await page.locator('[data-tab=trend]').click();
 await expect(page.locator('#trend svg')).toHaveCount(2);
 await expect(page.locator('#trend circle')).toHaveCount(3);
 await expect(page.locator('#trend polyline')).toHaveCount(1);
 await expect(page.locator('#trend')).toContainText('159.5 斤');
 await page.locator('[data-metric=fat]').click();
 await expect(page.locator('#trend circle')).toHaveCount(2);
 await expect(page.locator('#trend polyline')).toHaveCount(0);
 for(const tab of ['home','check','trend','race','history']){
  await page.locator('[data-tab='+tab+']').click();
  await expect(page.locator('[data-tab='+tab+']')).toHaveAttribute('aria-current','page');
  await expect(page.locator('[data-page='+tab+']').first()).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
  await page.screenshot({path:test.info().outputPath(tab+'.png'),fullPage:true});
 }
});
test('couple interactions persist and remain independent of weight',async({page})=>{await page.route('https://cdn.jsdelivr.net/**',r=>r.abort());await page.goto('/');await page.locator('[data-destination=couple]').click();await expect(page.locator('#loveCount')).toContainText('0');await page.locator('#hug').click();await expect(page.locator('#loveCount')).toContainText('1');const before=await page.locator('#loveNote').textContent();await page.locator('#nextNote').click();await expect(page.locator('#loveNote')).not.toHaveText(before);await page.locator('[data-mood=疲惫]').click();await expect(page.locator('#moodReply')).toContainText('休息');await page.locator('#wishInput').fill('一起看电影');await page.locator('#wishForm button').click();await expect(page.locator('#wishes')).toContainText('一起看电影');await page.reload();await page.locator('[data-destination=couple]').click();await expect(page.locator('#loveCount')).toContainText('1');await expect(page.locator('#wishes')).toContainText('一起看电影');await page.locator('#wishes input').check();await expect(page.locator('#wishes input')).toBeChecked();await page.locator('#wishes button').click();await expect(page.locator('#wishes')).toBeEmpty();});
test('health reward gate and dedicated game screens',async({page})=>{await page.context().route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());await page.goto('/');await page.locator('[data-destination=stars]').click();await expect(page.locator('#gachaDraw')).toBeDisabled();await page.locator('[data-tab=check]').click();await page.locator('#weight').fill('160');await page.locator('#form button').click();await expect(page.locator('#status')).toHaveText('已保存到本机，尚未同步云端');await page.locator('[data-tab=home]').click();await page.locator('[data-destination=stars]').click();await expect(page.locator('#gachaDraw')).toBeEnabled();await page.locator('#gachaDraw').click();await expect(page.locator('#gachaResult')).toBeVisible();await expect(page.locator('#gachaDraw')).toBeDisabled();await page.locator('[data-tab=home]').click();await page.locator('[data-destination=garden]').click();await expect(page.locator('#petCard')).toBeVisible();await page.locator('#petFeed').click();await expect(page.locator('#petMessage')).toContainText('好吃');});