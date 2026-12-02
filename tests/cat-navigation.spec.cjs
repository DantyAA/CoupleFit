const {test,expect}=require('@playwright/test');
test('cat follows around a tree without walking through its collision area',async({page})=>{
 await page.goto('http://127.0.0.1:5173/game/');
 await expect.poll(()=>page.evaluate(()=>Boolean(window.CoupleFit2D?.getState().player))).toBe(true);
 const result=await page.evaluate(()=>new Promise(resolve=>{
  const s=window.CoupleFit2D.game.scene.getScene('farm');
  s.cat.setPosition(800,732);s.player.setPosition(1050,750);s.player.body.reset(1050,750);const dx=1050-s.player.body.center.x,dy=750-s.player.body.center.y;s.player.setPosition(s.player.x+dx,s.player.y+dy);s.player.body.reset(s.player.x,s.player.y);
  const start={x:s.cat.x,y:s.cat.y+18},target={x:s.player.body.center.x,y:s.player.body.center.y};
  const blocked=!s.navigator.segmentClear(start,target);let previous=start,clear=true,maxTravel=0;const until=performance.now()+4500;
  function sample(){const current={x:s.cat.x,y:s.cat.y+18};clear&&=s.navigator.segmentClear(previous,current);maxTravel=Math.max(maxTravel,Math.hypot(current.x-start.x,current.y-start.y));previous=current;
   if(performance.now()<until)requestAnimationFrame(sample);else resolve({start,target,blocked,clear,maxTravel,endDistance:Math.hypot(current.x-target.x,current.y-target.y)});
  }requestAnimationFrame(sample);
 }));
 expect(result.blocked).toBe(true);expect(result.clear).toBe(true);expect(result.maxTravel).toBeGreaterThan(80);expect(result.endDistance).toBeLessThan(120);
});
