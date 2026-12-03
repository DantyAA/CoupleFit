const {openPondInteraction}=require('./helpers/fishing.cjs');
const {test,expect}=require('@playwright/test');
test.use({baseURL:'http://127.0.0.1:5173'});
const lockName='couplefit.local-farm.write.v1',key='couplefit-fishing-v1';
async function openPond(page){
 await page.goto('/game/');
 await expect.poll(()=>page.evaluate(()=>Boolean(window.CoupleFit2D?.game.scene.getScene('farm')?.player))).toBe(true);
 await page.evaluate(()=>{const s=window.CoupleFit2D.game.scene.getScene('farm');s.player.setPosition(1480,630);s.player.body.reset(1480,630)});
 await openPondInteraction(page);
}
for(const interruption of ['blur','revision']) test(`queued cast rejects ${interruption} before acquiring the lock`,async({page,context})=>{
 await openPond(page);
 const holder=await context.newPage();await holder.goto('/game/');await page.bringToFront();
 try{
  await holder.evaluate(name=>{window.acquired=false;navigator.locks.request(name,async()=>{window.acquired=true;await new Promise(resolve=>window.release=resolve)})},lockName);
  await expect.poll(()=>holder.evaluate(()=>window.acquired)).toBe(true);
  await page.getByRole('button',{name:'抛竿',exact:true}).click();
  await expect.poll(()=>page.evaluate(async name=>(await navigator.locks.query()).pending.some(l=>l.name===name),lockName)).toBe(true);
  await expect(page.getByRole('button',{name:'抛竿',exact:true})).toBeDisabled();
  let expected=null;
  if(interruption==='blur')await page.evaluate(()=>window.dispatchEvent(new Event('blur')));
  else {expected=JSON.stringify({schemaVersion:1,revision:1,inventory:{silverMinnow:1,goldenCarp:0,moonGoby:0},pending:null});await holder.evaluate(({key,value})=>localStorage.setItem(key,value),{key,value:expected})}
  await holder.evaluate(()=>window.release());
  await holder.evaluate(name=>navigator.locks.request(name,()=>{}),lockName);
  await expect(page.getByRole('button',{name:'抛竿',exact:true})).toBeEnabled();
  expect(await page.evaluate(key=>localStorage.getItem(key),key)).toBe(expected);
  await expect(page.locator('.fishing-view__description')).toContainText(interruption==='blur'?'取消':'变化');
 }finally{await holder.evaluate(()=>window.release?.()).catch(()=>{});await holder.close()}
});
test('without Web Locks a cast leaves fishing storage untouched',async({page})=>{
 await page.addInitScript(()=>Object.defineProperty(navigator,'locks',{value:undefined,configurable:true}));
 await openPond(page);await page.getByRole('button',{name:'抛竿',exact:true}).click();
 await expect(page.locator('.fishing-view__description')).toContainText('无法安全协调');
 expect(await page.evaluate(key=>localStorage.getItem(key),key)).toBeNull();
});
