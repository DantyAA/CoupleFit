const {test,expect}=require('@playwright/test');
const {readyGame}=require('./helpers/game-world-point.cjs');

test('a portrait stroke saves one free pet action and preserves keyboard care',async({page})=>{
  await page.goto('http://127.0.0.1:5173/game/');
  await readyGame(page);
  const before=await page.evaluate(()=>window.CoupleFit2D.getState().save);
  await page.locator('#pet-room').click();
  const portrait=page.getByRole('button',{name:'抚摸团团'});
  await portrait.scrollIntoViewIfNeeded();
  const bounds=await portrait.boundingBox();
  expect(bounds).not.toBeNull();
  const startX=bounds.x+bounds.width*0.25;
  const endX=bounds.x+bounds.width*0.75;
  const y=bounds.y+bounds.height*0.55;

  await page.mouse.move(startX,y);
  await page.mouse.down();
  await page.mouse.move(endX,y,{steps:6});
  await page.mouse.up();
  await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.getState().save.pet.interactions))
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
