const {test,expect}=require('@playwright/test');
const {readyGame,clickGameWorld}=require('./helpers/game-world-point.cjs');
const gameUrl=process.env.CF_GAME_TEST_URL||'http://127.0.0.1:5173/game/';
const key='couplefit-building-v1',lockName='couplefit.local-farm.write.v1',homeId='main-cottage';
const healthKey='synthetic-interior-health-sentinel',healthValue='synthetic unrelated health record';
const shade=page=>page.locator('.interior-room-shade');
const craft=(page,kind)=>page.locator(`[data-interior-craft="${kind}"]`);
const tile=(page,x,y)=>page.locator(`[data-interior-cell="${x},${y}"]`);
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
 const door=await page.evaluate(async()=>{const s=window.CoupleFit2D.game.scene.getScene('farm'),x=s.cottageSprite.x,y=s.cottageSprite.y+50,{cottageDoorBounds}=await import('/game/cottage-door-animation.mjs');s.player.setPosition(x,y+100);s.player.body.reset(x,y+100);s.cameras.main.stopFollow();s.cameras.main.centerOn(x,y+150);const d=cottageDoorBounds({sprite:{x,y:s.cottageSprite.y,width:s.cottageSprite.displayWidth,height:s.cottageSprite.displayHeight}});return {x:d.x+d.width/2,y:d.y+d.height*.6}});
 // Arm outside the threshold and let the camera transform settle, then enter
 // using the real map pointer/navigation flow rather than a scripted UI button.
 await page.waitForTimeout(100);await clickGameWorld(page,door.x,door.y);
 await expect(shade(page)).toBeVisible({timeout:15000});
 await expect(page.locator('.interior-room')).toHaveAttribute('data-mode','visit');
 await expect(page.getByRole('dialog',{name:'我们的主屋',exact:true})).toBeVisible();
 await expect(page.locator('.interior-room-tools')).toBeHidden();
}
async function open(page){
 await visit(page);await page.getByRole('button',{name:'开始装修',exact:true}).click();
 await expect(page.locator('.interior-room')).toHaveAttribute('data-mode','edit');
 await expect(page.getByRole('dialog',{name:'住所装修',exact:true})).toBeVisible();
 await page.locator('.interior-craft summary').click();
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
 await page.locator('[data-interior-kind="bench"]').click();await tile(page,1,1).click();
 const previewRaw=await raw(page);await expect(page.locator('#interior-place')).toBeEnabled();
 expect(await raw(page)).toBe(previewRaw); // preview is not a resource transaction
 await page.locator('#interior-place').click();await roomRevision(page,2);
 s=await saved(page);expect(s.interiors[homeId].furniture).toEqual([{id:'interior-1',kind:'bench',x:1,y:1,rotation:0}]);expect(s.interiors[homeId].inventory.bench).toBe(0);
 await page.locator('#interior-room-title').scrollIntoViewIfNeeded();
 await page.screenshot({path:test.info().outputPath('interior-room-placed.png')});
 await page.locator('[data-interior-item="interior-1"]').click();await page.locator('#interior-move').click();await tile(page,4,2).click();await page.locator('#interior-place').click();await roomRevision(page,3);
 expect((await saved(page)).interiors[homeId].furniture[0]).toMatchObject({x:4,y:2});
 await page.locator('[data-interior-item="interior-1"]').click();await page.locator('#interior-rotate').click();await roomRevision(page,4);
 expect((await saved(page)).interiors[homeId].furniture[0].rotation).toBe(90);
 await page.locator('[data-interior-item="interior-1"]').click();await page.locator('#interior-reclaim').click();await roomRevision(page,5);
 await page.locator('.interior-finishes summary').click();
 await page.locator('[data-interior-wall="sage"]').click();await roomRevision(page,6);
 await page.locator('[data-interior-floor="maple"]').click();await roomRevision(page,7);
 s=await saved(page);expect(s.materials).toEqual({wood:56,stone:40});expect(s.revision).toBe(7);
 expect(s.interiors[homeId]).toMatchObject({wallFinish:'sage',floorFinish:'maple',inventory:{bench:1},furniture:[]});
 const finalRaw=await raw(page);await page.reload();await readyGame(page);await open(page);
 expect(await raw(page)).toBe(finalRaw);await expect(page.locator('[data-interior-kind="bench"]')).toContainText('1');
 expect(await page.evaluate(key=>localStorage.getItem(key),healthKey)).toBe(healthValue);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await page.locator('#interior-room-title').scrollIntoViewIfNeeded();
 await page.screenshot({path:test.info().outputPath('interior-room-decoration.png')});
});

