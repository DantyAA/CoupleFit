const {test,expect}=require('@playwright/test');
const {gameWorldPoint,readyGame}=require('./helpers/game-world-point.cjs');
test('cat steps safely out of a furniture clearance margin',async({page})=>{
 await page.addInitScript(()=>localStorage.setItem('couplefit-building-v1',JSON.stringify({schemaVersion:1,revision:1,nextId:2,materials:{wood:8,stone:8},objects:[{id:'object-1',kind:'bench',tileId:'tile-10-15'}]})));
 await page.goto('http://127.0.0.1:5173/game/');
 await readyGame(page);
 await page.evaluate(()=>{const s=window.CoupleFit2D.game.scene.getScene('farm');s.cat.setPosition(455,726);s.player.body.reset(350,744)});
 await expect.poll(()=>page.evaluate(()=>{const s=window.CoupleFit2D.game.scene.getScene('farm');return s.navigator.isWalkable({x:s.cat.x,y:s.cat.y+18})})).toBe(true);
 const state=await page.evaluate(()=>{const s=window.CoupleFit2D.game.scene.getScene('farm');return {catX:s.cat.x,objects:window.CoupleFit2D.getState().buildings.objects}});
 expect(state.catX).toBeLessThan(454);expect(state.objects).toHaveLength(1);
});
test('cat follows around a tree without walking through its collision area',async({page})=>{
 await page.goto('http://127.0.0.1:5173/game/');
 await readyGame(page);
 const result=await page.evaluate(()=>new Promise(resolve=>{
  const s=window.CoupleFit2D.game.scene.getScene('farm');
  s.cat.setPosition(800,732);s.player.setPosition(1050,750);s.player.body.reset(1050,750);const dx=1050-s.player.body.center.x,dy=750-s.player.body.center.y;s.player.setPosition(s.player.x+dx,s.player.y+dy);s.player.body.reset(s.player.x,s.player.y);
  const start={x:s.cat.x,y:s.cat.y+18},target={x:s.player.body.center.x,y:s.player.body.center.y};
  const blocked=!s.navigator.segmentClear(start,target);let previous=start,clear=true,maxTravel=0;
  // Check every frame until the cat gets near the player, even at low frame rates.
  const until=performance.now()+9000;
  function sample(){
   const current={x:s.cat.x,y:s.cat.y+18};
   clear&&=s.navigator.segmentClear(previous,current);
   maxTravel=Math.max(maxTravel,Math.hypot(current.x-start.x,current.y-start.y));
   previous=current;
   const endDistance=Math.hypot(current.x-target.x,current.y-target.y);
   if(clear && endDistance>=120 && performance.now()<until) requestAnimationFrame(sample);
   else resolve({start,target,blocked,clear,maxTravel,endDistance});
  }requestAnimationFrame(sample);
 }));
 expect(result.blocked).toBe(true);expect(result.clear).toBe(true);expect(result.maxTravel).toBeGreaterThan(80);expect(result.endDistance).toBeLessThan(120);
});

test('tapping the cat opens care without selecting land or changing the save',async({page})=>{
 await page.goto('http://127.0.0.1:5173/game/');
 await readyGame(page);
 const before=await page.evaluate(()=>({state:window.CoupleFit2D.getState().save,plot:window.CoupleFit2D.getState().selectedPlot}));
 async function currentCatPoint() {
  const cat = await page.evaluate(() => {
   const sprite = window.CoupleFit2D.game.scene.getScene('farm').cat;
   return {x:sprite.x,y:sprite.y};
  });
  return gameWorldPoint(page,cat.x,cat.y);
 }
 const mousePoint=await currentCatPoint();
 await page.mouse.click(mousePoint.x,mousePoint.y);
 await expect(page.locator('.pet-room')).toBeVisible();
 await page.locator('.pet-room-close').click();
 const touchPoint=await currentCatPoint();
 await page.touchscreen.tap(touchPoint.x,touchPoint.y);
 await expect(page.locator('.pet-room')).toBeVisible();
 const after=await page.evaluate(()=>({state:window.CoupleFit2D.getState().save,plot:window.CoupleFit2D.getState().selectedPlot}));
 expect(after).toEqual(before);
 await page.locator('.pet-room-close').click();await expect(page.locator('.pet-room')).toHaveCount(0);
});
