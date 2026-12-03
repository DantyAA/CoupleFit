const {test,expect}=require('@playwright/test');
const {readyGame,clickGameWorld}=require('./helpers/game-world-point.cjs');
const {readyInterior,clickInteriorCell,expectInteriorClosed}=require('./helpers/interior-world-point.cjs');
const gameUrl=process.env.CF_GAME_TEST_URL||'http://127.0.0.1:5173/game/';
const key='couplefit-building-v1',lockName='couplefit.local-farm.write.v1',homeId='main-cottage';
const healthKey='synthetic-interior-health-sentinel',healthValue='synthetic unrelated health record';
const shade=page=>page.locator('.cottage-ui');
async function panel(page,name){const tab=page.locator(`[data-interior-tab="${name}"]`);if(await tab.getAttribute('aria-expanded')!=='true')await tab.click();}
const craft=(page,kind)=>({click:async()=>{await panel(page,'craft');await page.locator(`[data-interior-craft="${kind}"]`).click();}});
async function choose(page,kind){await panel(page,'inventory');await page.locator(`[data-interior-kind="${kind}"]`).click();}
const tile=(page,x,y)=>({click:()=>clickInteriorCell(page,x,y)});
const saved=page=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)),key);
const raw=page=>page.evaluate(key=>localStorage.getItem(key),key);
async function setup(page){
 await page.addInitScript(({key,healthKey,healthValue})=>{
  if(!localStorage.getItem('synthetic-interior-seeded')){
   localStorage.setItem(key,JSON.stringify({schemaVersion:1,revision:0,nextId:1,materials:{wood:60,stone:40},objects:[],resourceReadyDays:{},resourceLastDay:0}));
   localStorage.setItem(healthKey,healthValue);localStorage.setItem('synthetic-interior-seeded','1');
  }
 },{key,healthKey,healthValue});
 await page.goto(gameUrl);await readyGame(page);await open(page);
}
async function visit(page){
 await expectInteriorClosed(page);
 const door=await page.evaluate(async()=>{const s=window.CoupleFit2D.game.scene.getScene('farm'),x=s.cottageSprite.x,y=s.cottageSprite.y+50,{cottageDoorBounds}=await import('/game/cottage-door-animation.mjs');s.player.setPosition(x,y+100);s.player.body.reset(x,y+100);s.cameras.main.stopFollow();s.cameras.main.centerOn(x,y+150);const d=cottageDoorBounds({sprite:{x,y:s.cottageSprite.y,width:s.cottageSprite.displayWidth,height:s.cottageSprite.displayHeight}});return {x:d.x+d.width/2,y:d.y+d.height*.6}});
 // Arm outside the threshold and let the camera transform settle, then enter
 // using the real map pointer/navigation flow rather than a scripted UI button.
 await page.waitForTimeout(100);await clickGameWorld(page,door.x,door.y);
 await expect(shade(page)).toBeVisible({timeout:15000});
 await readyInterior(page);await expect(page.locator('.cottage-ui')).toHaveAttribute('data-editing','false');
 await expect(page.locator('#interior-drawer')).toBeHidden();
 expect(await page.evaluate(()=>window.CoupleFit2D.game.scene.isSleeping('farm'))).toBe(true);
}
async function open(page){
 await visit(page);await page.locator('#interior-edit').click();
 await expect(page.locator('.cottage-ui')).toHaveAttribute('data-editing','true');
 await expect(page.locator('#interior-drawer')).toBeVisible();
 if(test.info().title.startsWith('room crafting'))await page.screenshot({path:test.info().outputPath('interior-edit-collapsed.png')});
 await panel(page,'craft');
}
async function roomRevision(page,revision){await expect.poll(async()=>(await saved(page)).interiors?.[homeId]?.revision).toBe(revision);}
async function auxiliary(context){
 // Same origin and real storage/locks; no second Phaser renderer or account.
 const holder=await context.newPage();const url=new URL('/__interior-test-fixture__',gameUrl).href;
 await holder.route(url,route=>route.fulfill({contentType:'text/html',body:'<!doctype html><title>Synthetic interior test helper</title>'}));
 await holder.goto(url);return holder;
}

