const {test,expect}=require('@playwright/test');

test('cat blinks after settling and stops blinking while following',async({page})=>{
 await page.goto('http://127.0.0.1:5173/game/');await expect.poll(()=>page.evaluate(()=>Boolean(window.CoupleFit2D?.getState().player))).toBe(true);
 await page.evaluate(()=>{const s=window.CoupleFit2D.game.scene.getScene('farm');s.cat.setPosition(s.player.x,s.player.y+25);s.catNextBlink=0});
 await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.game.scene.getScene('farm').cat.anims.currentAnim?.key)).toBe('cat-idle-blink');
 await page.evaluate(()=>{const s=window.CoupleFit2D.game.scene.getScene('farm');s.player.setPosition(1000,1200);s.player.body.reset(1000,1200);s.cat.setPosition(800,1200)});
 await expect.poll(()=>page.evaluate(()=>{const s=window.CoupleFit2D.game.scene.getScene('farm');return !s.cat.anims.isPlaying&&Number(s.cat.frame.name)===0})).toBe(true);
});

test('reduced-motion setting suppresses map cat blink',async({page})=>{
 await page.emulateMedia({reducedMotion:'reduce'});await page.goto('http://127.0.0.1:5173/game/');
 await expect.poll(()=>page.evaluate(()=>Boolean(window.CoupleFit2D?.getState().player))).toBe(true);
 await page.evaluate(()=>{const s=window.CoupleFit2D.game.scene.getScene('farm');s.cat.setPosition(s.player.x,s.player.y+25);s.catNextBlink=0});
 await page.waitForTimeout(700);
 expect(await page.evaluate(()=>{const c=window.CoupleFit2D.game.scene.getScene('farm').cat;return {playing:c.anims.isPlaying,frame:Number(c.frame.name)}})).toEqual({playing:false,frame:0});
});
