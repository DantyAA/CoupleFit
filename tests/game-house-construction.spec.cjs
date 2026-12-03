const {test,expect}=require('@playwright/test');
const {readyGame,clickGameWorld,openGameMenuAction}=require('./helpers/game-world-point.cjs');
const {readyInterior}=require('./helpers/interior-world-point.cjs');
const modules=Promise.all([import('../game/interior-layout.mjs'),import('../game/interior-kitchen-stations.mjs'),import('../game/farm-calendar-store.mjs')]);
const gameUrl=process.env.CF_GAME_TEST_URL||'http://127.0.0.1:5173/game/',buildingKey='couplefit-building-v1',healthKey='synthetic-house-health-sentinel',homeId='main-cottage';
const blueprint=page=>page.locator('.house-blueprint');
const saved=page=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)),buildingKey);
const raw=page=>page.evaluate(key=>localStorage.getItem(key),buildingKey);
async function setup(page,{relocated=false,edgeFurniture=false}={}){
 const [layout,stations,farm]=await modules,room=stations.upgradeInteriorKitchenStations(layout.createInteriorLayout({homeId}));
 room.furniture=edgeFurniture?[{id:'interior-1',kind:'bed',x:8,y:5,rotation:0}]:[{id:'interior-1',kind:'chair',x:1,y:1,rotation:0},{id:'interior-2',kind:'kitchen_sink',x:3,y:1,rotation:0}];room.nextId=room.furniture.length+1;
 expect(layout.validateInteriorLayout(room).ok).toBe(true);
 const building={schemaVersion:7,revision:0,nextId:1,materials:{wood:60,stone:40},objects:[],resourceReadyDays:{},resourceLastDay:0,trees:[],originalTrees:{version:1,removed:[]},removedOriginalTiles:[],cottage:relocated?{x:2808,y:1500}:{x:525,y:505},interiors:{[homeId]:room}};
 const store=farm.createFarmCalendarStore({storage:{getItem:()=>null,setItem(){}},supportsCooperativeKitchen:true}),farmSave=store.load();farmSave.kitchen={schemaVersion:1,revision:3,nextId:1,members:['local-editor'],items:[],jobs:[]};
 const errors=[];page.on('pageerror',error=>errors.push(error.message));
 await page.addInitScript(({building,farmSave,farmKey,buildingKey,healthKey})=>{if(localStorage.getItem('synthetic-house-seeded'))return;localStorage.setItem(buildingKey,JSON.stringify(building));localStorage.setItem(farmKey,JSON.stringify(farmSave));localStorage.setItem(healthKey,'synthetic unrelated health record');localStorage.setItem('synthetic-house-seeded','1');},{building,farmSave,farmKey:farm.FARM_CALENDAR_SAVE_KEY,buildingKey,healthKey});
 await page.goto(gameUrl);await readyGame(page);return {room,errors,farmKey:farm.FARM_CALENDAR_SAVE_KEY,kitchen:farmSave.kitchen};
}
async function openBlueprint(page){
 await openGameMenuAction(page,'toggle-build');const category=page.locator('#build-controls details').filter({has:page.locator('summary',{hasText:'主屋营造'})});if(!await category.evaluate(node=>node.open))await category.locator('summary').click();await page.locator('#house-design').click();await expect(blueprint(page)).toBeVisible();await expect(blueprint(page)).toHaveAttribute('aria-busy','false');
}
async function closeBlueprint(page){await blueprint(page).getByRole('button',{name:'关闭房屋建造图纸'}).click();await expect(blueprint(page)).toHaveCount(0);}
async function cottage(page){return page.evaluate(()=>{const s=window.CoupleFit2D.game.scene.getScene('farm').cottageSprite;return {x:s.x,y:s.y,width:s.displayWidth,height:s.displayHeight,texture:s.texture.key};});}

test('a reviewed palette change charges real materials and persists the rendered house after reload',async({page},info)=>{
 const {errors}=await setup(page),before=await raw(page),original=await cottage(page);await openBlueprint(page);
 await page.locator('[data-house-roof="sage"]').click();await page.locator('[data-house-wall="blush"]').click();expect(await raw(page)).toBe(before);
 await expect(page.locator('[data-house-total]')).toContainText('木材 5 · 石材 3');await expect(page.locator('[data-house-build]')).toBeEnabled();await page.screenshot({path:info.outputPath('house-palette-review.png')});
 await page.locator('[data-house-build]').click();await expect.poll(async()=>(await saved(page)).schemaVersion).toBe(8);
 const state=await saved(page);expect(state.materials).toEqual({wood:55,stone:37});expect(state.houseDesign).toEqual({schemaVersion:1,width:10,depth:8,roof:'sage',wall:'blush'});expect(state.interiors[homeId].width).toBe(10);expect(state.interiors[homeId].height).toBe(8);
 await closeBlueprint(page);await expect.poll(async()=>(await cottage(page)).texture).not.toBe(original.texture);const rendered=await cottage(page);await page.reload();await readyGame(page);expect(await cottage(page)).toEqual(rendered);expect((await saved(page)).houseDesign).toEqual(state.houseDesign);expect(await page.evaluate(key=>localStorage.getItem(key),healthKey)).toBe('synthetic unrelated health record');expect(errors).toEqual([]);
});

