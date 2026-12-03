const {test,expect}=require('@playwright/test');
test.use({baseURL:'http://127.0.0.1:5173'});
async function selectPlot(page){
 await page.goto('/game/');
 await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D?.getState().player)).not.toBeNull();
 const point=await page.evaluate(()=>{const c=window.CoupleFit2D.game.scene.getScene('farm').cameras.main;return {x:504-c.scrollX,y:744-c.scrollY}});
 await page.mouse.click(point.x,point.y);
 await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.getState().selectedPlot)).toBe('tile-10-15');
}
test('a queued farm action can leave a furniture clearance margin safely',async({page})=>{
 await page.addInitScript(()=>localStorage.setItem('couplefit-building-v1',JSON.stringify({schemaVersion:1,revision:1,nextId:2,materials:{wood:8,stone:8},objects:[{id:'object-1',kind:'bench',tileId:'tile-10-15'}]})));
 await page.goto('/game/');await expect.poll(()=>page.evaluate(()=>Boolean(window.CoupleFit2D?.getState().player))).toBe(true);
 await page.evaluate(()=>{const s=window.CoupleFit2D.game.scene.getScene('farm');s.cameras.main.stopFollow();s.cameras.main.centerOn(408,900)});
 const screen=await page.evaluate(()=>{const c=window.CoupleFit2D.game.scene.getScene('farm').cameras.main;return{x:408-c.scrollX,y:840-c.scrollY}});
 await page.mouse.click(screen.x,screen.y);
 await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.getState().selectedPlot)).toBe('tile-8-17');
 const start=await page.evaluate(()=>{const s=window.CoupleFit2D.game.scene.getScene('farm');s.player.body.reset(455,744);const c=s.player.body.center;s.player.body.reset(s.player.x+455-c.x,s.player.y+744-c.y);return s.navigator.isWalkable(s.player.body.center)});
 expect(start).toBe(false);
 await page.locator('#till').click();
 await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.getState().pendingFarmAction?.type)).toBe('till');
 expect(await page.evaluate(()=>window.CoupleFit2D.getState().terrain.tiles)).not.toContain('tile-8-17');
 await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.getState().terrain.tiles),{timeout:15000}).toContain('tile-8-17');
 expect(await page.evaluate(()=>window.CoupleFit2D.getState().buildings.objects)).toHaveLength(1);
});
test('being near a farm stance inside a clearance margin does not start work in place',async({page})=>{
 await page.addInitScript(()=>localStorage.setItem('couplefit-building-v1',JSON.stringify({schemaVersion:1,revision:1,nextId:2,materials:{wood:8,stone:8},objects:[{id:'object-1',kind:'bench',tileId:'tile-10-15'}]})));
 await page.goto('/game/');await expect.poll(()=>page.evaluate(()=>Boolean(window.CoupleFit2D?.getState().player))).toBe(true);
 await page.evaluate(()=>{const s=window.CoupleFit2D.game.scene.getScene('farm');s.cameras.main.stopFollow();s.cameras.main.centerOn(408,800)});
 const screen=await page.evaluate(()=>{const c=window.CoupleFit2D.game.scene.getScene('farm').cameras.main;return{x:408-c.scrollX,y:744-c.scrollY}});
 await page.mouse.click(screen.x,screen.y);
 await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.getState().selectedPlot)).toBe('tile-8-15');
 await page.evaluate(()=>{const s=window.CoupleFit2D.game.scene.getScene('farm');s.player.body.reset(455,744);const c=s.player.body.center;s.player.body.reset(s.player.x+455-c.x,s.player.y+744-c.y)});
 await page.locator('#till').click();
 await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.getState().pendingFarmAction?.type)).toBe('till');
 expect(await page.evaluate(()=>Boolean(window.CoupleFit2D.game.scene.getScene('farm').actionSprite))).toBe(false);
 await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.getState().terrain.tiles),{timeout:15000}).toContain('tile-8-15');
});
test('tapping nearby and distant empty grass moves to the tapped point while selecting land',async({page})=>{
 await page.goto('/game/');
 await expect.poll(()=>page.evaluate(()=>Boolean(window.CoupleFit2D?.getState().player))).toBe(true);
 await page.evaluate(()=>{const s=window.CoupleFit2D.game.scene.getScene('farm');s.player.body.reset(440,744);s.player.setPosition(440,744);s.characterMotion.reset({x:440,y:744});s.cameras.main.stopFollow();s.cameras.main.centerOn(504,800)});
 for(const target of [{x:504,y:744,id:'tile-10-15'},{x:552,y:840,id:'tile-11-17'}]){
  const point=await page.evaluate(({x,y})=>{const c=window.CoupleFit2D.game.scene.getScene('farm').cameras.main;return {x:x-c.scrollX,y:y-c.scrollY}},target);
  await page.mouse.click(point.x,point.y);
  await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.getState().selectedPlot)).toBe(target.id);
  await expect.poll(()=>page.evaluate(({x,y})=>{const p=window.CoupleFit2D.getState().player;return Math.hypot(p.x-x,p.y-y)},target),{timeout:10000}).toBeLessThan(9);
 }
});
test('farm action walks to the selected land and executes on arrival',async({page})=>{
 await selectPlot(page);
 await page.locator('#till').click();
 await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.getState().pendingFarmAction?.type)).toBe('till');
 await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.getState().terrain.tiles),{timeout:10000}).toContain('tile-10-15');
 expect(await page.evaluate(()=>window.CoupleFit2D.getState().pendingFarmAction)).toBeNull();
});
test('manual movement cancels an action before arrival',async({page})=>{
 await selectPlot(page);await page.locator('#till').click();
 await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.getState().pendingFarmAction?.type)).toBe('till');
 await page.keyboard.down('ArrowRight');await page.waitForTimeout(150);await page.keyboard.up('ArrowRight');
 await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.getState().pendingFarmAction)).toBeNull();
 await expect(page.locator('#notice')).toContainText('已取消操作');
 await page.waitForTimeout(1200);
 expect(await page.evaluate(()=>window.CoupleFit2D.getState().terrain.tiles)).not.toContain('tile-10-15');
});
test('farm state is checked again when a queued action arrives',async({page})=>{
 await selectPlot(page);await page.locator('#till').click();
 await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.getState().pendingFarmAction?.type)).toBe('till');
 await page.evaluate(()=>localStorage.setItem('couplefit-farm-terrain-v1',JSON.stringify({schemaVersion:1,revision:1,tiles:['tile-10-15']})));
 await expect(page.locator('#notice')).toContainText('已经开垦',{timeout:10000});
 const stored=await page.evaluate(()=>JSON.parse(localStorage.getItem('couplefit-farm-terrain-v1')));
 expect(stored.revision).toBe(1);expect(stored.tiles).toEqual(['tile-10-15']);
});
test('repeated taps while approaching or animating do not replace or duplicate work',async({page})=>{
 await selectPlot(page);await page.locator('#till').click();
 await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.getState().pendingFarmAction?.type)).toBe('till');
 await page.locator('#plant').click();await expect(page.locator('#notice')).toContainText('请稍等');
 await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.game.scene.getScene('farm').actionSprite?.anims.currentAnim?.key),{timeout:10000,intervals:[50]}).toBe('farm-hoe');
 expect(await page.evaluate(()=>window.CoupleFit2D.getState().terrain.tiles)).not.toContain('tile-10-15');
 await page.locator('#plant').click();await expect(page.locator('#notice')).toContainText('请稍等');
 expect(await page.evaluate(()=>window.CoupleFit2D.getState().save.plots['tile-10-15'])).toBeUndefined();
 await expect.poll(()=>page.evaluate(()=>Boolean(window.CoupleFit2D.game.scene.getScene('farm').actionSprite))).toBe(false);
 await page.locator('#plant').click();await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.getState().save.plots['tile-10-15']?.crop)).toBe('carrot');
});

