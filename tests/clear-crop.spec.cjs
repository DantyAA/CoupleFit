const {openGameMenuAction,openBuildCategory,clickGameWorld,readyGame}=require('./helpers/game-world-point.cjs');
const {test,expect}=require('@playwright/test');
test.use({baseURL:'http://127.0.0.1:5173'});
async function setup(page){
 await page.addInitScript(()=>{
  if(!localStorage.getItem('couplefit-farm-terrain-v1'))localStorage.setItem('couplefit-farm-terrain-v1',JSON.stringify({schemaVersion:1,revision:1,tiles:['tile-10-15']}));
  if(!localStorage.getItem('couplefit-farm-calendar-v2'))localStorage.setItem('couplefit-farm-calendar-v2',JSON.stringify({schemaVersion:2,revision:1,inventory:{carrotSeed:4,strawberrySeed:3,pumpkinSeed:2,carrot:0,strawberry:0,pumpkin:0},plots:{'tile-10-15':{crop:'carrot',watered:0,wateredToday:false}},pet:{affection:0,interactions:0,lastAction:null},calendar:{year:1,season:'spring',day:1}}));
 });
 await page.goto('/game/');await readyGame(page);
 await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
 await clickGameWorld(page,504,744);await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.getState().selectedPlot)).toBe('tile-10-15');
 await expect.poll(()=>page.evaluate(()=>{const p=window.CoupleFit2D.getState().player;return Math.min(Math.hypot(p.x-446,p.y-744),Math.hypot(p.x-562,p.y-744))}),{timeout:10000}).toBeLessThan(16);
 await openGameMenuAction(page,'toggle-build');await openBuildCategory(page,'整理土地');await expect(page.locator('#clear-crop')).toBeVisible();
}
test('clearing a crop requires confirmation and keeps cultivated land',async({page})=>{
 await setup(page);const before=await page.evaluate(()=>{const s=window.CoupleFit2D.getState();return {inventory:s.save.inventory,materials:s.buildings.materials,terrain:s.terrain.tiles}});page.once('dialog',dialog=>dialog.dismiss());await page.locator('#clear-crop').click();
 expect(await page.evaluate(()=>window.CoupleFit2D.getState().save.plots['tile-10-15'].crop)).toBe('carrot');
 expect(await page.evaluate(()=>{const s=window.CoupleFit2D.getState();return {inventory:s.save.inventory,materials:s.buildings.materials,terrain:s.terrain.tiles}})).toEqual(before);
 page.once('dialog',dialog=>dialog.accept());await page.locator('#clear-crop').click();
 await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.getState().save.plots['tile-10-15'])).toBeUndefined();
 expect(await page.evaluate(()=>window.CoupleFit2D.getState().terrain.tiles)).toContain('tile-10-15');
 expect(await page.evaluate(()=>{const s=window.CoupleFit2D.getState();return {inventory:s.save.inventory,materials:s.buildings.materials,terrain:s.terrain.tiles}})).toEqual(before);
 await expect(page.locator('#reclaim-soil')).toBeVisible();
 await page.reload();await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D?.getState().terrain?.tiles)).toContain('tile-10-15');
 expect(await page.evaluate(()=>window.CoupleFit2D.getState().save.plots['tile-10-15'])).toBeUndefined();
});
test('a farm change during clearing leaves the crop untouched',async({page})=>{
 await setup(page);page.once('dialog',dialog=>dialog.accept());await page.locator('#clear-crop').click();
 await expect.poll(()=>page.evaluate(()=>Boolean(window.CoupleFit2D.game.scene.getScene('farm').actionSprite)),{intervals:[30]}).toBe(true);
 await page.evaluate(()=>{const s=window.CoupleFit2D.getState().save;s.revision++;s.plots['tile-10-15'].wateredToday=true;localStorage.setItem('couplefit-farm-calendar-v3',JSON.stringify(s))});
 await expect.poll(()=>page.evaluate(()=>Boolean(window.CoupleFit2D.game.scene.getScene('farm').actionSprite))).toBe(false);
 expect(await page.evaluate(()=>window.CoupleFit2D.getState().save.plots['tile-10-15'].wateredToday)).toBe(true);
});
