const {test,expect}=require('@playwright/test');
const {readyGame}=require('./helpers/game-world-point.cjs');

test('a portrait stroke saves one free pet action and preserves keyboard care',async({page})=>{
  await page.goto(process.env.CF_GAME_TEST_URL||'http://127.0.0.1:5173/game/');
  await readyGame(page);
  const before=await page.evaluate(()=>window.CoupleFit2D.getState().save);
  await page.locator('#pet-room').click();
  const portrait=page.getByRole('button',{name:'抚摸团团'});
  await portrait.scrollIntoViewIfNeeded();
  const bounds=await portrait.boundingBox();
  const cat=await portrait.locator('.pet-room-cat-sprite').boundingBox();
  expect(bounds).not.toBeNull();
  expect(cat).not.toBeNull();
  const startX=cat.x+cat.width*0.25;
  const endX=cat.x+cat.width*0.75;
  const y=cat.y+cat.height*0.55;

  await page.mouse.move(startX,y);
  await page.mouse.down();
  await page.mouse.move(endX,y,{steps:6});
  await page.mouse.up();
  await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.getState().save.pet.interactions))
    .toBe(before.pet.interactions+1);

  const backgroundX=(bounds.x+cat.x)/2;
  expect(backgroundX).toBeLessThan(cat.x);
  await page.mouse.move(backgroundX,y);
  await page.mouse.down();
  await page.mouse.move(endX,y,{steps:6});
  await page.mouse.up();
  expect(await page.evaluate(()=>window.CoupleFit2D.getState().save.pet.interactions))
    .toBe(before.pet.interactions+1);

  const pointer={pointerId:19,pointerType:'touch',isPrimary:true,button:0,clientX:startX,clientY:y};
  await portrait.dispatchEvent('pointerdown',pointer);
  await portrait.dispatchEvent('pointermove',{...pointer,clientY:y+65});
  await portrait.dispatchEvent('pointercancel',pointer);
  await portrait.dispatchEvent('click',{detail:1});
  expect(await page.evaluate(()=>window.CoupleFit2D.getState().save.pet.interactions))
    .toBe(before.pet.interactions+1);

  await portrait.focus();
  await portrait.evaluate(node=>node.blur());
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button',{name:'关闭宠物照护'})).toBeFocused();

  await portrait.focus();
  await page.keyboard.press('Enter');
  await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.getState().save.pet.interactions))
    .toBe(before.pet.interactions+2);
  expect(await page.evaluate(()=>window.CoupleFit2D.getState().save.inventory)).toEqual(before.inventory);
});
