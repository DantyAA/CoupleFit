const {openGameMenuAction}=require('./helpers/game-world-point.cjs');
const {test,expect}=require('@playwright/test');
test.use({baseURL:'http://127.0.0.1:5173'});
test('a player in a furniture clearance margin can click a safe route out',async({page})=>{
 await page.addInitScript(()=>localStorage.setItem('couplefit-building-v1',JSON.stringify({schemaVersion:1,revision:1,nextId:2,materials:{wood:8,stone:8},objects:[{id:'object-1',kind:'bench',tileId:'tile-10-15'}]})));
 await page.goto('/game/');await expect.poll(()=>page.evaluate(()=>Boolean(window.CoupleFit2D?.getState().player))).toBe(true);
 const setup=await page.evaluate(()=>{
  const s=window.CoupleFit2D.game.scene.getScene('farm');
  s.player.body.reset(455,744);
  const center=s.player.body.center,dx=455-center.x,dy=744-center.y;
  s.player.body.reset(s.player.x+dx,s.player.y+dy);
  const before={x:s.player.body.center.x,y:s.player.body.center.y};
  return {before,walkable:s.navigator.isWalkable(before),accepted:window.CoupleFit2D.moveTo(s.player.x-100,s.player.y)};
 });
 expect(setup.walkable).toBe(false);expect(setup.accepted).toBe(true);
 await expect.poll(()=>page.evaluate(()=>{const s=window.CoupleFit2D.game.scene.getScene('farm');return s.navigator.isWalkable(s.player.body.center)}),{timeout:10000}).toBe(true);
 await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.getState().destination),{timeout:10000}).toBeNull();
 expect(await page.evaluate(()=>window.CoupleFit2D.getState().buildings.objects)).toHaveLength(1);
});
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
test('placing furniture cannot cover either companion or cat',async({page})=>{
 await page.goto('/game/');await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D?.getState().player)).not.toBeNull();
 const point=await page.evaluate(()=>{const c=window.CoupleFit2D.game.scene.getScene('farm').cameras.main;return{x:504-c.scrollX,y:744-c.scrollY}});await page.mouse.click(point.x,point.y);
 await expect.poll(()=>page.evaluate(()=>{const p=window.CoupleFit2D.getState().player;return Math.hypot(p.x-504,p.y-744)}),{timeout:10000}).toBeLessThan(90);
 await openGameMenuAction(page,'toggle-build');
 for(const actor of ['partner','cat']){
  await page.evaluate(actor=>{const s=window.CoupleFit2D.game.scene.getScene('farm');s.partner.setPosition(800,800);s.cat.setPosition(800,800);s[actor].setPosition(504,724);document.querySelector('#build-place').click()},actor);
  await expect(page.locator('#notice')).toContainText('离开家具位置');
  expect(await page.evaluate(()=>window.CoupleFit2D.getState().buildings.objects.length)).toBe(0);
 }
 expect(await page.evaluate(()=>window.CoupleFit2D.getState().buildings.materials.wood)).toBe(12);
});
test('companion follows around a bench without crossing its footprint',async({page})=>{
 await page.addInitScript(()=>localStorage.setItem('couplefit-building-v1',JSON.stringify({schemaVersion:1,revision:1,nextId:2,materials:{wood:8,stone:8},objects:[{id:'object-1',kind:'bench',tileId:'tile-10-15'}]})));
 await page.goto('/game/');await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D?.getState().player)).not.toBeNull();
 await page.evaluate(()=>{const s=window.CoupleFit2D.game.scene.getScene('farm');s.partner.setPosition(420,724);s.player.body.reset(600,744)});
 const samples=[];await expect.poll(async()=>{const p=await page.evaluate(()=>{const s=window.CoupleFit2D.game.scene.getScene('farm');return{x:s.partner.x,y:s.partner.y+20}});samples.push(p);return Math.hypot(p.x-600,p.y-744)},{timeout:12000,intervals:[100]}).toBeLessThan(115);
 expect(samples.length).toBeGreaterThan(2);expect(samples.some(p=>p.x>=454&&p.x<=554&&p.y>=715&&p.y<=773)).toBe(false);
});