test('doorway placement is visibly rejected and previews never consume inventory',async({page})=>{
 await setup(page);await craft(page,'bench').click();await roomRevision(page,1);const before=await raw(page);
 await page.locator('[data-interior-kind="bench"]').click();await tile(page,5,7).click();
 await expect(page.locator('#interior-place')).toBeDisabled();await expect(page.locator('#interior-preview-info')).toContainText(/门|DOORWAY/);
 expect(await raw(page)).toBe(before);
 await tile(page,1,1).click();await expect(page.locator('#interior-place')).toBeEnabled();
 await page.getByRole('button',{name:'走出屋子',exact:true}).click();await expect(shade(page)).toHaveCount(0);expect(await raw(page)).toBe(before);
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
  expect(await raw(page)).toBe(before);await page.getByRole('button',{name:'走出屋子',exact:true}).click();
  await holder.evaluate(()=>window.release());await holder.evaluate(name=>navigator.locks.request(name,()=>{}),lockName);
  await expect(shade(page)).toHaveCount(0);expect(await raw(page)).toBe(before);expect((await saved(page)).schemaVersion).toBe(1);
 }finally{await holder.evaluate(()=>window.release?.()).catch(()=>{});await holder.close()}
});

test('automatic doorway entry explores around furniture and returns to the farm without reopening',async({page})=>{
 await setup(page);await craft(page,'bench').click();await roomRevision(page,1);
 await page.locator('[data-interior-kind="bench"]').click();await tile(page,4,4).click();await page.locator('#interior-place').click();await roomRevision(page,2);
 await page.getByRole('button',{name:'完成装修，回到屋内',exact:true}).click();
 await expect(page.locator('.interior-room')).toHaveAttribute('data-mode','visit');await expect(page.locator('.interior-room-tools')).toBeHidden();
 await page.evaluate(()=>{window.interiorWalkSamples=[];window.interiorWalkTimer=setInterval(()=>{const v=document.querySelector('.interior-visitor');if(v)window.interiorWalkSamples.push({x:Number(v.dataset.x),y:Number(v.dataset.y),moving:v.dataset.moving,frame:v.dataset.frame})},20)});
 try{
  await tile(page,4,2).click();
  await expect(page.locator('.interior-visitor-sprite')).toBeVisible();
  await expect(page.locator('.interior-visitor img')).toBeHidden();
  await expect.poll(()=>page.locator('.interior-visitor').evaluate(v=>Math.hypot(Number(v.dataset.x)-4,Number(v.dataset.y)-2)),{timeout:12000}).toBeLessThan(.02);
  await expect(page.locator('.interior-visitor')).toHaveAttribute('data-moving','false');
  const samples=await page.evaluate(()=>window.interiorWalkSamples);expect(samples.length).toBeGreaterThan(5);
  expect(new Set(samples.filter(p=>p.moving==='true').map(p=>p.frame)).size).toBeGreaterThan(1);
  expect(samples.some(p=>Math.round(p.y)===4&&[4,5].includes(Math.round(p.x)))).toBe(false);
  await page.locator('#interior-room-title').scrollIntoViewIfNeeded();
  await page.screenshot({path:test.info().outputPath('interior-room-visit.png')});
 }finally{await page.evaluate(()=>clearInterval(window.interiorWalkTimer))}
 await page.getByRole('button',{name:'开始装修',exact:true}).click();if(!await page.locator('.interior-craft').evaluate(node=>node.open))await page.locator('.interior-craft summary').click();await craft(page,'chair').click();await roomRevision(page,3);
 const before=await raw(page);await page.locator('[data-interior-kind="chair"]').click();await tile(page,4,2).click();await expect(page.locator('#interior-place')).toBeDisabled();expect(await raw(page)).toBe(before);
 await page.getByRole('button',{name:'完成装修，回到屋内',exact:true}).click();
 await tile(page,5,7).click();await expect(shade(page)).toHaveCount(0,{timeout:12000});
 await page.waitForTimeout(200);await expect(shade(page)).toHaveCount(0);expect(await raw(page)).toBe(before);
});
