const {test,expect}=require('@playwright/test');
const {readyGame}=require('./helpers/game-world-point.cjs');
const url=process.env.CF_GAME_TEST_URL||'http://127.0.0.1:5173/game/';

async function openCare(page) {
  await readyGame(page);
  await page.locator('#pet-room').click();
  return page.getByRole('dialog',{name:'和团团待一会儿'});
}

test('a queued farm wish is cancelled by blur while the page stays visible',async({page})=>{
  await page.goto(url);
  const room=await openCare(page),key='couplefit-farm-pet-wish-v1',lockName='couplefit.local-farm.write.v1';
  await room.getByText('团团的农场心愿',{exact:true}).click();
  const wish=room.locator('.pet-room-wishes article').filter({hasText:'种下一点期待'});
  const before=await page.evaluate(key=>({wish:localStorage.getItem(key),farm:window.CoupleFit2D.getState().save}),key);
  await page.evaluate(name=>{
    window.wishLockReady=false;
    navigator.locks.request(name,async()=>{window.wishLockReady=true;await new Promise(resolve=>window.releaseWishLock=resolve);});
  },lockName);
  try {
    await expect.poll(()=>page.evaluate(()=>window.wishLockReady)).toBe(true);
    await wish.getByRole('button',{name:'选这个心愿'}).click();
    await expect.poll(()=>page.evaluate(async name=>(await navigator.locks.query()).pending.some(lock=>lock.name===name),lockName)).toBe(true);
    await page.evaluate(()=>window.dispatchEvent(new Event('blur')));
    expect(await page.evaluate(()=>document.hidden)).toBe(false);
    await page.evaluate(name=>{window.releaseWishLock();return navigator.locks.request(name,()=>{});},lockName);
    await expect(room.locator('.pet-room-wishes > [role="status"]')).toHaveText('心愿操作已取消。');
    expect(await page.evaluate(key=>({wish:localStorage.getItem(key),farm:window.CoupleFit2D.getState().save}),key)).toEqual(before);
    await expect(wish.getByRole('button',{name:'选这个心愿'})).toBeEnabled();
  } finally {
    await page.evaluate(()=>window.releaseWishLock?.()).catch(()=>{});
  }
});

test('a farm wish is completed by keeping real journal moments and persists as a story',async({page})=>{
  await page.addInitScript(()=>{
    const key='couplefit-island-memories-v1';
    if (!localStorage.getItem(key)) {
      localStorage.setItem(key,JSON.stringify({schemaVersion:1,revision:1,saved:['garden_beginning']}));
    }
  });
  await page.goto(url);
  const room=await openCare(page);
  await room.getByText('团团的农场心愿',{exact:true}).click();
  const wish=room.locator('.pet-room-wishes article').filter({hasText:'种下一点期待'});
  await wish.getByRole('button',{name:'选这个心愿'}).click();
  await expect(wish.getByText('初次相伴 · 待收进手记')).toBeVisible();
  await expect(wish.getByRole('button',{name:'写进心愿册'})).toHaveCount(0);

  await wish.getByRole('button',{name:'查看陪伴手记'}).click();
  const journal=room.getByRole('region',{name:'小岛陪伴手记'});
  await journal.getByRole('button',{name:'摸摸团团'}).click();
  await journal.getByRole('button',{name:'保存这个瞬间：初次相伴'}).click();
  const beforeFinish=await page.evaluate(()=>window.CoupleFit2D.getState().save);
  await wish.getByRole('button',{name:'写进心愿册'}).click();
  await expect(wish.getByText('团团陪你留住了初次相伴和菜园的新芽。')).toBeVisible();
  expect(await page.evaluate(()=>window.CoupleFit2D.getState().save)).toEqual(beforeFinish);

  await page.reload();
  await openCare(page);
  await room.getByText('团团的农场心愿',{exact:true}).click();
  await expect(wish.getByText('团团陪你留住了初次相伴和菜园的新芽。')).toBeVisible();
});

test('the pet remembers real care and prioritizes a chosen outing on the next visit',async({page})=>{
  await page.goto(url);
  const room=await openCare(page);
  const outings=room.getByRole('region',{name:'和团团一起出门'});
  await expect(outings.getByRole('button').first()).toHaveText('一起去池塘');
  const before=await page.evaluate(()=>window.CoupleFit2D.getState().save);
  await outings.getByLabel('下次想先去哪儿').selectOption('kitchen-walk');
  await expect(outings.getByRole('button').first()).toHaveText('一起去池塘');
  expect(await page.evaluate(()=>window.CoupleFit2D.getState().save)).toEqual(before);

  await room.getByRole('button',{name:'喂一点点'}).click();
  await expect(room.getByText('团团低头吃了几口。')).toBeVisible();
  await page.reload();
  await openCare(page);
  await expect(room.getByText('上次的陪伴里，团团吃了几口。')).toBeVisible();
  await expect(outings.getByLabel('下次想先去哪儿')).toHaveValue('kitchen-walk');
  await expect(outings.getByRole('button').first()).toHaveText('一起去厨房');
});

test('another tab saving a memory updates both the open wish and its journal',async({page})=>{
  await page.addInitScript(()=>{
    const key='couplefit-island-memories-v1';
    if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({schemaVersion:1,revision:1,saved:['garden_beginning']}));
  });
  await page.goto(url);
  const room=await openCare(page);
  await room.getByText('团团的农场心愿',{exact:true}).click();
  const wish=room.locator('.pet-room-wishes article').filter({hasText:'种下一点期待'});
  await wish.getByRole('button',{name:'选这个心愿'}).click();
  await expect(wish.getByText('初次相伴 · 待收进手记')).toBeVisible();
  const openJournal=wish.getByRole('button',{name:'查看陪伴手记'});
  await openJournal.focus();

  const peer=await page.context().newPage();
  try {
    await peer.goto(url);
    await peer.evaluate(()=>{
      localStorage.setItem('couplefit-island-memories-v1',JSON.stringify({
        schemaVersion:1,revision:2,saved:['garden_beginning','first_hello']
      }));
    });
    await page.bringToFront();
    await page.evaluate(()=>window.dispatchEvent(new Event('focus')));
    await expect(wish.getByText('初次相伴 · 已收进手记')).toBeVisible();
    const journal=room.getByRole('region',{name:'小岛陪伴手记'});
    await expect(journal.getByText('你与团团有了第一次相伴，小岛添了一份温柔。')).toBeVisible();
    await expect(wish.getByRole('button',{name:'写进心愿册'})).toBeEnabled();
  } finally {
    await peer.close();
  }
});
