const {test,expect}=require('@playwright/test');
const {readyGame,clickGameWorld}=require('./helpers/game-world-point.cjs');
const url=process.env.CF_GAME_TEST_URL||'http://127.0.0.1:5173/game/',key='couplefit-building-v1',health='synthetic-clump-health';
async function setup(page){const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.addInitScript(({health})=>{if(!localStorage.getItem(health))localStorage.setItem(health,'synthetic private health sentinel');},{health});await page.goto(url);await readyGame(page);await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.game.scene.getScene('farm').resourceClumpLayer?.nodes.size??0)).toBe(1);return errors;}
async function stage(page){await page.evaluate(()=>{const s=window.CoupleFit2D.game.scene.getScene('farm');s.player.body.reset(1046,1200);s.partner.setPosition(900,1000);s.cat.setPosition(920,1000);s.cameras.main.stopFollow();s.cameras.main.centerOn(1152,1300);});await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));}
async function tapClump(page){await clickGameWorld(page,1152,1200);await expect(page.locator('[data-context-action="strike-resource-clump"]')).toBeVisible();}
const snapshot=page=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)),key);
test('formal map mines eight swings, persists damage and rewards stone once without startup writes',async({page},info)=>{
 test.setTimeout(60000);const errors=await setup(page);expect(await page.evaluate(key=>localStorage.getItem(key),key)).toBeNull();
 await stage(page);await tapClump(page);await page.screenshot({path:info.outputPath('natural-rock-context.png')});expect(await page.evaluate(()=>window.CoupleFit2D.game.scene.getScene('farm').navigator.isWalkable({x:1152,y:1200}))).toBe(false);
 for(let swing=1;swing<=8;swing++){
  await tapClump(page);await page.locator('[data-context-action="strike-resource-clump"]').click();
  await expect.poll(async()=> (await snapshot(page))?.resourceClumps?.lastSwingTicker).toBe(swing);
  const s=await snapshot(page);expect(s.resourceClumps.entities[0].health).toBe(8-swing);expect(s.materials.stone).toBe(swing===8?18:8);
  if(swing===1){await page.reload();await readyGame(page);await stage(page);}
 }
 const after=await snapshot(page);expect(after.resourceClumps.entities[0].destroyed).toBe(true);expect(after.resourceClumps.lastOutcome.items).toEqual([{key:'stone',count:10,destination:'materials'}]);
 expect(await page.evaluate(()=>window.CoupleFit2D.game.scene.getScene('farm').resourceClumpLayer.nodes.size)).toBe(0);
 expect(await page.evaluate(()=>window.CoupleFit2D.game.scene.getScene('farm').navigator.isWalkable({x:1152,y:1200}))).toBe(true);
 await page.screenshot({path:info.outputPath('mined-natural-rock.png')});await page.reload();await readyGame(page);expect((await snapshot(page)).materials.stone).toBe(18);expect(await page.evaluate(key=>localStorage.getItem(key),health)).toBe('synthetic private health sentinel');expect(errors).toEqual([]);
});
test('movement cancels a pending mining gesture and the occupied map offers no farming action',async({page})=>{
 const errors=await setup(page);await stage(page);await tapClump(page);await expect(page.locator('[data-context-action="till"]')).toHaveCount(0);await expect(page.locator('[data-context-action^="plant-"]')).toHaveCount(0);
 await page.locator('[data-context-action="strike-resource-clump"]').click();await expect.poll(()=>page.evaluate(()=>Boolean(window.CoupleFit2D.game.scene.getScene('farm').actionSprite))).toBe(true);await page.keyboard.down('ArrowLeft');
 await expect.poll(()=>page.evaluate(()=>Boolean(window.CoupleFit2D.game.scene.getScene('farm').actionSprite))).toBe(false);await page.keyboard.up('ArrowLeft');expect(await page.evaluate(key=>localStorage.getItem(key),key)).toBeNull();expect(errors).toEqual([]);
});

test('occupied old soil suppresses the natural seed without changing that farm or health',async({page})=>{
 const raw=JSON.stringify({schemaVersion:1,revision:3,tiles:['tile-23-24']});
 await page.addInitScript(({raw,health})=>{localStorage.setItem('couplefit-farm-terrain-v1',raw);localStorage.setItem(health,'synthetic private health sentinel');},{raw,health});
 await page.goto(url);await readyGame(page);await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.game.scene.getScene('farm').resourceClumpLayer?.nodes.size??-1)).toBe(0);
 expect(await page.evaluate(key=>localStorage.getItem(key),key)).toBeNull();expect(await page.evaluate(()=>localStorage.getItem('couplefit-farm-terrain-v1'))).toBe(raw);expect(await page.evaluate(key=>localStorage.getItem(key),health)).toBe('synthetic private health sentinel');
});

test('another page adding and removing old empty soil updates seed art and collision together',async({page,context})=>{
 const errors=await setup(page);const other=await context.newPage();await other.goto(url);await readyGame(other);
 await other.evaluate(()=>localStorage.setItem('couplefit-farm-terrain-v1',JSON.stringify({schemaVersion:1,revision:1,tiles:['tile-23-24']})));
 await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.game.scene.getScene('farm').resourceClumpLayer.nodes.size)).toBe(0);expect(await page.evaluate(()=>window.CoupleFit2D.game.scene.getScene('farm').navigator.isWalkable({x:1152,y:1200}))).toBe(true);
 await other.evaluate(()=>localStorage.removeItem('couplefit-farm-terrain-v1'));
 await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.game.scene.getScene('farm').resourceClumpLayer.nodes.size)).toBe(1);expect(await page.evaluate(()=>window.CoupleFit2D.game.scene.getScene('farm').navigator.isWalkable({x:1152,y:1200}))).toBe(false);
 expect(await page.evaluate(key=>localStorage.getItem(key),key)).toBeNull();expect(await page.evaluate(key=>localStorage.getItem(key),health)).toBe('synthetic private health sentinel');await other.close();expect(errors).toEqual([]);
});