test('room crafting and decoration persist together, conserve furniture and survive reload',async({page})=>{
 test.setTimeout(60000); // Multiple real room entries and seven sequential UI writes.
 await setup(page);await craft(page,'bench').click();await roomRevision(page,1);
 let s=await saved(page);expect(s.schemaVersion).toBe(7);expect(s.materials).toEqual({wood:56,stone:40});expect(s.interiors[homeId].inventory.bench).toBe(1);
 await panel(page,'inventory');await page.screenshot({path:test.info().outputPath('interior-inventory-drawer.png')});
 await choose(page,'bench');await tile(page,1,1).click();
 const previewRaw=await raw(page);await expect(page.locator('#interior-place')).toBeEnabled();
 expect(await raw(page)).toBe(previewRaw); // preview is not a resource transaction
 await page.locator('#interior-place').click();await roomRevision(page,2);
 s=await saved(page);expect(s.interiors[homeId].furniture).toEqual([{id:'interior-1',kind:'bench',x:1,y:1,rotation:0}]);expect(s.interiors[homeId].inventory.bench).toBe(0);
 await page.locator('.cottage-ui-title').scrollIntoViewIfNeeded();
 await page.screenshot({path:test.info().outputPath('interior-room-placed.png')});
 await clickInteriorCell(page,1,1);await page.locator('#interior-move').click();await tile(page,4,2).click();await page.locator('#interior-place').click();await roomRevision(page,3);
 expect((await saved(page)).interiors[homeId].furniture[0]).toMatchObject({x:4,y:2});
 await clickInteriorCell(page,4,2);await page.locator('#interior-rotate').click();await roomRevision(page,4);
 expect((await saved(page)).interiors[homeId].furniture[0].rotation).toBe(90);
 await clickInteriorCell(page,4,2);await page.locator('#interior-reclaim').click();await roomRevision(page,5);
 await panel(page,'finishes');
 await page.locator('[data-interior-wall="sage"]').click();await roomRevision(page,6);
 await page.locator('[data-interior-floor="maple"]').click();await roomRevision(page,7);
 s=await saved(page);expect(s.materials).toEqual({wood:56,stone:40});expect(s.revision).toBe(7);
 expect(s.interiors[homeId]).toMatchObject({wallFinish:'sage',floorFinish:'maple',inventory:{bench:1},furniture:[]});
 const finalRaw=await raw(page);await page.reload();await readyGame(page);await open(page);
 expect(await raw(page)).toBe(finalRaw);await panel(page,'inventory');await expect(page.locator('[data-interior-kind="bench"]')).toContainText('1');
 expect(await page.evaluate(key=>localStorage.getItem(key),healthKey)).toBe(healthValue);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await page.locator('.cottage-ui-title').scrollIntoViewIfNeeded();
 await page.screenshot({path:test.info().outputPath('interior-room-decoration.png')});
});

test('doorway placement is visibly rejected and previews never consume inventory',async({page})=>{
 await setup(page);await craft(page,'bench').click();await roomRevision(page,1);const before=await raw(page);
 await choose(page,'bench');await tile(page,5,7).click();
 await expect(page.locator('#interior-place')).toBeDisabled();await expect(page.locator('#interior-preview-info')).toContainText(/门|入口|DOORWAY/);
 expect(await raw(page)).toBe(before);
 await tile(page,1,1).click();await expect(page.locator('#interior-place')).toBeEnabled();
 await page.locator('#interior-exit').click();await expect(shade(page)).toHaveCount(0);expect(await raw(page)).toBe(before);
 await open(page);expect((await saved(page)).interiors[homeId].inventory.bench).toBe(1);
});

test('another tab changing the room closes the editor and cancels queued stale crafting',async({page,context})=>{
 await setup(page);const other=await auxiliary(context);
 try{
  await other.evaluate(name=>{
   window.remoteReady=false;window.remoteWritten=false;
   navigator.locks.request(name,async()=>{
    window.remoteReady=true;await new Promise(resolve=>window.remoteGo=resolve);
    const {createBuildingStore}=await import('/game/building-store.mjs');
    const store=createBuildingStore({supportsCottageLayout:true,supportsInteriorLayout:true}),s=store.load();
    store.commit({type:'craftInterior',homeId:'main-cottage',kind:'chair',quantity:1},{expectedRevision:s.revision,expectedInteriorRevision:0});
    window.remoteWritten=true;await new Promise(resolve=>window.remoteRelease=resolve);
   });
  },lockName);
  await expect.poll(()=>other.evaluate(()=>window.remoteReady)).toBe(true);await page.bringToFront();
  await craft(page,'chair').click();
  await expect.poll(()=>page.evaluate(async name=>(await navigator.locks.query()).pending.some(lock=>lock.name===name),lockName),{timeout:15000}).toBe(true);
  await other.evaluate(()=>window.remoteGo());await expect.poll(()=>other.evaluate(()=>window.remoteWritten)).toBe(true);
  const newest=await raw(page);await expect(shade(page)).toHaveCount(0);
  await expect(page.locator('#notice')).toContainText('本机其他页面的更改已更新');
  await other.evaluate(()=>window.remoteRelease());await other.evaluate(name=>navigator.locks.request(name,()=>{}),lockName);
  expect(await raw(page)).toBe(newest);
  const s=await saved(page);expect(s.materials).toEqual({wood:58,stone:40});expect(s.interiors[homeId].inventory.chair).toBe(1);expect(s.revision).toBe(1);
 }finally{await other.evaluate(()=>{window.remoteGo?.();window.remoteRelease?.()}).catch(()=>{});await other.close()}
});