test('interrupting the hoe animation leaves terrain unchanged and restores the player',async({page})=>{
 await selectPlot(page);await page.locator('#till').click();
 await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.game.scene.getScene('farm').actionSprite?.anims.currentAnim?.key),{timeout:10000,intervals:[50]}).toBe('farm-hoe');
 expect(await page.evaluate(()=>window.CoupleFit2D.getState().terrain.tiles)).not.toContain('tile-10-15');
 await page.keyboard.down('ArrowRight');await page.waitForTimeout(150);await page.keyboard.up('ArrowRight');
 await expect(page.locator('#notice')).toContainText('已取消操作');await page.waitForTimeout(900);
 expect(await page.evaluate(()=>window.CoupleFit2D.getState().terrain.tiles)).not.toContain('tile-10-15');
 expect(await page.evaluate(()=>window.CoupleFit2D.game.scene.getScene('farm').player.visible)).toBe(true);
});
test('backgrounding during a farm action cancels it without changing the land',async({page})=>{
 await selectPlot(page);await page.locator('#till').click();
 await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.game.scene.getScene('farm').actionSprite?.anims.currentAnim?.key),{timeout:10000,intervals:[50]}).toBe('farm-hoe');
 await page.evaluate(()=>window.dispatchEvent(new Event('blur')));
 await page.waitForTimeout(900);
 expect(await page.evaluate(()=>window.CoupleFit2D.getState().terrain.tiles)).not.toContain('tile-10-15');
 expect(await page.evaluate(()=>window.CoupleFit2D.game.scene.getScene('farm').player.visible)).toBe(true);
});
test('opening pet care cancels planting before spending seeds',async({page})=>{
 await selectPlot(page);await page.locator('#till').click();
 await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.getState().terrain.tiles),{timeout:10000}).toContain('tile-10-15');
 await page.locator('#plant').click();await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.game.scene.getScene('farm').actionSprite?.anims.currentAnim?.key)).toBe('farm-plant');
 await page.locator('#pet-room').click();await page.waitForTimeout(900);
 const state=await page.evaluate(()=>window.CoupleFit2D.getState());expect(state.save.plots['tile-10-15']).toBeUndefined();expect(state.save.inventory.carrotSeed).toBe(6);
});
test('a changed terrain save is rechecked when the hoe animation completes',async({page})=>{
 await selectPlot(page);await page.locator('#till').click();
 await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.game.scene.getScene('farm').actionSprite?.anims.currentAnim?.key),{timeout:10000,intervals:[50]}).toBe('farm-hoe');
 await page.evaluate(()=>localStorage.setItem('couplefit-farm-terrain-v1',JSON.stringify({schemaVersion:1,revision:1,tiles:['tile-10-15']})));
 await expect(page.locator('#notice')).toContainText('农场已变化',{timeout:5000});
 expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('couplefit-farm-terrain-v1')).revision)).toBe(1);
});
test('watering animation is cancellable and applies water on completion',async({page})=>{
 await page.addInitScript(()=>{
  localStorage.setItem('couplefit-farm-terrain-v1',JSON.stringify({schemaVersion:1,revision:1,tiles:['tile-10-15']}));
  localStorage.setItem('couplefit-overworld-2d-v1',JSON.stringify({schemaVersion:1,revision:1,inventory:{carrotSeed:5,strawberrySeed:3,pumpkinSeed:2,carrot:0,strawberry:0,pumpkin:0},plots:{'tile-10-15':{crop:'carrot',watered:0}},pet:{affection:0,interactions:0,lastAction:null}}));
 });
 await selectPlot(page);await page.locator('#water').click();
 await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.game.scene.getScene('farm').actionSprite?.anims.currentAnim?.key),{timeout:10000,intervals:[50]}).toBe('farm-water');
 expect(await page.evaluate(()=>window.CoupleFit2D.getState().save.plots['tile-10-15'].watered)).toBe(0);
 await page.locator('#help').click();await page.waitForTimeout(900);
 expect(await page.evaluate(()=>window.CoupleFit2D.getState().save.plots['tile-10-15'].watered)).toBe(0);
 await page.locator('#close').click();await page.locator('#water').click();
 await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.getState().save.plots['tile-10-15'].wateredToday),{timeout:10000}).toBe(true);
});