test('a clear relocated house expands its exterior and actual room while preserving furniture and kitchen',async({page})=>{
 test.setTimeout(60000);const {room,errors,farmKey,kitchen}=await setup(page,{relocated:true});
 // The restored player stands just below the old doorway, inside the enlarged
 // entrance clearance. A genuinely clear construction fixture parks all three
 // synthetic actors on walkable ground away from the proposed house footprint.
 const clearActors=await page.evaluate(()=>{const s=window.CoupleFit2D.game.scene.getScene('farm');s.player.body.reset(3208,1900);s.partner.setPosition(3128,1880);s.cat.setPosition(3288,1882);return [s.player.body.center,{x:s.partner.x,y:s.partner.y+20},{x:s.cat.x,y:s.cat.y+18}].every(p=>s.navigator.isWalkable(p));});expect(clearActors).toBe(true);
 await openBlueprint(page);await page.locator('[data-house-template="family"]').click();
 await expect(page.locator('[data-house-total]')).toContainText('木材 10 · 石材 5');await page.locator('[data-house-build]').click();await expect.poll(async()=>(await saved(page)).houseDesign?.width).toBe(12);
 const state=await saved(page);expect(state.materials).toEqual({wood:50,stone:35});expect(state.interiors[homeId].furniture).toEqual(room.furniture);expect(state.interiors[homeId].width).toBe(12);expect(state.interiors[homeId].height).toBe(10);expect(await page.evaluate(key=>JSON.parse(localStorage.getItem(key)).kitchen,farmKey)).toEqual(kitchen);
 await closeBlueprint(page);const exterior=await cottage(page);expect(exterior.width).toBeCloseTo(660,2);expect(exterior.height).toBeCloseTo(458.75,2);
 await openGameMenuAction(page,'toggle-build'); // Exit build mode before using the actual doorway.
 const door=await page.evaluate(async()=>{const s=window.CoupleFit2D.game.scene.getScene('farm'),{cottageLayoutAt}=await import('/game/cottage-layout.mjs'),{cottageDoorBounds}=await import('/game/cottage-door-animation.mjs'),state=JSON.parse(localStorage.getItem('couplefit-building-v1')),layout=cottageLayoutAt(s.cottageSprite.x,s.cottageSprite.y,state.houseDesign);s.player.body.reset(layout.kitchen.x,layout.kitchen.y+100);s.cameras.main.stopFollow();s.cameras.main.centerOn(layout.sprite.x,layout.sprite.y);const d=cottageDoorBounds(layout);return {x:d.x+d.width/2,y:d.y+d.height*.6};});
 await page.waitForTimeout(100);await clickGameWorld(page,door.x,door.y);await readyInterior(page);const actual=await page.evaluate(()=>{const s=window.CoupleFit2D.game.scene.getScene('cottage-interior');return {width:s.currentView.room.width,height:s.currentView.room.height,door:s.currentView.room.doorway,actors:s.getActors()};});expect(actual.width).toBe(12);expect(actual.height).toBe(10);expect(actual.door).toEqual({x:6,y:9});expect(actual.actors).toEqual([{id:'local-editor',x:6,y:9}]);expect(errors).toEqual([]);
});

test('an unsafe shrink cannot discard furniture or charge materials',async({page})=>{
 const {errors}=await setup(page,{edgeFurniture:true});const before=await raw(page);await openBlueprint(page);await page.locator('[data-house-template="snug"]').click();await expect(page.locator('[data-house-build]')).toBeEnabled();expect(await raw(page)).toBe(before);
 await page.locator('[data-house-build]').click();await expect(blueprint(page)).toHaveAttribute('aria-busy','false');await expect(blueprint(page).getByRole('status')).toContainText('现有家具超出');expect(await raw(page)).toBe(before);expect((await saved(page)).materials).toEqual({wood:60,stone:40});await expect(page.locator('[data-house-build]')).toBeDisabled();expect(errors).toEqual([]);
});
