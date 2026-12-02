const {test,expect}=require('@playwright/test');
async function localOnly(page){await page.context().route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());}
test('independent companions migrate, remember care and retain progress after refresh',async({page})=>{
 await localOnly(page);
 await page.addInitScript(()=>{if(!localStorage.getItem('synthetic-care-seeded')){
 localStorage.setItem('cf-love-pet',JSON.stringify({name:'合成兔',food:0,xp:18,coins:2,claimed:[],decor:false,played:''}));
 localStorage.setItem('cf-love-zoo',JSON.stringify({active:'1f430',owned:{'1f430':{name:'合成兔'},'1f431':{name:'合成猫'}},outfits:{},journal:[],tripDay:''}));localStorage.setItem('synthetic-care-seeded','true');}});
 await page.goto('/');await page.locator('[data-destination=garden]').click();
 await expect(page.locator('#petTitle')).toContainText('合成兔');
 await page.locator('#petPat').click();await expect(page.locator('#petAffinity')).toHaveText('亲密 3/100');
 await page.locator('#petPat').click();await expect(page.locator('#petAffinity')).toHaveText('亲密 3/100');
 await expect(page.locator('#petMemories li')).toHaveCount(1);
 await page.locator('#petBath').click();await expect(page.locator('#petClean')).toHaveText('清洁 82/100');
 await page.locator('details').filter({has:page.locator('#petSwitch')}).locator('summary').click();
 await page.locator('#petSwitch').selectOption('1f431');await expect(page.locator('#petAffinity')).toHaveText('亲密 0/100');
 await page.locator('#petName').fill('合成小雪');await page.locator('#petRename button').click();
 await expect(page.locator('#petTitle')).toContainText('合成小雪');
 await page.locator('#petRest').click();await expect(page.locator('#petAffinity')).toHaveText('亲密 2/100');
 await page.reload();await page.locator('[data-destination=garden]').click();await expect(page.locator('#petTitle')).toContainText('合成小雪');
 await page.locator('details').filter({has:page.locator('#petSwitch')}).locator('summary').click();
 await page.locator('#petSwitch').selectOption('1f430');await expect(page.locator('#petAffinity')).toHaveText('亲密 5/100');
 await expect(page.locator('#petClean')).toHaveText('清洁 82/100');await expect(page.locator('#petFood')).toHaveText('食物 0');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
 await page.screenshot({path:test.info().outputPath('companion-care.png'),fullPage:true});
});
test('missing care module preserves app navigation and reports care availability',async({page})=>{
 await localOnly(page);await page.route('**/pet-care.js',route=>route.abort());
 const errors=[];page.on('pageerror',error=>errors.push(error.message));await page.goto('/');
 await page.locator('[data-destination=garden]').click();await expect(page.locator('#petCareHint')).toContainText('暂未加载');
 await page.locator('#petPat').click();await expect(page.locator('#petMessage')).toContainText('暂未加载');
 await page.locator('[data-tab=check]').click();await expect(page.locator('#form')).toBeVisible();expect(errors).toEqual([]);
});