test('walking plays frames and returns to idle with the last facing direction',async({page})=>{
 await page.goto('/game/');
 await expect.poll(()=>page.evaluate(()=>Boolean(window.CoupleFit2D?.game.scene.getScene('farm').player))).toBe(true);
 await page.keyboard.down('ArrowLeft');
 await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.game.scene.getScene('farm').walkSprite?.anims.currentAnim?.key)).toBe('walk-male');
 expect(await page.evaluate(()=>window.CoupleFit2D.game.scene.getScene('farm').walkSprite.flipX)).toBe(true);
 await page.keyboard.up('ArrowLeft');
 await expect.poll(()=>page.evaluate(()=>Boolean(window.CoupleFit2D.game.scene.getScene('farm').walkSprite))).toBe(false);
 expect(await page.evaluate(()=>{const p=window.CoupleFit2D.game.scene.getScene('farm').player;return p.visible&&p.flipX})).toBe(true);
});
test('harvest only commits after its animation and can be interrupted',async({page})=>{
 await page.addInitScript(()=>{
  localStorage.setItem('couplefit-farm-terrain-v1',JSON.stringify({schemaVersion:1,revision:1,tiles:['tile-10-15']}));
  localStorage.setItem('couplefit-overworld-2d-v1',JSON.stringify({schemaVersion:1,revision:1,inventory:{carrotSeed:5,strawberrySeed:3,pumpkinSeed:2,carrot:0,strawberry:0,pumpkin:0},plots:{'tile-10-15':{crop:'carrot',watered:2}},pet:{affection:0,interactions:0,lastAction:null}}));
 });
 await selectPlot(page);await page.locator('#harvest').click();
 await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.game.scene.getScene('farm').actionSprite?.anims.currentAnim?.key),{timeout:10000,intervals:[50]}).toBe('farm-harvest');
 expect(await page.evaluate(()=>window.CoupleFit2D.getState().save.inventory.carrot)).toBe(0);
 await page.locator('#help').click();await page.waitForTimeout(900);
 expect(await page.evaluate(()=>window.CoupleFit2D.getState().save.inventory.carrot)).toBe(0);
 await page.locator('#close').click();await page.locator('#harvest').click();
 await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.getState().save.inventory.carrot),{timeout:10000}).toBe(3);
});

