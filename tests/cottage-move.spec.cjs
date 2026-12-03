const {test,expect}=require('@playwright/test');
const {openGameMenuAction}=require('./helpers/game-world-point.cjs');
test.use({baseURL:'http://127.0.0.1:5173'});
const BUILDING_KEY='couplefit-building-v1';
const HEALTH_KEY='cf-management-v1|男方|2026-12-03';
const healthRecord=JSON.stringify({rule:1,answers:{nutrition:'met',activity:'partial',sleep:'review',adaptation:'met'}});
const anchor={x:2808,y:1224};

async function ready(page){
 await page.waitForFunction(()=>Boolean(window.CoupleFit2D?.getState().player),{},{timeout:30000});
}
async function openCottageMode(page){
 await openGameMenuAction(page,'toggle-build');
 await page.locator('#build-controls summary').filter({hasText:'主屋选址'}).click();
 await page.locator('#cottage-preview').click();
 await expect(page.locator('#cottage-preview')).toHaveAttribute('aria-pressed','true');
}
async function selectMapTile(page,point){
 // Exercise the scene's actual down/up handlers without screen-space camera
 // or responsive HUD coordinates changing which world tile is selected.
 await page.evaluate(({x,y})=>{
  const scene=window.CoupleFit2D.game.scene.getScene('farm');
  const pointer={id:91,x:40,y:40,worldX:x,worldY:y,isDown:true,event:{target:scene.game.canvas,type:'pointerdown'}};
  scene.input.emit('pointerdown',pointer);
  scene.input.emit('pointerup',{...pointer,isDown:false,event:{target:scene.game.canvas,type:'pointerup'}});
 },point);
 await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.getState().selectedPlot)).toBe(`tile-${Math.floor(point.x/48)}-${Math.floor(point.y/48)}`);
}
async function assertRelocatedWorld(page){
 const snapshot=await page.evaluate(({x,y})=>{
  const scene=window.CoupleFit2D.game.scene.getScene('farm');
  return {
   sprite:{x:scene.cottageSprite.x,y:scene.cottageSprite.y},
   blockers:scene.furniturePhysics.map(({zone})=>({x:zone.x,y:zone.y,width:zone.width,height:zone.height})),
   movedBlocked:!scene.navigator.isWalkable({x,y:y-13}),
   oldClear:scene.navigator.isWalkable({x:525,y:492}),
  };
 },anchor);
 expect(snapshot.sprite).toEqual(anchor);
 expect(snapshot.blockers).toContainEqual({x:anchor.x,y:anchor.y-13,width:300,height:38});
 expect(snapshot.blockers).not.toContainEqual({x:525,y:492,width:300,height:38});
 expect(snapshot.movedBlocked).toBe(true);
 expect(snapshot.oldClear).toBe(true);
 await page.evaluate(({x,y})=>{
  const scene=window.CoupleFit2D.game.scene.getScene('farm');
  // Check kitchen reach from 80px outside the relocated doorway. This remains
  // within its 115px interaction radius without triggering automatic entry.
  scene.player.setPosition(x,y+130);scene.player.body.reset(x,y+130);
 },anchor);
 await openGameMenuAction(page,'kitchen');
 await expect(page.locator('#dialog')).toBeVisible();
 await expect(page.locator('#dialog-title')).toHaveText('小屋厨房');
 await page.locator('#close').click();
 await page.evaluate(()=>{
  const scene=window.CoupleFit2D.game.scene.getScene('farm');
  scene.player.setPosition(525,555);scene.player.body.reset(525,555);
 });
 const menu=page.locator('.more-tools');
 if(!await menu.evaluate(element=>element.open))await menu.locator('summary').click();
 await expect(page.locator('#toggle-build')).toBeVisible();
 await expect(page.locator('#kitchen')).toBeHidden();
 await expect(page.locator('#kitchen')).toHaveAttribute('hidden','');
}

test('real cottage confirmation persists sprite, collisions, navigation and kitchen while preserving health',async({page})=>{
 await page.goto('/game/');await ready(page);
 await page.evaluate(({key,value})=>localStorage.setItem(key,value),{key:HEALTH_KEY,value:healthRecord});
 await openCottageMode(page);
 await selectMapTile(page,anchor);
 await expect(page.locator('#cottage-place')).toBeEnabled();
 await page.locator('#cottage-place').click();
 await expect.poll(()=>page.evaluate(key=>JSON.parse(localStorage.getItem(key))?.cottage,BUILDING_KEY)).toEqual(anchor);
 const saved=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),BUILDING_KEY);
 expect(saved.schemaVersion).toBe(6);
 expect(saved.materials).toEqual({wood:12,stone:8});
 await assertRelocatedWorld(page);
 expect(await page.evaluate(key=>localStorage.getItem(key),HEALTH_KEY)).toBe(healthRecord);
 await page.reload();await ready(page);
 await assertRelocatedWorld(page);
 expect(await page.evaluate(key=>localStorage.getItem(key),HEALTH_KEY)).toBe(healthRecord);
});

test('an actor occupying cottage land disables confirmation and does not save',async({page})=>{
 await page.goto('/game/');await ready(page);
 await openCottageMode(page);
 const before=await page.evaluate(key=>localStorage.getItem(key),BUILDING_KEY);
 await page.evaluate(({x,y})=>{
  const scene=window.CoupleFit2D.game.scene.getScene('farm');
  scene.player.setPosition(x,y-100);scene.player.body.reset(x,y-100);
 },anchor);
 await selectMapTile(page,anchor);
 await expect(page.locator('#cottage-place')).toBeVisible();
 await expect(page.locator('#cottage-place')).toBeDisabled();
 await expect(page.locator('#build-preview-info')).toContainText('重叠');
 expect(await page.evaluate(key=>localStorage.getItem(key),BUILDING_KEY)).toBe(before);
 expect(await page.evaluate(()=>{
  const scene=window.CoupleFit2D.game.scene.getScene('farm');return{x:scene.cottageSprite.x,y:scene.cottageSprite.y};
 })).toEqual({x:525,y:505});
});
