const {test,expect}=require('@playwright/test');
const {readyGame,clickGameWorld,openBuildCategory}=require('./helpers/game-world-point.cjs');
const {readyInterior,clickInteriorCell}=require('./helpers/interior-world-point.cjs');
const gameUrl=process.env.CF_GAME_TEST_URL||'http://127.0.0.1:5173/game/',buildingKey='couplefit-building-v1',homeId='main-cottage',healthKey='synthetic-garden-health-sentinel';
const modules=Promise.all([import('../game/building-store.mjs'),import('../game/interior-layout.mjs'),import('../game/house-design.mjs'),import('../game/farm-calendar-store.mjs'),import('../game/garden-rules.mjs')]);
const saved=page=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)),buildingKey);
async function setup(page,{grown=false,table=false}={}){
 const [building,layout,house,farm,rules]=await modules,room=layout.createInteriorLayout({homeId}),calendar={year:1,season:'spring',day:1};
 const state={schemaVersion:8,revision:0,nextId:2,materials:{wood:60,stone:40},objects:[{id:'object-1',kind:'planter',tileId:'tile-60-31'}],resourceReadyDays:{},resourceLastDay:0,trees:[],originalTrees:{version:1,removed:[]},removedOriginalTiles:[],cottage:{x:2808,y:1000},houseDesign:{...house.DEFAULT_HOUSE_DESIGN},interiors:{[homeId]:room}};
 if(table){room.furniture=[{id:'interior-1',kind:'table',x:3,y:3,rotation:0}];room.nextId=2;}
 if(grown){state.schemaVersion=9;state.garden=rules.createGarden(calendar);state.garden.inventory.gazaniaSeed=2;state.garden.inventory.gazania=2;state.garden.inventory.heliophila=1;}
 const farmSave=farm.createFarmCalendarStore({storage:{getItem:()=>null,setItem(){}},supportsCooperativeKitchen:true}).load();
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(({state,farmSave,farmKey,buildingKey,healthKey})=>{if(localStorage.getItem('synthetic-garden-seeded'))return;localStorage.setItem(buildingKey,JSON.stringify(state));localStorage.setItem(farmKey,JSON.stringify(farmSave));localStorage.setItem(healthKey,'synthetic unrelated health record');localStorage.setItem('synthetic-garden-seeded','1');},{state,farmSave,farmKey:farm.FARM_CALENDAR_SAVE_KEY,buildingKey,healthKey});
 await page.goto(gameUrl);await readyGame(page);return {errors,initial:state,farmKey:farm.FARM_CALENDAR_SAVE_KEY};
}
async function stage(page,x,y){
 await page.evaluate(({x,y})=>{const s=window.CoupleFit2D.game.scene.getScene('farm');s.player.body.reset(x,y);s.partner.setPosition(x+190,y-150);s.cat.setPosition(x+180,y-140);s.cameras.main.stopFollow();s.cameras.main.centerOn(x,y+100);},{x,y});
 await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
}
async function openGameMenuAction(page,id){const action=page.locator('#'+id);if(!await action.isVisible()){const menu=page.locator('.more-tools');if(!await menu.evaluate(n=>n.open))await menu.locator(':scope > summary').click();}await action.click();}
async function openBag(page){await page.locator('#bag').click();await expect(page.locator('.garden-view')).toBeVisible();}
async function closeBag(page){await page.locator('#close').click();await expect(page.locator('#dialog')).not.toBeVisible();}
/** Synthetic clock progression uses the actual persisted farm command, never a
 * hand-edited watered/growth field. Reload exercises lazy calendar reconciliation. */
