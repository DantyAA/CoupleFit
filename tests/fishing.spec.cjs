const {openPondInteraction}=require('./helpers/fishing.cjs');
const {test,expect}=require('@playwright/test');
test.use({baseURL:'http://127.0.0.1:5173'});
test('fish at the pond, collect once, and retain the catch after reload',async({page})=>{
 await page.goto('/game/');
 await expect.poll(()=>page.evaluate(()=>Boolean(window.CoupleFit2D?.game.scene.getScene('farm')?.player))).toBe(true);
 await expect(page.locator('#fish')).toBeHidden();
 await page.evaluate(()=>{const s=window.CoupleFit2D.game.scene.getScene('farm');s.player.setPosition(1480,630);s.player.body.reset(1480,630)});
 // The legacy button stays in the notebook; the bank supplies the real action.
 await openPondInteraction(page);
 await page.getByRole('button',{name:'抛竿',exact:true}).click();
 await expect(page.locator('.fishing-view__angler')).toBeVisible();
 await expect(page.getByRole('button',{name:'开始收线',exact:true})).toBeEnabled({timeout:7000});
 await page.getByRole('button',{name:'开始收线',exact:true}).click();
 await expect(page.getByRole('progressbar',{name:'收线进度'})).toHaveAttribute('aria-valuenow','0');
 await page.getByRole('button',{name:'轻松收线，无需时机操作'}).click();
 await expect(page.getByText(/钓到了.*已放入鱼篓/)).toBeVisible({timeout:16000});
 await expect(page.locator('.fishing-view__catch')).toBeVisible();
 await expect(page.getByRole('button',{name:'再抛一竿'})).toBeEnabled();
 const result=await page.evaluate(()=>JSON.parse(localStorage.getItem('couplefit-fishing-v1')));
 expect(Object.values(result.inventory).reduce((a,b)=>a+b,0)).toBe(1);
 await page.getByRole('button',{name:'再抛一竿'}).click();
 await expect(page.getByRole('button',{name:'等待鱼儿'})).toBeDisabled();
 await page.locator('#close').click();await page.locator('#bag').click();
 await expect(page.getByRole('heading',{name:'鱼篓'})).toBeVisible();
 await expect(page.locator('.inventory-section').filter({has:page.getByRole('heading',{name:'鱼篓'})}).locator('img')).toHaveCount(6);
 await page.reload();
 expect(await page.evaluate(()=>Object.values(JSON.parse(localStorage.getItem('couplefit-fishing-v1')).inventory).reduce((a,b)=>a+b,0))).toBe(1);
});
test('damaged fishing data does not stop the farm or overwrite the save',async({page})=>{
 await page.addInitScript(()=>localStorage.setItem('couplefit-fishing-v1','broken'));
 await page.goto('/game/');await expect.poll(()=>page.evaluate(()=>Boolean(window.CoupleFit2D?.game.scene.getScene('farm')?.player))).toBe(true);
 await page.evaluate(()=>{const s=window.CoupleFit2D.game.scene.getScene('farm');s.player.setPosition(1480,630);s.player.body.reset(1480,630)});
 await openPondInteraction(page);await expect(page.locator('#notice')).toContainText('钓鱼存档');
 expect(await page.evaluate(()=>localStorage.getItem('couplefit-fishing-v1'))).toBe('broken');
});
test('a cast can be cancelled after reopening without adding a fish',async({page})=>{
 await page.goto('/game/');
 await expect.poll(()=>page.evaluate(()=>Boolean(window.CoupleFit2D?.game.scene.getScene('farm')?.player))).toBe(true);
 await page.evaluate(()=>{const s=window.CoupleFit2D.game.scene.getScene('farm');s.player.setPosition(1480,630);s.player.body.reset(1480,630)});
 await openPondInteraction(page);
 await expect(page.getByRole('button',{name:'收起鱼竿'})).toBeHidden();
 await page.getByRole('button',{name:'抛竿',exact:true}).click();
 await page.locator('#close').click();
 await openPondInteraction(page);
 await page.getByRole('button',{name:'收起鱼竿'}).click();
 await expect(page.getByText('鱼竿收好了，随时可以再来。')).toBeVisible();
 await expect(page.getByRole('button',{name:'抛竿',exact:true})).toBeEnabled();
 const state=await page.evaluate(()=>JSON.parse(localStorage.getItem('couplefit-fishing-v1')));
 expect(state.pending).toBeNull();
 expect(Object.values(state.inventory).reduce((a,b)=>a+b,0)).toBe(0);
});
test('pond collision prevents walking through the water from the south bank',async({page})=>{
 await page.goto('/game/');await expect.poll(()=>page.evaluate(()=>Boolean(window.CoupleFit2D?.game.scene.getScene('farm')?.player))).toBe(true);
 await page.evaluate(()=>{const s=window.CoupleFit2D.game.scene.getScene('farm');s.player.setPosition(1480,630);s.player.body.reset(1480,630)});
 await page.keyboard.down('ArrowUp');await page.waitForTimeout(1500);await page.keyboard.up('ArrowUp');
 const pos=await page.evaluate(()=>{const p=window.CoupleFit2D.game.scene.getScene('farm').player;return {x:p.x,y:p.y}});
 expect(pos.y).toBeGreaterThan(550);expect(pos.y).toBeLessThan(615);
 // The legacy button stays in the notebook; the bank supplies the real action.
});

