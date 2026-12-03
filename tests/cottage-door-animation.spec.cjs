const {test,expect}=require('@playwright/test');
const {readyGame,clickGameWorld}=require('./helpers/game-world-point.cjs');
const {readyInterior}=require('./helpers/interior-world-point.cjs');
const gameUrl=process.env.CF_GAME_TEST_URL||'http://127.0.0.1:5173/game/';
const key='couplefit-building-v1';
async function raw(page){return page.evaluate(key=>localStorage.getItem(key),key);}
async function stage(page){
 const geometry=await page.evaluate(async()=>{
  const scene=window.CoupleFit2D.game.scene.getScene('farm'),{cottageDoorBounds}=await import('/game/cottage-door-animation.mjs');
  const sprite=scene.cottageSprite,layout={sprite:{x:sprite.x,y:sprite.y,width:sprite.displayWidth,height:sprite.displayHeight}},door=cottageDoorBounds(layout),kitchen={x:sprite.x,y:sprite.y+50};
  scene.player.setPosition(kitchen.x,kitchen.y+100);scene.player.body.reset(kitchen.x,kitchen.y+100);scene.cameras.main.stopFollow();scene.cameras.main.centerOn(kitchen.x,kitchen.y+150);
  return {door,kitchen};
 });
 await page.waitForTimeout(100);return geometry;
}
async function clickPaintedDoor(page,geometry){await clickGameWorld(page,geometry.door.x+geometry.door.width/2,geometry.door.y+geometry.door.height*.6);}
async function freezeOpening(page){
 await page.waitForFunction(()=>{
  const scene=window.CoupleFit2D?.game.scene.getScene('farm');if(!scene?.cottageDoorAnimation.isPlaying())return false;
  const leaf=scene.children.list.find(child=>child.texture?.key.includes('-panel-'));
  const originalWidth=150*scene.cottageSprite.displayWidth/1536;
  if(!leaf?.visible||leaf.displayWidth>=originalWidth*.85||leaf.displayWidth<=originalWidth*.2)return false;
  scene.tweens.pauseAll();return true;
 },{},{timeout:15000});
 return page.evaluate(()=>{
  const scene=window.CoupleFit2D.game.scene.getScene('farm'),leaf=scene.children.list.find(child=>child.texture?.key.includes('-panel-')),opening=scene.children.list.find(child=>child.texture?.key.endsWith('-opening'));
  return {playing:scene.cottageDoorAnimation.isPlaying(),leaf:{x:leaf.x,y:leaf.y,width:leaf.displayWidth,height:leaf.displayHeight,visible:leaf.visible},openingVisible:opening?.visible,foot:scene.player.y,house:{x:scene.cottageSprite.x,y:scene.cottageSprite.y,texture:scene.cottageSprite.texture.key}};
 });
}
async function resume(page){await page.evaluate(()=>{window.CoupleFit2D.game.scene.getScene('farm').tweens.resumeAll();});}

test('clicking the painted door walks to its threshold and visibly opens the leaf before entry',async({page})=>{
 await page.goto(gameUrl);await readyGame(page);const before=await raw(page),geometry=await stage(page);
 await clickPaintedDoor(page,geometry);const frame=await freezeOpening(page);
 expect(frame.playing).toBe(true);expect(frame.leaf.visible).toBe(true);expect(frame.openingVisible).toBe(true);
 expect(frame.leaf.width).toBeLessThan(geometry.door.width*.85);expect(frame.leaf.width).toBeGreaterThan(geometry.door.width*.2);
 expect(frame.leaf.x).toBeCloseTo(geometry.door.x,3);expect(frame.leaf.y).toBeCloseTo(geometry.door.y+geometry.door.height,3);expect(frame.foot).toBeLessThanOrEqual(558);
 await expect(page.locator('.cottage-ui')).toHaveCount(0);expect(await raw(page)).toBe(before);
 // Keep the real input framing above; recenter the paused scene only for a
 // clear visual artifact, so the transient starting hint cannot cover the leaf.
 await page.evaluate(()=>{const s=window.CoupleFit2D.game.scene.getScene('farm');s.cameras.main.centerOn(s.cottageSprite.x,s.cottageSprite.y);});
 await page.waitForTimeout(50);
 await page.screenshot({path:test.info().outputPath('cottage-door-opening.png')});
 await resume(page);await readyInterior(page);await expect(page.locator('.cottage-ui')).toHaveAttribute('data-editing','false');expect(await raw(page)).toBe(before);
});

