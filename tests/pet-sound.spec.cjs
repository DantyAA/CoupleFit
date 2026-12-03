const {test,expect}=require('@playwright/test');
const {readyGame}=require('./helpers/game-world-point.cjs');

test('a pet purr plays only on request and stops when care closes',async({page})=>{
  await page.addInitScript(()=>{
    const NativeAudio=window.Audio;
    window.petAudioTest={created:0,started:0,element:null};
    window.Audio=function(...args){
      const audio=new NativeAudio(...args);
      window.petAudioTest.created++;
      window.petAudioTest.element=audio;
      audio.addEventListener('playing',()=>window.petAudioTest.started++);
      return audio;
    };
  });
  await page.goto('http://127.0.0.1:5173/game/');
  await readyGame(page);
  await page.locator('#pet-room').click();
  const room=page.getByRole('dialog',{name:'和团团待一会儿'});
  const before=await page.evaluate(()=>window.CoupleFit2D.getState().save);
  expect(await page.evaluate(()=>window.petAudioTest.created)).toBe(0);

  await room.getByRole('button',{name:'听团团打呼噜'}).click();
  await expect.poll(()=>page.evaluate(()=>window.petAudioTest.started)).toBe(1);
  await room.getByRole('button',{name:'关闭宠物照护'}).click();
  await expect(room).toHaveCount(0);
  expect(await page.evaluate(()=>{
    const {element}=window.petAudioTest;
    return element.paused && element.currentTime===0;
  })).toBe(true);
  expect(await page.evaluate(()=>window.CoupleFit2D.getState().save)).toEqual(before);
});
