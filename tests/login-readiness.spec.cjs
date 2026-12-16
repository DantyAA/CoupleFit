const {test,expect}=require('@playwright/test'),fs=require('node:fs'),path=require('node:path');
const sdk='**/supabase-client.mjs';
const base=fs.readFileSync(path.join(__dirname,'health-fixes.spec.cjs'),'utf8').split('const fixture=`')[1].split('`;')[0];
function fixture(mode){return base
 .replace("export function createClient(){",`export function createClient(){window.loginProbe={sessions:0,users:0,members:0,legacy:0};`)
 .replace('onAuthStateChange(){}','onAuthStateChange(callback){window.emitAuth=callback}')
 .replace('getUser:async()=>{','getUser:async()=>{window.loginProbe.users++;')
 .replace('getSession:async()=>({data:{session:{expires_at:0,user:{id}}}})',`getSession:async()=>{window.loginProbe.sessions++;await new Promise(r=>window.finishLogin=r);return {data:{session:${mode==='anonymous'?'null':'{expires_at:9999999999,user:{id}}'}}}}`)
 .replace("maybeSingle:async()=>({data:{role:'男方'}})",`maybeSingle:async()=>{window.loginProbe.members++;return ${mode==='denied'?"{error:{code:'403'}}":"{data:{role:'男方'}}"}}`)
 .replace('order:async()=>({data:[]})','order:async()=>{window.loginProbe.legacy++;return new Promise(()=>{})}');}
async function open(page,mode){await page.route(sdk,r=>r.fulfill({contentType:'text/javascript',body:fixture(mode)}));await page.goto('/',{waitUntil:'commit'});await expect.poll(()=>page.evaluate(()=>window.loginProbe?.sessions)).toBe(1);await page.evaluate(()=>{dispatchEvent(new Event('focus'));dispatchEvent(new Event('pageshow'));window.finishLogin()});}
test('anonymous boot avoids remote user lookup and immediately offers login',async({page})=>{await open(page,'anonymous');await expect(page.locator('#authStatus')).toHaveText('登录后查看双方打卡。');expect(await page.evaluate(()=>window.loginProbe)).toMatchObject({sessions:1,users:0,members:0});await expect(page.locator('#taskFields')).toHaveJSProperty('disabled',true);expect(await page.evaluate(()=>window.cfDailyTaskBackend)).toBeNull();});
test('startup and foreground share one lookup; slow legacy data does not block readiness',async({page})=>{await open(page,'member');await expect(page.locator('#taskFields')).toBeEnabled();await expect(page.locator('#authStatus')).toContainText('已登录');expect(await page.evaluate(()=>window.loginProbe)).toMatchObject({sessions:1,users:0,members:1,legacy:1});});
test('failed server member verification never unlocks the app',async({page})=>{await open(page,'denied');await expect(page.locator('#authStatus')).toContainText('暂时无法读取成员身份');await expect(page.locator('#taskFields')).toHaveJSProperty('disabled',true);expect(await page.evaluate(()=>window.cfDailyTaskBackend)).toBeNull();});

test('sign-out during pending session inspection prevents a stale session unlocking',async({page})=>{
 await page.route(sdk,r=>r.fulfill({contentType:'text/javascript',body:fixture('member')}));await page.goto('/',{waitUntil:'commit'});await expect.poll(()=>page.evaluate(()=>typeof window.finishLogin)).toBe('function');
 await page.evaluate(()=>{window.emitAuth('SIGNED_OUT');window.finishLogin()});await expect(page.locator('#authStatus')).toHaveText('登录后查看双方打卡。');await expect(page.locator('#taskFields')).toHaveJSProperty('disabled',true);expect(await page.evaluate(()=>window.cfDailyTaskBackend)).toBeNull();expect(await page.evaluate(()=>window.loginProbe.members)).toBe(0);
});

test('bundled SDK signs in and restores on reload with CDN blocked', async ({page})=>{
 let signIns=0;
 page.on('pageerror',e=>console.log(e.message.slice(0,120)));
 await page.route('https://**/*',route=>{
  const url=new URL(route.request().url());
  if(!url.hostname.endsWith('.supabase.co'))return route.abort();
  if(url.pathname==='/auth/v1/token'){
   signIns++;
   return route.fulfill({json:{access_token:'synthetic',refresh_token:'fixture',expires_in:3600,token_type:'bearer',user:{id:'synthetic'}}});
  }
  return route.fulfill({json:url.pathname==='/rest/v1/cf_members'?[{role:'女方'}]:[]});
 });
 await page.goto('/');
 await expect(page.locator('#authForm')).toBeVisible();
 await page.fill('#email','synthetic@example.invalid');
 await page.fill('#password','synthetic-only');
 await page.click('#authSubmit');
 await expect(page.locator('#authStatus')).toContainText('已登录');
 await page.reload();
 await expect(page.locator('#authStatus')).toContainText('已登录');
 await expect(page.locator('#authForm')).toBeHidden();
 expect(signIns).toBe(1);
});
