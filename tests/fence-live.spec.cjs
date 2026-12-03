const {test,expect}=require('@playwright/test');
const {readyGame,clickGameWorld,openBuildCategory,openGameMenuAction}=require('./helpers/game-world-point.cjs');
test.use({baseURL:'http://127.0.0.1:5173'});
const key='couplefit-building-v1',health='couplefit-fence-synthetic-health-sentinel';
async function boot(page){const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.addInitScript(({health})=>{if(localStorage.getItem(health)===null)localStorage.setItem(health,'synthetic private health remains unchanged');},{health});await page.goto('/game/');await readyGame(page);return errors;}
async function settle(page){await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));}
async function stage(page,x=456,y=960){await page.evaluate(({x,y})=>{const s=window.CoupleFit2D.game.scene.getScene('farm');s.player.body.reset(x,y);s.partner.setPosition(780,1000);s.cat.setPosition(800,1000);s.cameras.main.stopFollow();s.cameras.main.centerOn(456,980);},{x,y});await settle(page);}
async function snapshot(page){return page.evaluate(()=>window.CoupleFit2D.getState().buildings);}
async function select(page,x,y){await settle(page);await clickGameWorld(page,x,y);}
async function placeFence(page,x){await stage(page,x,960);await select(page,x,888);await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.getState().selectedPlot)).toBe(`tile-${Math.floor(x/48)}-18`);await page.locator('#fence-place').click();await expect.poll(async()=>((await snapshot(page)).fences?.entities??[]).some(f=>f.col===Math.floor(x/48)&&f.row===18)).toBe(true);}
async function context(page,x,action){await select(page,x,888);await page.locator(`[data-context-action="${action}"]`).click();}
async function fenceAt(page,col){return (await snapshot(page)).fences.entities.find(f=>f.col===col&&f.row===18);}
async function openConstruction(page){await openGameMenuAction(page,'toggle-build');await openBuildCategory(page,'围栏');}
async function createGate(page){await openConstruction(page);await placeFence(page,408);await placeFence(page,456);await placeFence(page,504);await stage(page);await context(page,456,'install-fence-gate');await expect.poll(async()=>Boolean((await fenceAt(page,9))?.isGate)).toBe(true);}

test('formal fence placement, gate opening and removal persist inventory once across reload',async({page},info)=>{
 test.setTimeout(90000);const errors=await boot(page);expect(await page.evaluate(key=>localStorage.getItem(key),key)).toBeNull();await createGate(page);
 let state=await snapshot(page);expect(state.schemaVersion).toBe(11);expect(state.materials.wood).toBe(2);expect(state.fences.entities).toHaveLength(3);expect(state.fences.inventory).toEqual({woodFence:0,gateKit:0});
 expect(await page.evaluate(()=>window.CoupleFit2D.game.scene.getScene('farm').navigator.isWalkable({x:456,y:888}))).toBe(false);
 await context(page,456,'toggle-fence-gate');await expect.poll(async()=>(await fenceAt(page,9)).gatePosition).toBe(88);expect(await page.evaluate(()=>window.CoupleFit2D.game.scene.getScene('farm').navigator.isWalkable({x:456,y:888}))).toBe(true);
 await page.screenshot({path:info.outputPath('fence-gate-open.png')});
 await page.reload();await readyGame(page);await expect.poll(async()=>(await fenceAt(page,9)).gatePosition).toBe(88);expect((await snapshot(page)).materials.wood).toBe(2);
 await stage(page);await openConstruction(page);await context(page,456,'remove-fence');await expect.poll(async()=>(await snapshot(page)).fences.entities.length).toBe(2);expect((await snapshot(page)).fences.inventory.gateKit).toBe(1);
 await stage(page,408,960);await context(page,408,'remove-fence');await expect.poll(async()=>(await snapshot(page)).fences.entities.length).toBe(1);state=await snapshot(page);expect(state.fences.inventory).toEqual({woodFence:1,gateKit:1});expect(state.materials.wood).toBe(2);
 await page.reload();await readyGame(page);state=await snapshot(page);expect(state.fences.entities).toHaveLength(1);expect(state.fences.inventory).toEqual({woodFence:1,gateKit:1});expect(state.materials.wood).toBe(2);expect(await page.evaluate(health=>localStorage.getItem(health),health)).toBe('synthetic private health remains unchanged');expect(errors).toEqual([]);
});

test('a player walks through the open gate and closing an occupied doorway fails atomically',async({page},info)=>{
 test.setTimeout(90000);const errors=await boot(page);await createGate(page);await context(page,456,'toggle-fence-gate');await expect.poll(async()=>(await fenceAt(page,9)).gatePosition).toBe(88);await page.screenshot({path:info.outputPath('fence-gate-connected-open.png')});
 // This is a real movement through Phaser collision, not teleporting across it.
 await openGameMenuAction(page,'toggle-build');await stage(page,456,960);await page.keyboard.down('ArrowUp');await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.game.scene.getScene('farm').player.body.center.y),{timeout:6000,intervals:[25]}).toBeLessThan(850);await page.keyboard.up('ArrowUp');
 // Put the synthetic actor's physics centre in the gate to exercise occupancy.
 await page.evaluate(()=>{const s=window.CoupleFit2D.game.scene.getScene('farm'),dx=456-s.player.body.center.x,dy=888-s.player.body.center.y;s.player.body.reset(s.player.x+dx,s.player.y+dy);});await settle(page);
 const before=await page.evaluate(key=>localStorage.getItem(key),key);await context(page,456,'toggle-fence-gate');await expect(page.locator('#notice')).toContainText(/占用|站|经过|让开|离开|有人|通道|角色|宠物/);expect(await page.evaluate(key=>localStorage.getItem(key),key)).toBe(before);expect((await fenceAt(page,9)).gatePosition).toBe(88);
 await stage(page,456,960);await context(page,456,'toggle-fence-gate');await expect.poll(async()=>(await fenceAt(page,9)).gatePosition).toBe(0);expect(await page.evaluate(()=>window.CoupleFit2D.game.scene.getScene('farm').navigator.isWalkable({x:456,y:888}))).toBe(false);
 await page.keyboard.down('ArrowUp');await page.waitForTimeout(1000);await page.keyboard.up('ArrowUp');expect(await page.evaluate(()=>window.CoupleFit2D.game.scene.getScene('farm').player.body.center.y)).toBeGreaterThanOrEqual(912);
 expect(await page.evaluate(health=>localStorage.getItem(health),health)).toBe('synthetic private health remains unchanged');expect(errors).toEqual([]);
});
