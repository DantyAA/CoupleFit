const {test, expect} = require('@playwright/test');
const {readyGame,openGameMenuAction}=require('./helpers/game-world-point.cjs');
const gameUrl = process.env.CF_GAME_TEST_URL || 'http://127.0.0.1:5173/game/';
const lockName = 'couplefit.local-farm.write.v1';
const saveKey = 'couplefit-farm-calendar-v3';
const oldSave = {schemaVersion:2,revision:4,inventory:{carrotSeed:6,strawberrySeed:3,pumpkinSeed:2,carrot:4,strawberry:2,pumpkin:0},plots:{},pet:{affection:0,interactions:0,lastAction:null},calendar:{year:1,season:'spring',day:1}};
const operations = [
  {name:'saving seeds', panel:'#bag', button:'用胡萝卜留种', check:save => save.inventory.carrot === 3 && save.inventory.carrotSeed === 8},
  {name:'exchanging seeds', panel:'#bag', button:'用 2 个胡萝卜换 1 个草莓种子', check:save => save.inventory.carrot === 2 && save.inventory.strawberrySeed === 4},
  {name:'cooking', panel:'#kitchen', button:'制作胡萝卜汤', check:save => save.inventory.carrot === 2 && save.dishes.carrot_soup === 1},
];
async function openPanel(page, operation, noLocks=false) {
  await page.addInitScript(({oldSave,noLocks}) => {
    if (noLocks) Object.defineProperty(navigator,'locks',{configurable:true,value:undefined});
    if (!localStorage.getItem('synthetic-bag-lock-seeded')) {
      localStorage.setItem('couplefit-farm-calendar-v2', JSON.stringify(oldSave));
      localStorage.setItem('synthetic-bag-lock-seeded','1');
    }
  }, {oldSave,noLocks});
  await page.goto(gameUrl);
  await readyGame(page);
  if(operation.panel==='#kitchen')await openGameMenuAction(page,'kitchen');
  else await page.locator(operation.panel).click();
  await expect(page.getByRole('button',{name:operation.button})).toBeEnabled();
}
async function holdLock(page, context) {
  test.skip(!await page.evaluate(() => typeof navigator.locks?.request === 'function'), 'Web Locks unavailable');
  const holder = await context.newPage();
  await holder.goto(gameUrl);
  await readyGame(holder);
  await holder.evaluate(name => {window.acquired=false;navigator.locks.request(name,async()=>{window.acquired=true;await new Promise(resolve=>window.release=resolve)})},lockName);
  await expect.poll(() => holder.evaluate(() => window.acquired)).toBe(true);
  await page.bringToFront();
  return holder;
}
async function pending(page) {
  await expect.poll(() => page.evaluate(async name => (await navigator.locks.query()).pending.some(lock=>lock.name===name),lockName),{timeout:15000}).toBe(true);
}
async function release(holder) {
  await holder.evaluate(() => window.release());
  await holder.evaluate(name => navigator.locks.request(name,()=>{}),lockName);
}
for (const operation of operations) {
  test(`${operation.name} waits for the farm lock before writing`, async ({page,context}) => {
    await openPanel(page,operation);
    const holder=await holdLock(page,context);
    try {
      const before=await page.evaluate(key=>localStorage.getItem(key),saveKey);
      await page.getByRole('button',{name:operation.button}).click();
      await pending(page);
      expect(await page.evaluate(key=>localStorage.getItem(key),saveKey)).toBe(before);
      await release(holder);
      await expect.poll(async()=>operation.check(await page.evaluate(()=>window.CoupleFit2D.getState().save))).toBe(true);
      const saved=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),saveKey);
      expect(operation.check(saved)).toBe(true);
    } finally {await holder.evaluate(()=>window.release?.()).catch(()=>{});await holder.close()}
  });
  test(`closing panel cancels queued ${operation.name}`, async ({page,context}) => {
    await openPanel(page,operation);
    const holder=await holdLock(page,context);
    try {
      const before=await page.evaluate(key=>localStorage.getItem(key),saveKey);
      await page.getByRole('button',{name:operation.button}).click();
      await pending(page);
      await page.locator('#close').click();
      await release(holder);
      expect(await page.evaluate(key=>localStorage.getItem(key),saveKey)).toBe(before);
      expect(operation.check(await page.evaluate(()=>window.CoupleFit2D.getState().save))).toBe(false);
    } finally {await holder.evaluate(()=>window.release?.()).catch(()=>{});await holder.close()}
  });
  test(`${operation.name} refuses to write without Web Locks`,async({page})=>{
    await openPanel(page,operation,true);
    const before=await page.evaluate(key=>localStorage.getItem(key),saveKey);
    await page.getByRole('button',{name:operation.button}).click();
    await expect(page.getByRole('status').filter({hasText:'当前环境无法安全协调农场写入'})).toBeVisible();
    expect(await page.evaluate(key=>localStorage.getItem(key),saveKey)).toBe(before);
    expect(operation.check(await page.evaluate(()=>window.CoupleFit2D.getState().save))).toBe(false);
  });
}

test('a synthetic blur cancels a queued bag action and restores the button', async ({page,context}) => {
  const operation=operations[0];
  await openPanel(page,operation);
  const holder=await holdLock(page,context);
  try {
    const before=await page.evaluate(key=>localStorage.getItem(key),saveKey);
    const button=page.getByRole('button',{name:operation.button});
    await button.click();
    await pending(page);
    // Headless Playwright does not emit blur when switching tabs in these projects.
    await page.evaluate(()=>window.dispatchEvent(new Event('blur')));
    await release(holder);
    expect(await page.evaluate(key=>localStorage.getItem(key),saveKey)).toBe(before);
    await page.bringToFront();
    await expect(button).toBeEnabled();
    await button.click();
    await expect.poll(async()=>operation.check(await page.evaluate(()=>window.CoupleFit2D.getState().save))).toBe(true);
  } finally {await holder.evaluate(()=>window.release?.()).catch(()=>{});await holder.close()}
});
