const {test,expect}=require('@playwright/test');
test.use({baseURL:'http://127.0.0.1:5173'});
test('the player routes around a placed bench and cannot walk through its footprint',async({page})=>{
 await page.addInitScript(()=>localStorage.setItem('couplefit-building-v1',JSON.stringify({schemaVersion:1,revision:1,nextId:2,materials:{wood:8,stone:8},objects:[{id:'object-1',kind:'bench',tileId:'tile-10-15'}]})));
 await page.goto('/game/');await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D?.getState().player)).not.toBeNull();
 await page.evaluate(()=>window.CoupleFit2D.game.scene.getScene('farm').player.body.reset(420,744));
 await page.waitForTimeout(100);
 const setup=await page.evaluate(()=>{const s=window.CoupleFit2D.game.scene.getScene('farm');return {direct:s.navigator.segmentClear({x:420,y:744},{x:600,y:744}),accepted:window.CoupleFit2D.moveTo(600,744)}});
 expect(setup.direct).toBe(false);expect(setup.accepted).toBe(true);
 const samples=[];await expect.poll(async()=>{const p=await page.evaluate(()=>{const s=window.CoupleFit2D.game.scene.getScene('farm');return {x:s.player.body.center.x,y:s.player.body.center.y,active:!!window.CoupleFit2D.getState().destination}});samples.push(p);return p.active},{timeout:15000,intervals:[100]}).toBe(false);
 const end=await page.evaluate(()=>window.CoupleFit2D.getState().player);expect(Math.hypot(end.x-600,end.y-744)).toBeLessThan(16);
 expect(samples.length).toBeGreaterThan(2);
 expect(samples.some(p=>p.x>=454&&p.x<=554&&p.y>=715&&p.y<=773)).toBe(false);
});
test('manual movement is stopped by the bench physics body',async({page})=>{
 await page.addInitScript(()=>localStorage.setItem('couplefit-building-v1',JSON.stringify({schemaVersion:1,revision:1,nextId:2,materials:{wood:8,stone:8},objects:[{id:'object-1',kind:'bench',tileId:'tile-10-15'}]})));
 await page.goto('/game/');await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D?.getState().player)).not.toBeNull();
 await page.evaluate(()=>window.CoupleFit2D.game.scene.getScene('farm').player.body.reset(420,744));await page.waitForTimeout(100);
 await page.keyboard.down('ArrowRight');await page.waitForTimeout(1200);await page.keyboard.up('ArrowRight');
 const player=await page.evaluate(()=>window.CoupleFit2D.getState().player);
 expect(player.x).toBeGreaterThan(430);expect(player.x).toBeLessThan(475);
});