async function nextDay(page){
 await page.evaluate(async()=>{const {createFarmCalendarStore}=await import('/game/farm-calendar-store.mjs');const store=createFarmCalendarStore({supportsCooperativeKitchen:true}),s=store.load();store.commit({type:'advanceDay'},{expectedRevision:s.revision});});
 await page.reload();await readyGame(page);
}
async function chooseSeed(page,kind='gazania'){await openBag(page);await page.locator(`[data-garden-seed="${kind}"]`).click();await expect(page.locator('#dialog')).not.toBeVisible();}
async function selectPlot(page,x,y,id){await clickGameWorld(page,x,y);await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.getState().selectedPlot)).toBe(id);}
async function gardenAction(page,type,completed){
 if(completed&&completed(await saved(page)))return;
 const id=({plant:'plant-gazania',water:'water-flower',harvest:'harvest-flower',clear:'clear-flower'})[type];
 const action=page.locator(`[data-context-action="${id}"]`);await expect(action).toBeVisible();await expect(action).toBeEnabled();await action.click();
}

test('actual grass flower loop collects seeds, waters on separate days and clips without creating vegetable soil',async({page},info)=>{
 test.setTimeout(60000);const {errors,initial}=await setup(page);
 await stage(page,1000,1240);await selectPlot(page,1000,1180,'garden-seed-source');await page.locator('[data-context-action="gatherSeeds-gazania"]').click();await expect.poll(async()=>(await saved(page)).garden?.inventory.gazaniaSeed).toBe(2);await openBag(page);await expect(page.locator('[data-garden-gather="gazania"]')).toBeDisabled();await page.locator('[data-garden-seed="gazania"]').click();
 await stage(page,2868,1512);await selectPlot(page,2808,1512,'tile-58-31');await gardenAction(page,'plant',s=>s.garden?.plants.length===1);await expect.poll(async()=>(await saved(page)).garden.plants.length).toBe(1);
 expect((await saved(page)).garden.inventory.gazaniaSeed).toBe(1);
 for(let day=1;day<=3;day++){
  if(day>1){await nextDay(page);await stage(page,2868,1512);}
  await selectPlot(page,2808,1512,'tile-58-31');
  await gardenAction(page,'water',s=>s.garden?.plants[0]?.wateredDay===day-1);await expect.poll(async()=>(await saved(page)).garden.plants[0].wateredDay).toBe(day-1);
 }
 await nextDay(page);await stage(page,2868,1512);await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.game.scene.getScene('farm').children.list.some(n=>n.texture?.key==='garden-gazania'&&n.x===2808&&n.y===1512))).toBe(true);await page.screenshot({path:info.outputPath('garden-flower-bloom.png')});await selectPlot(page,2808,1512,'tile-58-31');await gardenAction(page,'harvest',s=>s.garden?.inventory.gazania===1);await expect.poll(async()=>(await saved(page)).garden.inventory.gazania).toBe(1);
 const after=await saved(page);expect(after.garden.plants).toHaveLength(1);expect(after.garden.plants[0].growth).toBe(0);expect(after.garden.inventory.gazaniaSeed).toBe(1);expect(after.materials).toEqual(initial.materials);expect(after.houseDesign).toEqual(initial.houseDesign);expect(after.interiors).toEqual(initial.interiors);
 const landBefore=await page.evaluate(()=>({terrain:localStorage.getItem('couplefit-farm-terrain-v1'),paths:localStorage.getItem('couplefit-player-paths-v1')}));await selectPlot(page,2808,1512,'tile-58-31');await expect(page.locator('[data-context-action="till"]')).toHaveCount(0);await expect(page.locator('[data-context-action="crop:till"]')).toHaveCount(0);await expect(page.locator('#plot-info')).toContainText('勋章菊');expect(await page.evaluate(()=>Boolean(window.CoupleFit2D.game.scene.getScene('farm').actionSprite))).toBe(false);
 await openGameMenuAction(page,'toggle-build');await openBuildCategory(page,'铺设道路');await page.locator('#path-place').click();await expect(page.locator('#notice')).toContainText(/农田|地块|占用/);expect(await page.evaluate(()=>({terrain:localStorage.getItem('couplefit-farm-terrain-v1'),paths:localStorage.getItem('couplefit-player-paths-v1')}))).toEqual(landBefore);expect((await saved(page)).garden).toEqual(after.garden);
 expect(await page.evaluate(key=>localStorage.getItem(key),healthKey)).toBe('synthetic unrelated health record');expect(errors).toEqual([]);
});