test('fishing respects reduced motion',async({page})=>{
 await page.emulateMedia({reducedMotion:'reduce'});await page.goto('/game/');
 await expect.poll(()=>page.evaluate(()=>Boolean(window.CoupleFit2D?.game.scene.getScene('farm')?.player))).toBe(true);
 await page.evaluate(()=>{const s=window.CoupleFit2D.game.scene.getScene('farm');s.player.setPosition(1480,630);s.player.body.reset(1480,630)});
 await openPondInteraction(page);await page.getByRole('button',{name:'抛竿',exact:true}).click();
 await expect(page.locator('.fishing-view__angler')).toHaveCSS('animation-name','none');
});
test('release a chosen fish once and preserve its legacy save and new record after reload',async({page})=>{
 const legacy=JSON.stringify({schemaVersion:1,revision:4,inventory:{silverMinnow:2,goldenCarp:1,moonGoby:0},pending:null});
 await page.addInitScript(value=>{if(!localStorage.getItem('couplefit-fishing-v1'))localStorage.setItem('couplefit-fishing-v1',value)},legacy);
 await page.goto('/game/');await expect.poll(()=>page.evaluate(()=>Boolean(window.CoupleFit2D?.game.scene.getScene('farm')?.player))).toBe(true);
 await page.evaluate(()=>{const s=window.CoupleFit2D.game.scene.getScene('farm');s.player.setPosition(1480,630);s.player.body.reset(1480,630)});
 await openPondInteraction(page);await page.getByText('看看鱼篓与放生记录').click();await page.getByRole('button',{name:'放生一条银光小鱼'}).click();
 await expect(page.getByText('一条银光小鱼游回池塘了。')).toBeVisible();await expect(page.getByText('银光小鱼 · 鱼篓 1 · 已放生 1')).toBeVisible();
 expect(await page.evaluate(()=>localStorage.getItem('couplefit-fishing-v1'))).toBe(legacy);
 await page.locator('#close').click();await page.locator('#bag').click();await expect(page.getByLabel('银光小鱼，1 条')).toBeVisible();
 await page.reload();await expect.poll(()=>page.evaluate(()=>JSON.parse(localStorage.getItem('couplefit-fishing-v2')).released.silverMinnow)).toBe(1);
});

