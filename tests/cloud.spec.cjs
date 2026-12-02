const {test,expect}=require('@playwright/test');

// Replace the SDK at the network boundary: exercise the real cloud.js and UI
// without credentials, production data, or writes to the live database.
test('cloud check-in unlocks the daily gift only for the signed-in member',async({page})=>{
 await page.route('**/*',async route=>{
  const url=new URL(route.request().url());
  if(url.hostname==='127.0.0.1')return route.continue();
  if(url.pathname.includes('/npm/@supabase/supabase-js@'))return route.fulfill({
   contentType:'application/javascript',body:`
    let rows=[];
    export function createClient(){return {
     auth:{getUser:async()=>({data:{user:{id:'test-self'}}})},
     from:table=>({
      select:()=>({
       eq:()=>({maybeSingle:async()=>({data:{role:'男方'}})}),
       order:async()=>({data:rows})
      }),
      upsert:async row=>{rows=[{...row,photos:[]}];return {error:null}}
     })
    }}
   `});
  return route.abort();
 });
 await page.goto('/');
 await expect(page.locator('#mode')).toHaveText('云端同步 · 男方');
 await expect.poll(()=>page.evaluate(()=>window.cfData.getRecords().length)).toBe(0);
 await page.locator('[data-destination=stars]').click();
 await expect(page.locator('#gachaDraw')).toBeDisabled();
 await page.locator('[data-tab=check]').click();
 await page.locator('#weight').fill('160');
 await page.locator('#form button').click();
 await expect(page.locator('#status')).toHaveText('云端保存成功');
 await expect(page.locator('#latest')).toContainText('云端打卡 1 条');
 await page.locator('[data-tab=home]').click();
 await page.locator('[data-destination=stars]').click();
 await expect(page.locator('#gachaDraw')).toBeEnabled();
 // Loading local records again must not overwrite the active cloud view.
 await page.evaluate(()=>window.dispatchEvent(new Event('cf-render')));
 await expect(page.locator('#latest')).toContainText('云端打卡 1 条');
 await expect(page.locator('#trend')).toContainText('160.0 斤');
 const day=await page.locator('#date').inputValue();
 await page.evaluate(day=>window.cfData.setCloudRecords([
  {who:'女方',date:day,weight:120,own:false}
 ]),day);
 await expect(page.locator('#gachaDraw')).toBeDisabled();
 await page.evaluate(day=>window.cfData.setCloudRecords([
  {who:'男方',date:day,weight:160,own:true}
 ]),day);
 await expect(page.locator('#gachaDraw')).toBeEnabled();
 await page.locator('#gachaDraw').click();
 await expect(page.locator('#gachaResult')).toBeVisible();
 await expect(page.locator('#gachaDraw')).toBeDisabled();
 await page.reload();
 await expect(page.locator('#mode')).toHaveText('云端同步 · 男方');
 await page.locator('[data-destination=stars]').click();
 await expect(page.locator('#gachaDraw')).toBeDisabled();
 await expect(page.locator('#gachaStatus')).toContainText('今日礼盒已领取');
});
