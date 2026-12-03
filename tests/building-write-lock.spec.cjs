const {clickGameWorld,readyGame,openBuildCategory,openGameMenuAction}=require('./helpers/game-world-point.cjs');
const {test, expect} = require('@playwright/test');
const gameUrl = process.env.CF_GAME_TEST_URL || 'http://127.0.0.1:5173/game/';
const lockName = 'couplefit.local-farm.write.v1';
const keys = ['couplefit-building-v1', 'couplefit-farm-calendar-v3', 'couplefit-farm-terrain-v1', 'couplefit-legacy-soil-v1'];

async function setup(page, operation, noLocks = false) {
  await page.addInitScript(({operation,noLocks}) => {
    if (noLocks) Object.defineProperty(navigator,'locks',{configurable:true,value:undefined});
    if (operation === 'remove' || operation === 'move') localStorage.setItem('couplefit-building-v1',JSON.stringify({schemaVersion:1,revision:1,nextId:2,materials:{wood:8,stone:8},objects:[{id:'object-1',kind:'bench',tileId:'tile-10-15'}]}));
  }, {operation,noLocks});
  await page.goto(gameUrl);
  await readyGame(page);
  if (operation === 'gather') {
    await page.evaluate(() => {const s=window.CoupleFit2D.game.scene.getScene('farm');s.player.setPosition(300,720);s.player.body.reset(300,720)});
    await openGameMenuAction(page,'toggle-build');
    await openBuildCategory(page,'整理土地');
    await expect(page.locator('#gather-info')).toContainText('可以拾取');
    return;
  }
  // Lock contention is the variable under test; keep the staged cat safely away
  // while a second page starts and holds the lock. Select land in build mode
  // so a normal grass tap does not walk the player into the candidate.
  await page.evaluate(() => {const s=window.CoupleFit2D.game.scene.getScene('farm');s.player.setPosition(562,744);s.player.body.reset(562,744);s.partner.setPosition(800,1000);s.cat.setPosition(850,1000);s.catFollow={update:({position})=>({position,moving:false})};s.cameras.main.stopFollow();s.cameras.main.centerOn(562,899)});
  await openGameMenuAction(page,'toggle-build');
  await clickGameWorld(page,504,744);
  await expect.poll(() => page.evaluate(() => window.CoupleFit2D.getState().selectedPlot)).toBe('tile-10-15');
  await openBuildCategory(page,operation==='place'?'摆放家具':'调整家具');
  if (operation === 'move') {
    await page.locator('#build-move').click();
    await expect(page.locator('#build-move')).toHaveText('放到这里');
    // Stage a clear working stance below the destination. A barely reached
    // navigation boundary makes this lock test depend on action-pose body
    // offsets and background-tab timing instead of write serialization.
    await page.evaluate(()=>{const scene=window.CoupleFit2D.game.scene.getScene('farm');scene.player.setPosition(456,820);scene.player.body.reset(456,820)});
    await clickGameWorld(page,456,744);
    await expect.poll(() => page.evaluate(() => window.CoupleFit2D.getState().selectedPlot)).toBe('tile-9-15');
    await expect.poll(() => page.evaluate(() => {const p=window.CoupleFit2D.getState().player;return Math.hypot(p.x-456,p.y-744)}), {timeout:10000}).toBeLessThan(95);
  }
}
async function snapshot(page) {return page.evaluate(keys => keys.map(k=>localStorage.getItem(k)),keys)}
async function hold(context,page) {
  test.skip(!await page.evaluate(() => typeof navigator.locks?.request === 'function'), 'Web Locks unavailable');
  const holder=await context.newPage(); await holder.goto(gameUrl); await page.bringToFront();
  await holder.evaluate(name => {window.acquired=false;navigator.locks.request(name,async()=>{window.acquired=true;await new Promise(resolve=>window.release=resolve)})},lockName);
  await expect.poll(() => holder.evaluate(() => window.acquired)).toBe(true); return holder;
}
async function pending(page) {await expect.poll(() => page.evaluate(async name => (await navigator.locks.query()).pending.some(l=>l.name===name),lockName),{timeout:15000}).toBe(true)}
async function drain(holder) {await holder.evaluate(() => window.release());await holder.evaluate(name => navigator.locks.request(name,()=>{}),lockName)}
async function action(page,operation) {await page.locator(({place:'#build-place',remove:'#build-remove',move:'#build-move',gather:'#gather'})[operation]).click()}

for (const operation of ['place','remove','move','gather']) {
  test(`${operation} waits for the farm lock and then commits`,async({page,context})=>{
    await setup(page,operation);const holder=await hold(context,page);
    try {
      const before=await snapshot(page);await action(page,operation);await pending(page);expect(await snapshot(page)).toEqual(before);
      await drain(holder);
      if(operation==='place') {await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.getState().buildings.objects.length)).toBe(1);expect(await page.evaluate(()=>window.CoupleFit2D.getState().buildings.materials.wood)).toBe(8)}
      if(operation==='remove') {await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.getState().buildings.objects.length)).toBe(0);expect(await page.evaluate(()=>window.CoupleFit2D.getState().buildings.materials.wood)).toBe(12)}
      if(operation==='move') {await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.getState().buildings.objects[0]?.tileId)).toBe('tile-9-15');expect(await page.evaluate(()=>window.CoupleFit2D.getState().buildings.materials.wood)).toBe(8)}
      if(operation==='gather') await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.getState().buildings.materials.wood)).toBe(15);
    } finally {await holder.evaluate(()=>window.release?.()).catch(()=>{});await holder.close()}
  });
  test(`${operation} is cancelled when the panel closes while waiting`,async({page,context})=>{
    await setup(page,operation);const holder=await hold(context,page);
    try {const before=await snapshot(page);await action(page,operation);await pending(page);await openGameMenuAction(page,'toggle-build');await drain(holder);expect(await snapshot(page)).toEqual(before)}
    finally {await holder.evaluate(()=>window.release?.()).catch(()=>{});await holder.close()}
  });
  test(`${operation} fails closed without Web Locks`,async({page})=>{
    await setup(page,operation,true);const before=await snapshot(page);await action(page,operation);
    await expect(page.getByRole('status').filter({hasText:'当前环境无法安全协调农场写入'})).toBeVisible({timeout:15000});expect(await snapshot(page)).toEqual(before);
  });
}

for (const operation of ['place','remove','move','gather']) {
  test(`${operation} is cancelled when the player moves while waiting`,async({page,context})=>{
    await setup(page,operation);const holder=await hold(context,page);
    try {
      const before=await snapshot(page);await action(page,operation);await pending(page);
      await page.keyboard.down('ArrowRight');await page.waitForTimeout(150);await page.keyboard.up('ArrowRight');
      await drain(holder);expect(await snapshot(page)).toEqual(before);
    } finally {await holder.evaluate(()=>window.release?.()).catch(()=>{});await holder.close()}
  });
}
