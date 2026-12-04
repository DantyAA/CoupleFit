const {test,expect}=require('@playwright/test');
const {readyGame}=require('./helpers/game-world-point.cjs');
const key='couplefit-farm-calendar-v3';
test('item context splits and sells selected quantity without mixing quality or changing health',async({page})=>{
 const errors=[];page.on('pageerror',error=>errors.push(error.message));
 await page.goto(process.env.CF_GAME_TEST_URL||'http://127.0.0.1:5173/game/');await readyGame(page);
 await page.evaluate(async key=>{
  const {createFarmCalendarStore}=await import('/game/farm-calendar-store.mjs');
  const state=createFarmCalendarStore({storage:localStorage,supportsItemInstances:true}).load();
  const jam={itemId:'strawberry_preserve',internalName:'Jam',displayName:'草莓果酱',count:8,quality:0,maxStack:999,price:86,preserveId:'strawberry',modData:{origin:'synthetic'}};
  state.itemInstances={schemaVersion:1,revision:0,capacity:24,lastTickSlotChanged:'0',slots:[jam,null,{...jam,count:2,quality:2}]};state.coins=100;
  localStorage.setItem(key,JSON.stringify(state));localStorage.setItem('synthetic-health-sentinel','unchanged');
 },key);
 await page.reload();await readyGame(page);await page.locator('#bag').click();
 const tile=page.locator('[data-instance-slot="0"]'),panel=page.locator('.inventory-item-inspector');
 await expect(panel).toBeHidden();await expect(tile.locator('button')).toHaveCount(0);await tile.click();
 await expect(panel).toBeVisible();await panel.getByRole('button',{name:'分出一半',exact:true}).click();await page.locator('[data-instance-slot="1"]').click();
 await expect.poll(()=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)).itemInstances.revision,key)).toBe(1);
 await page.locator('[data-instance-slot="1"]').click();const quantity=panel.getByRole('spinbutton',{name:'出售草莓果酱数量'});
 await quantity.fill('5');await expect(panel.getByRole('button',{name:'请输入有效数量'})).toBeDisabled();
 await quantity.fill('3');await panel.getByRole('button',{name:'确认售出 3 个 · 258经营币',exact:true}).click();
 await expect.poll(()=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)).coins,key)).toBe(358);
 await page.reload();await readyGame(page);
 const result=await page.evaluate(key=>({state:JSON.parse(localStorage.getItem(key)),health:localStorage.getItem('synthetic-health-sentinel')}),key);
 expect(result.state.itemInstances.slots.map(i=>i?.count??null).slice(0,3)).toEqual([4,1,2]);expect(result.state.itemInstances.slots[2].quality).toBe(2);expect(result.state.coins).toBe(358);expect(result.health).toBe('unchanged');expect(errors).toEqual([]);
});
