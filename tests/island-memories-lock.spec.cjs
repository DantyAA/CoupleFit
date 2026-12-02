const {test,expect}=require('@playwright/test');
test.use({baseURL:'http://127.0.0.1:5173'});
const lock='couplefit.local-farm.write.v1',key='couplefit-island-memories-v1';
async function openJournal(page){
 await page.addInitScript(()=>localStorage.setItem('couplefit-island-memory-events-v1',JSON.stringify({schemaVersion:1,revision:1,saved:['first_hello']})));
 await page.goto('/game/');await expect.poll(()=>page.evaluate(()=>Boolean(window.CoupleFit2D?.getState().player))).toBe(true);
 await page.locator('#pet-room').click();
}
for(const mode of ['blur','revision','close'])test(`journal save queued before ${mode} does not overwrite data`,async({page,context})=>{
 await openJournal(page);const holder=await context.newPage();await holder.goto('/game/');await page.bringToFront();
 try{
  await holder.evaluate(name=>{window.acquired=false;navigator.locks.request(name,async()=>{window.acquired=true;await new Promise(resolve=>window.release=resolve)})},lock);
  await expect.poll(()=>holder.evaluate(()=>window.acquired)).toBe(true);
  const button=page.getByRole('button',{name:'保存这个瞬间：初次相伴'});await button.click();await expect(button).toBeDisabled();
  await expect.poll(()=>page.evaluate(async name=>(await navigator.locks.query()).pending.some(l=>l.name===name),lock)).toBe(true);
  let expected=null;
  if(mode==='blur')await page.evaluate(()=>window.dispatchEvent(new Event('blur')));
  if(mode==='revision'){expected=JSON.stringify({schemaVersion:1,revision:1,saved:['garden_beginning']});await holder.evaluate(({key,expected})=>localStorage.setItem(key,expected),{key,expected})}
  if(mode==='close')await page.getByRole('button',{name:'关闭宠物照护'}).click();
  await holder.evaluate(()=>window.release());await holder.evaluate(name=>navigator.locks.request(name,()=>{}),lock);
  expect(await page.evaluate(key=>localStorage.getItem(key),key)).toBe(expected);
  if(mode!=='close'){await expect(page.getByRole('button',{name:'保存这个瞬间：初次相伴'})).toBeEnabled();await expect(page.getByRole('region',{name:'小岛陪伴手记'})).toContainText(mode==='blur'?'取消':'变化')}
 }finally{await holder.evaluate(()=>window.release?.()).catch(()=>{});await holder.close()}
});
test('journal save refuses to write without Web Locks',async({page})=>{
 await page.addInitScript(()=>Object.defineProperty(navigator,'locks',{value:undefined,configurable:true}));await openJournal(page);
 await page.getByRole('button',{name:'保存这个瞬间：初次相伴'}).click();await expect(page.getByRole('region',{name:'小岛陪伴手记'})).toContainText('无法安全协调');
 expect(await page.evaluate(key=>localStorage.getItem(key),key)).toBeNull();
});