test('fish collection recognises species already released and survives a reload',async({page})=>{
 const legacy=JSON.stringify({schemaVersion:1,revision:1,inventory:{silverMinnow:1,goldenCarp:0,moonGoby:0},pending:null});
 await page.addInitScript(value=>{if(!localStorage.getItem('couplefit-fishing-v1'))localStorage.setItem('couplefit-fishing-v1',value)},legacy);
 await page.goto('/game/');await expect.poll(()=>page.evaluate(()=>Boolean(window.CoupleFit2D?.game.scene.getScene('farm')?.player))).toBe(true);
 await page.evaluate(()=>{const s=window.CoupleFit2D.game.scene.getScene('farm');s.player.setPosition(1480,630);s.player.body.reset(1480,630)});
 await openPondInteraction(page);await page.getByText('看看鱼篓与放生记录').click();await expect(page.locator('.fishing-view__collection')).toHaveText('池塘图鉴 · 已遇见 1 / 6 种');
 await expect(page.getByRole('button',{name:'尚未发现，不能放生'})).toHaveCount(5);
 expect(await page.evaluate(()=>localStorage.getItem('couplefit-fishing-v1'))).toBe(legacy);
 expect(await page.evaluate(()=>localStorage.getItem('couplefit-fishing-v2'))).toBeNull();
 await page.getByRole('button',{name:'放生一条银光小鱼'}).click();await expect(page.locator('.fishing-view__collection')).toHaveText('池塘图鉴 · 已遇见 1 / 6 种');
 await page.reload();await expect.poll(()=>page.evaluate(()=>Boolean(window.CoupleFit2D?.game.scene.getScene('farm')?.player))).toBe(true);
 await page.evaluate(()=>{const s=window.CoupleFit2D.game.scene.getScene('farm');s.player.setPosition(1480,630);s.player.body.reset(1480,630)});await openPondInteraction(page);await page.getByText('看看鱼篓与放生记录').click();
 await expect(page.locator('.fishing-view__collection')).toHaveText('池塘图鉴 · 已遇见 1 / 6 种');await expect(page.locator('.fishing-view__fish-row').first().locator('.fishing-view__fish-badge')).toHaveText('已遇见');await page.screenshot({path:test.info().outputPath('fish-collection.png')});
});

test('rain changes the next cast and the pond explains the weather effect',async({page})=>{
 await page.addInitScript(()=>{localStorage.setItem('couplefit-farm-calendar-v2',JSON.stringify({schemaVersion:2,revision:0,inventory:{carrotSeed:6,strawberrySeed:3,pumpkinSeed:2,carrot:0,strawberry:0,pumpkin:0},plots:{},pet:{affection:0,interactions:0,lastAction:null},calendar:{year:1,season:'spring',day:6}}))});
 await page.goto('/game/');await expect.poll(()=>page.evaluate(()=>Boolean(window.CoupleFit2D?.game.scene.getScene('farm')?.player))).toBe(true);
 await page.evaluate(()=>{Math.random=()=>0.25;const s=window.CoupleFit2D.game.scene.getScene('farm');s.player.setPosition(1480,630);s.player.body.reset(1480,630)});await openPondInteraction(page);await page.getByText('看看鱼篓与放生记录').click();await expect(page.locator('.fishing-view__weather')).toContainText('小雨天');
 await page.getByRole('button',{name:'抛竿',exact:true}).click();expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('couplefit-fishing-v1')).pending.fish)).toBe('goldenCarp');
});
test('winter pond displays the odds actually used for a cast',async({page})=>{
 await page.addInitScript(()=>{localStorage.setItem('couplefit-farm-calendar-v2',JSON.stringify({schemaVersion:2,revision:0,inventory:{carrotSeed:6,strawberrySeed:3,pumpkinSeed:2,carrot:0,strawberry:0,pumpkin:0},plots:{},pet:{affection:0,interactions:0,lastAction:null},calendar:{year:1,season:'winter',day:1}}));localStorage.setItem('couplefit-fishing-v1',JSON.stringify({schemaVersion:1,revision:0,inventory:{silverMinnow:1,goldenCarp:1,moonGoby:1,reedPerch:1,blossomDace:1,starlightEel:1},pending:null}))});
 await page.goto('/game/');await expect.poll(()=>page.evaluate(()=>Boolean(window.CoupleFit2D?.game.scene.getScene('farm')?.player))).toBe(true);
 await page.evaluate(()=>{Math.random=()=>0.28;const s=window.CoupleFit2D.game.scene.getScene('farm');s.player.body.reset(1480,630)});
 await openPondInteraction(page);await page.getByText('看看鱼篓与放生记录').click();
 await expect(page.locator('.fishing-view__weather')).toContainText('冬季晴天 · 下次抛竿：银光小鱼 25% · 金斑鲤 20% · 月纹虾虎鱼 25% · 苇叶鲈 12% · 花溪鲮 3% · 星光鳗 15%');
 await expect(page.locator('.fishing-view__scene')).toHaveAttribute('data-season','winter');
 expect(await page.locator('.fishing-view__scene').evaluate(el=>getComputedStyle(el).backgroundImage)).toContain('fishing-pond-winter-v1');
 await page.screenshot({path:test.info().outputPath('winter-pond.png')});
 await page.getByRole('button',{name:'抛竿',exact:true}).click();
 expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('couplefit-fishing-v1')).pending.fish)).toBe('goldenCarp');
});

