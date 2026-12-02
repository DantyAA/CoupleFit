const {test,expect}=require('@playwright/test');
const fs=require('node:fs/promises');
test.use({baseURL:'http://127.0.0.1:5173'});
const lock='couplefit.local-farm.write.v1',key='couplefit-fishing-v1';
async function openHelp(page){await page.goto('/game/');await expect.poll(()=>page.evaluate(()=>Boolean(window.CoupleFit2D?.getState().player))).toBe(true);await page.locator('#help').click()}
for(const mode of ['wait','blur'])test(`export ${mode==='wait'?'reads after a pending writer':'cancels when focus is lost while waiting'}`,async({page,context})=>{
 await openHelp(page);const holder=await context.newPage();await holder.goto('/game/');await page.bringToFront();
 try{
  await holder.evaluate(name=>{window.acquired=false;navigator.locks.request(name,async()=>{window.acquired=true;await new Promise(resolve=>window.release=resolve)})},lock);
  await expect.poll(()=>holder.evaluate(()=>window.acquired)).toBe(true);
  const button=page.getByRole('button',{name:'导出本机农场存档'});let download;
  if(mode==='wait')download=page.waitForEvent('download');
  await button.click();await expect(button).toBeDisabled();
  await expect.poll(()=>page.evaluate(async name=>(await navigator.locks.query()).pending.some(l=>l.name===name),lock)).toBe(true);
  const value=JSON.stringify({schemaVersion:1,revision:1,inventory:{silverMinnow:1,goldenCarp:0,moonGoby:0},pending:null});
  await holder.evaluate(({key,value})=>localStorage.setItem(key,value),{key,value});
  if(mode==='blur')await page.evaluate(()=>window.dispatchEvent(new Event('blur')));
  await holder.evaluate(()=>window.release());await holder.evaluate(name=>navigator.locks.request(name,()=>{}),lock);
  if(mode==='wait'){const file=await download;expect(JSON.parse(await fs.readFile(await file.path(),'utf8')).records[key]).toBe(value)}
  else await expect(page.locator('#dialog-content').getByRole('status')).toContainText('备份已取消');
  await expect(button).toBeEnabled();
 }finally{await holder.evaluate(()=>window.release?.()).catch(()=>{});await holder.close()}
});
test('export remains available without Web Locks with an explicit warning',async({page})=>{
 await page.addInitScript(()=>{Object.defineProperty(navigator,'locks',{value:undefined,configurable:true});localStorage.setItem('couplefit-fishing-v1','synthetic-backup')});
 await openHelp(page);const download=page.waitForEvent('download');await page.getByRole('button',{name:'导出本机农场存档'}).click();
 const file=await download;expect(JSON.parse(await fs.readFile(await file.path(),'utf8')).records[key]).toBe('synthetic-backup');
 await expect(page.locator('#dialog-content').getByRole('status')).toContainText('无法协调其他页面');
});
