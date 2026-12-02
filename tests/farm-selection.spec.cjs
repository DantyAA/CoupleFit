const {test,expect}=require('@playwright/test');
test.use({baseURL:'http://127.0.0.1:5173'});
test('successful till plays the hoe frames and restores the character',async({page})=>{
 await page.goto('/game/');await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D?.getState().player)).not.toBeNull();
 const point=await page.evaluate(()=>{const s=window.CoupleFit2D.game.scene.getScene('farm'),c=s.cameras.main;return{x:504-c.scrollX,y:744-c.scrollY}});
 await page.mouse.click(point.x,point.y);
 await expect.poll(()=>page.evaluate(()=>{const p=window.CoupleFit2D.getState().player;return Math.hypot(p.x-504,p.y-744)}),{timeout:10000}).toBeLessThan(90);
 await page.locator('#till').click();
 await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.game.scene.getScene('farm').actionSprite?.anims.currentAnim?.key)).toBe('farm-hoe');
 await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.game.scene.getScene('farm').player.visible)).toBe(true);
});
test('selecting a plot targets that plot and shows its current growth',async({page})=>{
 await page.goto('/game/');await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D?.getState().player)).not.toBeNull();
 await expect.poll(()=>page.evaluate(()=>{const s=window.CoupleFit2D.game.scene.getScene('farm');return Math.abs((s.cameras.main.scrollX+s.cameras.main.width/2)-s.player.x)})).toBeLessThan(3);
 const point=await page.evaluate(()=>{const s=window.CoupleFit2D.game.scene.getScene('farm'),c=s.cameras.main;return{x:504-c.scrollX,y:744-c.scrollY}});
 await page.mouse.click(point.x,point.y);await expect(page.locator('#plot-info')).toContainText('草地 · 可以锄地');
 await expect.poll(()=>page.evaluate(()=>{const p=window.CoupleFit2D.getState().player;return Math.hypot(p.x-504,p.y-744)}),{timeout:10000}).toBeLessThan(90);
 await page.locator('#till').click();await expect.poll(()=>page.evaluate(()=>Boolean(window.CoupleFit2D.game.scene.getScene('farm').actionSprite))).toBe(false);await expect(page.locator('#plot-info')).toContainText('已开垦');await page.locator('#plant').click();
 await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.game.scene.getScene('farm').actionSprite?.anims.currentAnim?.key)).toBe('farm-plant');
 await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.getState().save.plots['tile-10-15']?.crop)).toBe('carrot');
});
test('opening pet care stops movement in the background',async({page})=>{
 await page.goto('/game/');await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D?.getState().player)).not.toBeNull();
 await page.evaluate(()=>window.CoupleFit2D.moveTo(1200,600));await page.waitForTimeout(300);await page.locator('#pet-room').click();
 const start=await page.evaluate(()=>window.CoupleFit2D.getState().player);await page.waitForTimeout(800);const end=await page.evaluate(()=>window.CoupleFit2D.getState().player);
 expect(Math.hypot(end.x-start.x,end.y-start.y)).toBeLessThan(5);
 await expect(page.getByRole('region',{name:'农场陪伴提示'})).toBeVisible();
});
test('playing with the pet costs no crops and is saved',async({page})=>{
 await page.goto('/game/');await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D?.getState().player)).not.toBeNull();
 const before=await page.evaluate(()=>window.CoupleFit2D.getState().save.inventory);
 await page.locator('#pet-room').click();await page.getByRole('button',{name:'陪团团玩'}).click();
 await expect(page.getByText('你陪团团玩了一会儿。')).toBeVisible();
 expect(await page.evaluate(()=>window.CoupleFit2D.getState().save.inventory)).toEqual(before);
 await page.reload();await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D?.getState().save.pet.lastAction)).toBe('play');
});
test('cat close-up has a blink animation and respects reduced motion',async({page})=>{
 await page.goto('/game/');await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D?.getState().player)).not.toBeNull();await page.locator('#pet-room').click();
 const sprite=page.getByRole('img',{name:'银渐层团团的近景'});await expect(sprite).toBeVisible();
 expect(await sprite.evaluate(el=>getComputedStyle(el).animationName)).toBe('cat-blink');
 const positions=await sprite.evaluate(el=>{const a=el.getAnimations()[0];a.pause();a.currentTime=0;const start=getComputedStyle(el).backgroundPositionX;a.currentTime=4650;return[start,getComputedStyle(el).backgroundPositionX]});
 expect(positions[0]).not.toBe(positions[1]);await page.emulateMedia({reducedMotion:'reduce'});expect(await sprite.evaluate(el=>getComputedStyle(el).animationName)).toBe('none');
 await page.getByRole('button',{name:'抚摸团团'}).click();await expect(page.getByRole('status').filter({hasText:'团团收到了你的温柔抚摸'})).toBeVisible();expect(await sprite.evaluate(el=>getComputedStyle(el).animationName)).toBe('none');
});
test('farm actions move a player standing on the plot to its side before working',async({page})=>{
 await page.goto('/game/');await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D?.getState().player)).not.toBeNull();
 const point=await page.evaluate(()=>{const c=window.CoupleFit2D.game.scene.getScene('farm').cameras.main;return{x:504-c.scrollX,y:744-c.scrollY}});
 await page.mouse.click(point.x,point.y);
 await page.evaluate(()=>{const s=window.CoupleFit2D.game.scene.getScene('farm');s.player.body.reset(504,744)});
 await page.locator('#till').click();
 expect(await page.evaluate(()=>window.CoupleFit2D.getState().terrain.tiles)).not.toContain('tile-10-15');
 await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.getState().terrain.tiles),{timeout:10000}).toContain('tile-10-15');
 const player=await page.evaluate(()=>window.CoupleFit2D.getState().player);
 expect(Math.abs(player.x-504)).toBeGreaterThan(40);expect(Math.abs(player.y-744)).toBeLessThan(16);
});