test('real held reeling advances tension and progress, while focus loss cancels without a catch',async({page},info)=>{
 await page.addInitScript(()=>localStorage.setItem('synthetic-fishing-health-sentinel','unrelated synthetic health data'));
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('/game/');await expect.poll(()=>page.evaluate(()=>Boolean(window.CoupleFit2D?.game.scene.getScene('farm')?.player))).toBe(true);
 await page.evaluate(()=>{const s=window.CoupleFit2D.game.scene.getScene('farm');s.player.body.reset(1480,630)});
 await openPondInteraction(page);await page.getByRole('button',{name:'抛竿',exact:true}).click();
 await expect(page.getByRole('button',{name:'开始收线',exact:true})).toBeEnabled({timeout:7000});await page.getByRole('button',{name:'开始收线',exact:true}).click();
 const held=page.getByRole('button',{name:'按住收线，松手缓解张力',exact:true});await held.focus();await page.keyboard.down('Space');
 await expect.poll(async()=>Number(await page.getByRole('progressbar',{name:'收线进度'}).getAttribute('aria-valuenow'))).toBeGreaterThan(4);await page.keyboard.up('Space');
 await expect(page.getByRole('progressbar',{name:'鱼线张力'})).toHaveAttribute('aria-valuenow',/^[1-9]\d?$/);
 await page.screenshot({path:info.outputPath('live-fishing-reeling.png')});
 const raw=await page.evaluate(()=>localStorage.getItem('couplefit-fishing-v1'));
 await page.evaluate(()=>window.dispatchEvent(new Event('blur')));
 await expect(page.locator('.fishing-view__description')).toContainText('没有领取鱼获');
 await page.waitForTimeout(900);expect(await page.evaluate(()=>localStorage.getItem('couplefit-fishing-v1'))).toBe(raw);
 await page.getByRole('button',{name:'收起鱼竿',exact:true}).click();
 await expect.poll(()=>page.evaluate(()=>JSON.parse(localStorage.getItem('couplefit-fishing-v1')).pending)).toBeNull();
 expect(await page.evaluate(()=>Object.values(JSON.parse(localStorage.getItem('couplefit-fishing-v1')).inventory).reduce((a,b)=>a+b,0))).toBe(0);
 expect(await page.evaluate(()=>localStorage.getItem('synthetic-fishing-health-sentinel'))).toBe('unrelated synthetic health data');expect(errors).toEqual([]);
});