test('a replacement crop is never watered by an older animation',async({page})=>{
 await page.addInitScript(()=>{
  localStorage.setItem('couplefit-farm-terrain-v1',JSON.stringify({schemaVersion:1,revision:1,tiles:['tile-10-15']}));
  localStorage.setItem('couplefit-overworld-2d-v1',JSON.stringify({schemaVersion:1,revision:1,inventory:{carrotSeed:5,strawberrySeed:3,pumpkinSeed:2,carrot:0,strawberry:0,pumpkin:0},plots:{'tile-10-15':{crop:'carrot',watered:0}},pet:{affection:0,interactions:0,lastAction:null}}));
 });
 await selectPlot(page);await page.locator('#water').click();
 await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.game.scene.getScene('farm').actionSprite?.anims.currentAnim?.key),{timeout:10000,intervals:[30]}).toBe('farm-water');
 await page.evaluate(()=>{const s=window.CoupleFit2D.getState().save;s.revision++;s.plots['tile-10-15']={crop:'pumpkin',watered:0,wateredToday:false};localStorage.setItem('couplefit-farm-calendar-v3',JSON.stringify(s))});
 await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.getState().save.plots['tile-10-15']?.crop)).toBe('pumpkin');
 expect(await page.evaluate(()=>window.CoupleFit2D.getState().save.plots['tile-10-15'].wateredToday)).toBe(false);
});

test('direction pad reports cancelling a queued farm action',async({page})=>{
 await selectPlot(page);
 await page.locator('#toggle-dpad').click();
 await page.locator('#till').click();
 await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.getState().pendingFarmAction?.type)).toBe('till');
 await page.locator('[data-dir="right"]').click();
 await expect(page.locator('#notice')).toContainText('已取消操作');
 expect(await page.evaluate(()=>window.CoupleFit2D.getState().pendingFarmAction)).toBeNull();
 expect(await page.evaluate(()=>window.CoupleFit2D.getState().terrain.tiles)).not.toContain('tile-10-15');
});

test('invalid remote actions explain the problem before the player walks to the land',async({page})=>{
 await selectPlot(page);
 const before=await page.evaluate(()=>window.CoupleFit2D.getState().save);
 await page.locator('#water').click();await expect(page.locator('#notice')).toContainText('先锄地');
 const state=await page.evaluate(()=>window.CoupleFit2D.getState());expect(state.pendingFarmAction).toBeNull();expect(state.destination).toBeNull();expect(state.save).toEqual(before);
});