test('initial standing near the cottage does not open a door or create an inventory save',async({page})=>{
 await page.goto(gameUrl);await readyGame(page);const before=await raw(page);
 await expect(page.locator('.cottage-ui')).toHaveCount(0);
 await page.waitForTimeout(900);
 expect(await page.evaluate(()=>window.CoupleFit2D.game.scene.getScene('farm').cottageDoorAnimation.isPlaying())).toBe(false);
 await expect(page.locator('.cottage-ui')).toHaveCount(0);expect(await raw(page)).toBe(before);
});

for(const interruption of ['blur','hidden document']){
 test(`${interruption} cancels opening and walking away rearms the actual painted door`,async({page})=>{
  await page.goto(gameUrl);await readyGame(page);const before=await raw(page),geometry=await stage(page);
  await clickPaintedDoor(page,geometry);await freezeOpening(page);
  await page.evaluate(interruption=>{
   if(interruption==='blur')window.dispatchEvent(new Event('blur'));
   else{Object.defineProperty(document,'hidden',{configurable:true,value:true});document.dispatchEvent(new Event('visibilitychange'));delete document.hidden;document.dispatchEvent(new Event('visibilitychange'));}
  },interruption);
  expect(await page.evaluate(()=>window.CoupleFit2D.game.scene.getScene('farm').cottageDoorAnimation.isPlaying())).toBe(false);
  expect(await page.evaluate(()=>window.CoupleFit2D.game.scene.getScene('farm').children.list.filter(child=>child.texture?.key.includes('-panel-')||child.texture?.key.endsWith('-opening')).length)).toBe(0);
  await resume(page);await page.waitForTimeout(600);await expect(page.locator('.cottage-ui')).toHaveCount(0);expect(await raw(page)).toBe(before);
  const again=await stage(page);await clickPaintedDoor(page,again);await readyInterior(page);await expect(page.locator('.cottage-ui')).toHaveAttribute('data-editing','false');expect(await raw(page)).toBe(before);
 });
}

test('relocated winter cottage uses the live door geometry and retains its exact inventory',async({page})=>{
 await page.addInitScript(()=>{
  localStorage.setItem('couplefit-building-v1',JSON.stringify({schemaVersion:6,revision:4,nextId:1,materials:{wood:12,stone:8},objects:[],resourceReadyDays:{},resourceLastDay:0,trees:[],originalTrees:{version:1,removed:[]},removedOriginalTiles:[],cottage:{x:2808,y:1222}}));
  localStorage.setItem('couplefit-farm-calendar-v2',JSON.stringify({schemaVersion:2,revision:0,inventory:{carrotSeed:6,strawberrySeed:3,pumpkinSeed:2,carrot:0,strawberry:0,pumpkin:0},plots:{},pet:{affection:0,interactions:0,lastAction:null},calendar:{year:1,season:'winter',day:1}}));
 });
 await page.goto(gameUrl);await readyGame(page);const before=await raw(page),geometry=await stage(page);
 await clickPaintedDoor(page,geometry);const frame=await freezeOpening(page);
 expect(frame.house).toEqual({x:2808,y:1222,texture:'cottage-winter'});expect(frame.leaf.x).toBeCloseTo(geometry.door.x,3);expect(frame.leaf.y).toBeCloseTo(geometry.door.y+geometry.door.height,3);
 expect(frame.foot).toBeLessThanOrEqual(geometry.kitchen.y+3);await resume(page);await readyInterior(page);await expect(page.locator('.cottage-ui')).toHaveAttribute('data-editing','false');expect(await raw(page)).toBe(before);
});
