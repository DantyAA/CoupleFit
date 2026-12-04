const {test,expect}=require('@playwright/test');const {readyGame,openGameMenuAction}=require('./helpers/game-world-point.cjs');const key='couplefit-farm-calendar-v3';
async function openOrders(page){await openGameMenuAction(page,'quest-journal');await page.getByRole('button',{name:'小岛订单',exact:true}).click();}
test('formal order board accepts once and completed order pays only once across reload',async({page})=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto(process.env.CF_GAME_TEST_URL||'http://127.0.0.1:5173/game/');await readyGame(page);await page.evaluate(()=>localStorage.setItem('synthetic-health-sentinel','unchanged'));
 await openOrders(page);await page.getByRole('button',{name:'接下共同筹备',exact:true}).click();await expect(page.getByText('筹备已开始，从现在起记录实际收获、采集和鱼获。')).toBeVisible();
 const first=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),key);expect(first.islandOrders.entry.counts).toEqual([0,0,0]);expect(first.islandOrders.entry.attempt).toBe(1);expect(first.islandOrders.entry.claimed).toBe(false);
 await page.reload();await readyGame(page);await openOrders(page);await expect(page.getByRole('button',{name:'接下共同筹备',exact:true})).toHaveCount(0);
 // Synthetic completion fixture; actual harvest/gather/reel progression is covered
 // by island-orders-farm.test.cjs. This UI proof exercises claim authority/reload.
 await page.evaluate(key=>{const state=JSON.parse(localStorage.getItem(key));state.islandOrders.entry.counts=[3,4,1];state.islandOrders.entry.status=1;localStorage.setItem(key,JSON.stringify(state));},key);
 await page.reload();await readyGame(page);await openOrders(page);await page.getByRole('button',{name:'领取筹备报酬',exact:true}).click();await expect(page.getByText('60 经营币已收入农场。')).toBeVisible();
 await page.reload();await readyGame(page);await openOrders(page);await expect(page.getByRole('button',{name:'领取筹备报酬',exact:true})).toHaveCount(0);await expect(page.getByRole('button',{name:'接下共同筹备',exact:true})).toHaveCount(0);
 const last=await page.evaluate(key=>({state:JSON.parse(localStorage.getItem(key)),health:localStorage.getItem('synthetic-health-sentinel')}),key);expect(last.state.coins).toBe(first.coins+60);expect(last.state.islandOrders.entry.claimed).toBe(true);expect(last.state.inventory).toEqual(first.inventory);expect(last.health).toBe('unchanged');expect(errors).toEqual([]);
 // Fixture advances only the calendar; real advanceDay progression is exercised
 // with facility revision context in the same-farm unit proof.
 await page.evaluate(key=>{const state=JSON.parse(localStorage.getItem(key));state.calendar.day=8;localStorage.setItem(key,JSON.stringify(state));},key);
 await page.reload();await readyGame(page);await openOrders(page);await page.getByRole('button',{name:'接下新一周筹备',exact:true}).click();
 await expect.poll(()=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)).islandOrders.entry.attempt,key)).toBe(2);
 const renewed=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),key);expect(renewed.islandOrders.entry.counts).toEqual([0,0,0]);expect(renewed.coins).toBe(last.state.coins);expect(errors).toEqual([]);
});