test('owned cut flowers craft a bouquet with exact conservation and survive reload',async({page},info)=>{
 const {errors,initial}=await setup(page,{grown:true});await openBag(page);await expect(page.locator('[data-garden-stock="heliophila"]')).toContainText('白野花');const craft=page.locator('[data-garden-action="craftBouquet"]');await expect(craft).toBeEnabled();await craft.click();await expect.poll(async()=>(await saved(page)).garden.inventory.bouquet).toBe(1);await expect(craft).toBeDisabled();await page.screenshot({path:info.outputPath('garden-bag-bouquet.png')});const after=await saved(page);expect(after.garden.inventory).toEqual({gazaniaSeed:2,heliophilaSeed:0,gazania:0,heliophila:0,bouquet:1});expect(after.materials).toEqual(initial.materials);await closeBag(page);await page.reload();await readyGame(page);expect((await saved(page)).garden).toEqual(after.garden);expect(errors).toEqual([]);
});

test('occupied planters cannot move or refund and explicit clearing preserves the empty converted container',async({page},info)=>{
 test.setTimeout(60000);const {errors,initial}=await setup(page,{grown:true});await stage(page,2844,1512);await chooseSeed(page);await selectPlot(page,2904,1512,'tile-60-31');await gardenAction(page,'plant',s=>s.garden?.plants.length===1);await expect.poll(async()=>(await saved(page)).garden.plants.length).toBe(1);const planted=await saved(page);expect(planted.garden.plants[0].planterId).toBe('object-1');expect(planted.garden.planterBeds).toEqual(['object-1']);
 await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.game.scene.getScene('farm').buildingSprites.get('object-1').texture.key)).toBe('garden-emptyPlanter');
 await openGameMenuAction(page,'toggle-build');await openBuildCategory(page,'调整家具');await page.locator('#build-move').click();await selectPlot(page,2904,1560,'tile-60-32');await page.locator('#build-move').click();await expect(page.locator('#notice')).toContainText('花箱中还有花');expect(await saved(page)).toEqual(planted);
 if(await page.locator('#build-cancel').isVisible())await page.locator('#build-cancel').click();await selectPlot(page,2904,1512,'tile-60-31');await openBuildCategory(page,'调整家具');await page.locator('#build-remove').click();await expect(page.locator('#notice')).toContainText('花箱中还有花');expect(await saved(page)).toEqual(planted);
 await openGameMenuAction(page,'toggle-build');await selectPlot(page,2904,1512,'tile-60-31');const clear=page.locator('[data-context-action="clear-flower"]');await expect(clear).toBeVisible();page.once('dialog',dialog=>dialog.dismiss());await clear.click();expect(await saved(page)).toEqual(planted);await selectPlot(page,2904,1512,'tile-60-31');page.once('dialog',dialog=>dialog.accept());await clear.click();await expect.poll(async()=>(await saved(page)).garden.plants.length).toBe(0);
 const cleared=await saved(page);expect(cleared.garden.planterBeds).toEqual(['object-1']);expect(cleared.garden.inventory.gazaniaSeed).toBe(1);expect(cleared.objects).toEqual(initial.objects);expect(cleared.materials).toEqual(initial.materials);await page.screenshot({path:info.outputPath('garden-empty-converted-planter.png')});await page.reload();await readyGame(page);expect((await saved(page)).garden).toEqual(cleared.garden);expect(await page.evaluate(()=>window.CoupleFit2D.game.scene.getScene('farm').buildingSprites.get('object-1').texture.key)).toBe('garden-emptyPlanter');expect(errors).toEqual([]);
});
async function enterHome(page){
 const door=await page.evaluate(async()=>{const s=window.CoupleFit2D.game.scene.getScene('farm'),x=s.cottageSprite.x,y=s.cottageSprite.y+50,{cottageDoorBounds}=await import('/game/cottage-door-animation.mjs');s.player.body.reset(x,y+100);s.cameras.main.stopFollow();s.cameras.main.centerOn(x,y+150);const d=cottageDoorBounds({sprite:{x,y:s.cottageSprite.y,width:s.cottageSprite.displayWidth,height:s.cottageSprite.displayHeight}});return {x:d.x+d.width/2,y:d.y+d.height*.6};});
 await page.waitForTimeout(100);await clickGameWorld(page,door.x,door.y);await readyInterior(page);
}
test('a real bouquet becomes a paid vase that can be placed on a table, reclaimed and reloaded',async({page},info)=>{
 test.setTimeout(60000);const {initial,errors}=await setup(page,{grown:true,table:true});await openBag(page);await page.locator('[data-garden-action="craftBouquet"]').click();await expect.poll(async()=>(await saved(page)).garden.inventory.bouquet).toBe(1);await closeBag(page);await enterHome(page);
 await page.locator('#interior-edit').click();await page.locator('[data-interior-tab="craft"]').click();const craft=page.locator('[data-interior-craft-decoration="flower_vase"]');await expect(craft).toBeEnabled();await expect(page.locator('[data-interior-bouquet-cost="flower_vase"]')).toContainText('持有 1 / 需要 1');await craft.click();await expect.poll(async()=>(await saved(page)).interiors[homeId].decorationInventory?.flower_vase).toBe(1);await expect(craft).toBeDisabled();
 const crafted=await saved(page);expect(crafted.schemaVersion).toBe(9);expect(crafted.materials).toEqual({wood:initial.materials.wood,stone:initial.materials.stone-3});expect(crafted.garden.inventory.bouquet).toBe(0);expect(crafted.garden.inventory.gazania).toBe(0);expect(crafted.garden.inventory.heliophila).toBe(0);expect(crafted.interiors[homeId].furniture).toEqual(initial.interiors[homeId].furniture);
 await page.locator('#interior-edit').click();await clickInteriorCell(page,3,3);await expect(page.locator('#interior-surface-place')).toBeVisible();await page.locator('[data-interior-surface-slot="0"]').click();await page.locator('[data-interior-decoration="flower_vase"]').click();await expect(page.locator('#interior-surface-place')).toBeEnabled();await page.locator('#interior-surface-place').click();await expect.poll(async()=>(await saved(page)).interiors[homeId].surfaceItems).toEqual([{furnitureId:'interior-1',slot:0,kind:'flower_vase'}]);
 await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.game.scene.getScene('cottage-interior').children.list.some(n=>n.getData?.('surfaceKind')==='flower_vase'&&n.getData('surfaceSlot')===0))).toBe(true);await page.screenshot({path:info.outputPath('garden-real-bouquet-vase-on-table.png')});const placed=await saved(page);expect(placed.interiors[homeId].decorationInventory.flower_vase).toBe(0);expect(placed.materials).toEqual(crafted.materials);expect(placed.garden).toEqual(crafted.garden);
 await page.reload();await readyGame(page);await enterHome(page);expect((await saved(page)).interiors[homeId].surfaceItems).toEqual(placed.interiors[homeId].surfaceItems);await clickInteriorCell(page,3,3);await page.locator('[data-interior-surface-slot="0"]').click();await expect(page.locator('#interior-surface-take')).toBeEnabled();await page.locator('#interior-surface-take').click();await expect.poll(async()=>(await saved(page)).interiors[homeId].decorationInventory.flower_vase).toBe(1);const reclaimed=await saved(page);expect(reclaimed.interiors[homeId].surfaceItems).toEqual([]);expect(reclaimed.materials).toEqual(crafted.materials);expect(reclaimed.garden).toEqual(crafted.garden);await page.reload();await readyGame(page);expect((await saved(page)).interiors[homeId].decorationInventory.flower_vase).toBe(1);expect(await page.evaluate(key=>localStorage.getItem(key),healthKey)).toBe('synthetic unrelated health record');expect(errors).toEqual([]);
});
