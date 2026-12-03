const {test,expect}=require('@playwright/test');
const {readyGame}=require('./helpers/game-world-point.cjs');

const gameUrl=process.env.CF_GAME_TEST_URL || 'http://127.0.0.1:5173/game/';
const listPhotos=page=>page.evaluate(async()=>{
  const {createIslandAlbum}=await import('/game/island-album.mjs');
  return (await createIslandAlbum().list()).length;
});

test('a saved gift can be kept in a voluntary portrait without spending again',async({page})=>{
  await page.addInitScript(()=>{
    if (localStorage.getItem('couplefit-farm-calendar-v2')) return;
    localStorage.setItem('couplefit-farm-calendar-v2',JSON.stringify({
      schemaVersion:2,revision:1,inventory:{carrotSeed:4,strawberrySeed:3,pumpkinSeed:2,carrot:1,strawberry:0,pumpkin:0},
      plots:{},pet:{affection:0,interactions:0,lastAction:null},calendar:{year:1,season:'spring',day:1}
    }));
  });
  await page.goto(gameUrl);
  await readyGame(page);
  await page.locator('#pet-room').click();
  await page.getByLabel('选择农场礼物').selectOption('carrot');
  await page.getByRole('button',{name:'送收获礼物'}).click();
  await expect(page.locator('.pet-room-placed-gift')).toBeVisible();
  const afterGift=await page.evaluate(()=>window.CoupleFit2D.getState().save);
  expect(afterGift.inventory.carrot).toBe(0);

  const photo=page.getByRole('region',{name:'团团留影'});
  await photo.getByRole('button',{name:'给团团留影'}).click();
  const image=photo.getByRole('img',{name:'团团的小屋留影'});
  await expect(image).toBeVisible();
  await expect.poll(()=>image.evaluate(img=>img.naturalWidth)).toBe(720);
  expect(await listPhotos(page)).toBe(0);
  const save=photo.getByRole('button',{name:'收入本机相册'});
  await save.click();
  await expect(photo.getByRole('status')).toHaveText('已收入本机相册。');
  await expect(save).toBeDisabled();
  expect(await listPhotos(page)).toBe(1);
  expect(await page.evaluate(()=>window.CoupleFit2D.getState().save)).toEqual(afterGift);
  await page.reload();
  await readyGame(page);
  expect(await listPhotos(page)).toBe(1);
});

test('a journal guide leads to a real free interaction and a saved keepsake',async({page})=>{
  await page.goto(gameUrl);
  await readyGame(page);
  await page.locator('#pet-room').click();
  const journal=page.getByRole('region',{name:'小岛陪伴手记'});
  const record=journal.getByRole('button',{name:'保存这个瞬间：初次相伴'});
  await expect(record).toBeDisabled();
  const before=await page.evaluate(()=>window.CoupleFit2D.getState().save);
  await journal.getByRole('button',{name:'摸摸团团'}).click();
  await expect(record).toBeEnabled();
  await record.click();
  await expect(journal.getByText('你与团团有了第一次相伴，小岛添了一份温柔。')).toBeVisible();
  const after=await page.evaluate(()=>window.CoupleFit2D.getState().save);
  expect(after.pet.interactions).toBe(before.pet.interactions+1);
  expect(after.inventory).toEqual(before.inventory);

  await page.reload();
  await readyGame(page);
  await page.locator('#pet-room').click();
  await expect(journal.getByText('你与团团有了第一次相伴，小岛添了一份温柔。')).toBeVisible();
});
