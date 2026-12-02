const {test, expect} = require('@playwright/test');

test('shared browser lock serializes farm writes in two tabs or fails closed if unavailable', async ({page, context}) => {
 await page.goto('http://127.0.0.1:5173/game/');
 const other=await context.newPage();await other.goto('http://127.0.0.1:5173/game/');
 const supported=await page.evaluate(()=>typeof navigator.locks?.request==='function');
 if (!supported) {
  const code=await page.evaluate(async()=>{const {withFarmWriteLock}=await import('/game/farm-write-lock.mjs');try{await withFarmWriteLock(()=>{throw Error('must not run')});return 'unexpected'}catch(e){return e.code}});
  expect(code).toBe('LOCK_UNAVAILABLE');await other.close();return;
 }
 await page.evaluate(async()=>{
  const {withFarmWriteLock}=await import('/game/farm-write-lock.mjs');const {createFarmCalendarStore}=await import('/game/farm-calendar-store.mjs');
  window.firstEntered=false;window.releaseFarmLock=null;
  window.firstWrite=withFarmWriteLock(async()=>{window.firstEntered=true;await new Promise(resolve=>{window.releaseFarmLock=resolve});const store=createFarmCalendarStore();store.commit({type:'pet'},{expectedRevision:store.load().revision})});
 });
 await expect.poll(()=>page.evaluate(()=>window.firstEntered)).toBe(true);
 await other.evaluate(async()=>{
  const {withFarmWriteLock}=await import('/game/farm-write-lock.mjs');const {createFarmCalendarStore}=await import('/game/farm-calendar-store.mjs');
  window.secondEntered=false;window.secondWrite=withFarmWriteLock(()=>{window.secondEntered=true;const store=createFarmCalendarStore();store.commit({type:'play'},{expectedRevision:store.load().revision})});
 });
 await other.waitForTimeout(150);expect(await other.evaluate(()=>window.secondEntered)).toBe(false);
 await page.evaluate(()=>window.releaseFarmLock());await page.evaluate(()=>window.firstWrite);await other.evaluate(()=>window.secondWrite);
 const saved=await other.evaluate(async()=>{const {createFarmCalendarStore}=await import('/game/farm-calendar-store.mjs');return createFarmCalendarStore().load()});
 expect(saved.revision).toBe(2);expect(saved.pet.interactions).toBe(2);expect(saved.pet.lastAction).toBe('play');await other.close();
});