test('closing decoration while a real farm lock is held cancels the queued craft completely',async({page,context})=>{
 await setup(page);test.skip(!await page.evaluate(()=>typeof navigator.locks?.request==='function'),'Web Locks unavailable');
 const holder=await auxiliary(context);
 try{
  await holder.evaluate(name=>{window.acquired=false;navigator.locks.request(name,async()=>{window.acquired=true;await new Promise(resolve=>window.release=resolve)})},lockName);
  await expect.poll(()=>holder.evaluate(()=>window.acquired)).toBe(true);await page.bringToFront();
  const before=await raw(page);await craft(page,'chair').click();
  await expect.poll(()=>page.evaluate(async name=>(await navigator.locks.query()).pending.some(lock=>lock.name===name),lockName),{timeout:15000}).toBe(true);
  expect(await raw(page)).toBe(before);await page.locator('#interior-exit').click();
  await holder.evaluate(()=>window.release());await holder.evaluate(name=>navigator.locks.request(name,()=>{}),lockName);
  await expect(shade(page)).toHaveCount(0);expect(await raw(page)).toBe(before);expect((await saved(page)).schemaVersion).toBe(1);
 }finally{await holder.evaluate(()=>window.release?.()).catch(()=>{});await holder.close()}
});

test('automatic doorway entry explores around furniture and returns to the farm without reopening',async({page})=>{
 await setup(page);await craft(page,'bench').click();await roomRevision(page,1);
 await choose(page,'bench');await tile(page,4,4).click();await page.locator('#interior-place').click();await roomRevision(page,2);
 await page.locator('#interior-edit').click();
 await expect(page.locator('.cottage-ui')).toHaveAttribute('data-editing','false');await expect(page.locator('#interior-drawer')).toBeHidden();
 const body=await page.evaluate(()=>{const s=window.CoupleFit2D.game.scene.getScene('cottage-interior'),b=s.player.body;return {width:b.width,height:b.height,dx:b.center.x-s.player.x,dy:b.center.y-s.player.y}});
 expect(Math.abs(body.width-18)).toBeLessThanOrEqual(1);expect(Math.abs(body.height-12)).toBeLessThanOrEqual(1);expect(Math.abs(body.dx)).toBeLessThanOrEqual(1);expect(Math.abs(body.dy)).toBeLessThanOrEqual(1);
 await page.evaluate(()=>{window.interiorWalkSamples=[];window.interiorWalkTimer=setInterval(()=>{const s=window.CoupleFit2D.game.scene.getScene('cottage-interior');if(s?.player)window.interiorWalkSamples.push({x:s.player.x,y:s.player.y,moving:s.player.anims.isPlaying,frame:s.player.frame.name,texture:s.player.texture.key,bodyWidth:s.player.body.width,bodyHeight:s.player.body.height,dx:s.player.body.center.x-s.player.x,dy:s.player.body.center.y-s.player.y})},20)});
 try{
  await tile(page,4,2).click();
  await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.game.scene.getScene('cottage-interior').player.anims.isPlaying)).toBe(true);
  await expect.poll(()=>page.evaluate(()=>{const s=window.CoupleFit2D.game.scene.getScene('cottage-interior'),p=s.pointForCell(4,2);return Math.hypot(s.player.x-p.x,s.player.y-p.y)}),{timeout:12000}).toBeLessThan(3);
  await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.game.scene.getScene('cottage-interior').player.anims.isPlaying)).toBe(false);
  const samples=await page.evaluate(()=>window.interiorWalkSamples);expect(samples.length).toBeGreaterThan(5);
  expect(new Set(samples.filter(p=>p.moving).map(p=>p.frame)).size).toBeGreaterThan(1);
  const moving=samples.filter(p=>p.moving);expect(moving.length).toBeGreaterThan(2);for(const p of moving){expect(Math.abs(p.bodyWidth-18)).toBeLessThanOrEqual(1);expect(Math.abs(p.bodyHeight-12)).toBeLessThanOrEqual(1);expect(Math.abs(p.dx)).toBeLessThanOrEqual(1);expect(Math.abs(p.dy)).toBeLessThanOrEqual(1);}
  // Real physics foot centers must never cross the 2x1 solid bench footprint.
  const bounds=await page.evaluate(()=>{const s=window.CoupleFit2D.game.scene.getScene('cottage-interior'),a=s.pointForCell(4,4),b=s.pointForCell(5,4);return {left:a.x-32,right:b.x+32,top:a.y-24,bottom:a.y+24}});
  expect(samples.some(p=>p.x>bounds.left&&p.x<bounds.right&&p.y>bounds.top&&p.y<bounds.bottom)).toBe(false);
  await page.screenshot({path:test.info().outputPath('interior-room-visit.png')});
 }finally{await page.evaluate(()=>clearInterval(window.interiorWalkTimer))}
 await page.locator('#interior-edit').click();await panel(page,'craft');await craft(page,'chair').click();await roomRevision(page,3);
 const before=await raw(page);await choose(page,'chair');await tile(page,4,2).click();await expect(page.locator('#interior-place')).toBeDisabled();expect(await raw(page)).toBe(before);
 await page.locator('#interior-edit').click();
 await tile(page,5,7).click();await expect(shade(page)).toHaveCount(0,{timeout:12000});await expectInteriorClosed(page);
 await page.waitForTimeout(200);await expect(shade(page)).toHaveCount(0);expect(await raw(page)).toBe(before);
});


test('the same page can leave, reenter, walk and decorate the reused cottage scene',async({page})=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await setup(page);await craft(page,'chair').click();await roomRevision(page,1);const before=await raw(page);
 await page.locator('#interior-exit').click();await expectInteriorClosed(page);expect(await raw(page)).toBe(before);
 await visit(page);expect(await raw(page)).toBe(before);
 await clickInteriorCell(page,4,5);
 await expect.poll(()=>page.evaluate(()=>{const s=window.CoupleFit2D.game.scene.getScene('cottage-interior'),p=s.pointForCell(4,5);return Math.hypot(s.player.x-p.x,s.player.y-p.y)}),{timeout:12000}).toBeLessThan(3);
 await page.locator('#interior-edit').click();await panel(page,'craft');
 await craft(page,'chair').click();await roomRevision(page,2);
 await choose(page,'chair');await clickInteriorCell(page,3,5);await page.locator('#interior-place').click();await roomRevision(page,3);
 const s=await saved(page);expect(s.materials).toEqual({wood:56,stone:40});expect(s.interiors[homeId].inventory.chair).toBe(1);expect(s.interiors[homeId].furniture).toEqual([{id:'interior-1',kind:'chair',x:3,y:5,rotation:0}]);
 expect(errors).toEqual([]);const after=await raw(page);await page.locator('#interior-exit').click();await expectInteriorClosed(page);expect(await raw(page)).toBe(after);
});

test('the room camera can be dragged independently before tapping to walk',async({page})=>{
 await setup(page);await page.locator('#interior-edit').click();const before=await raw(page);
 const state=await page.evaluate(()=>{const s=window.CoupleFit2D.game.scene.getScene('cottage-interior'),c=s.cameras.main;let start=null;for(let y=innerHeight*.55;y<innerHeight-140&&!start;y+=25)for(let x=50;x<innerWidth-100;x+=25)if(document.elementFromPoint(x,y)?.tagName==='CANVAS'){start={x,y};break;}return {start,x:s.player.x,y:s.player.y,scrollX:c.scrollX,scrollY:c.scrollY,follows:Boolean(c._follow)}});
 expect(state.start).toBeTruthy();
 await page.mouse.move(state.start.x,state.start.y);await page.mouse.down();await page.mouse.move(state.start.x+90,state.start.y+80,{steps:10});await page.mouse.up();
 await expect.poll(()=>page.evaluate(old=>{const c=window.CoupleFit2D.game.scene.getScene('cottage-interior').cameras.main;return Math.hypot(c.scrollX-old.scrollX,c.scrollY-old.scrollY)},state)).toBeGreaterThan(30);
 const actor=await page.evaluate(()=>{const s=window.CoupleFit2D.game.scene.getScene('cottage-interior');return {x:s.player.x,y:s.player.y}});
 expect(Math.hypot(actor.x-state.x,actor.y-state.y)).toBeLessThan(1);expect(await raw(page)).toBe(before);expect(await page.evaluate(()=>Boolean(window.CoupleFit2D.game.scene.getScene('cottage-interior').cameras.main._follow))).toBe(false);
 await clickInteriorCell(page,3,3);
 await expect.poll(()=>page.evaluate(()=>{const s=window.CoupleFit2D.game.scene.getScene('cottage-interior'),p=s.pointForCell(3,3);return Math.hypot(s.player.x-p.x,s.player.y-p.y)}),{timeout:12000}).toBeLessThan(3);
 expect(await raw(page)).toBe(before);expect(await page.evaluate(()=>Boolean(window.CoupleFit2D.game.scene.getScene('cottage-interior').cameras.main._follow))).toBe(false);
 await expect(page.locator('#interior-follow')).toBeVisible();await page.locator('#interior-follow').click();await expect.poll(()=>page.evaluate(()=>Boolean(window.CoupleFit2D.game.scene.getScene('cottage-interior').cameras.main._follow))).toBe(true);await expect(page.locator('#interior-follow')).toBeHidden();expect(await raw(page)).toBe(before);
});
