const {test,expect}=require('@playwright/test');
const {readyGame,clickGameWorld}=require('./helpers/game-world-point.cjs');
const {readyInterior,clickInteriorCell,expectInteriorClosed}=require('./helpers/interior-world-point.cjs');
const gameUrl=process.env.CF_GAME_TEST_URL||'http://127.0.0.1:5173/game/';
const modules=Promise.all([import('../game/interior-layout.mjs'),import('../game/interior-kitchen-stations.mjs'),import('../game/farm-calendar-store.mjs')]);
const buildingKey='couplefit-building-v1',homeId='main-cottage',healthKey='synthetic-kitchen-health-sentinel';
const panel=page=>page.locator('.cooperative-kitchen-panel');
async function enter(page){
 await expectInteriorClosed(page);
 const door=await page.evaluate(async()=>{
  const scene=window.CoupleFit2D.game.scene.getScene('farm'),{cottageDoorBounds}=await import('/game/cottage-door-animation.mjs'),sprite=scene.cottageSprite,x=sprite.x,y=sprite.y+50;
  scene.player.body.reset(x,y+100);scene.cameras.main.stopFollow();scene.cameras.main.centerOn(x,y+150);
  const bounds=cottageDoorBounds({sprite:{x,y:sprite.y,width:sprite.displayWidth,height:sprite.displayHeight}});return {x:bounds.x+bounds.width/2,y:bounds.y+bounds.height*.6};
 });
 await page.waitForTimeout(100);await clickGameWorld(page,door.x,door.y);await readyInterior(page);
}
async function setup(page,{runningJob=false}={}){
 const [layout,stations,farm]=await modules,room=stations.upgradeInteriorKitchenStations(layout.createInteriorLayout({homeId}));
 room.furniture=[['kitchen_sink',1,1],['kitchen_prep',3,1],['kitchen_stove',6,1],['kitchen_plating',8,1],['kitchen_counter',1,4],['table',5,4]].map(([kind,x,y],i)=>({id:`interior-${i+1}`,kind,x,y,rotation:0}));room.nextId=7;
 expect(layout.validateInteriorLayout(room).ok).toBe(true);
 const building={schemaVersion:7,revision:0,nextId:1,materials:{wood:60,stone:40},objects:[],resourceReadyDays:{},resourceLastDay:0,trees:[],originalTrees:{version:1,removed:[]},removedOriginalTiles:[],cottage:{x:525,y:505},interiors:{[homeId]:room}};
 const data=new Map(),store=farm.createFarmCalendarStore({storage:{getItem:key=>data.get(key)??null,setItem:(key,value)=>data.set(key,value)},supportsCooperativeKitchen:true}),save=store.load();save.inventory.carrot=4;
 if(runningJob)save.kitchen={schemaVersion:1,revision:0,nextId:2,members:['local-editor'],items:[{id:'kitchen-1',recipe:'carrot_soup',stage:'chopped',location:{type:'station',furnitureId:'interior-3'}}],jobs:[{itemId:'kitchen-1',stationId:'interior-3',remainingMs:6000}]};
 const errors=[];page.on('pageerror',error=>errors.push(error.message));
 await page.addInitScript(({building,save,buildingKey,farmKey,healthKey})=>{
  if(localStorage.getItem('synthetic-kitchen-seeded'))return;
  localStorage.setItem(buildingKey,JSON.stringify(building));localStorage.setItem(farmKey,JSON.stringify(save));localStorage.setItem(healthKey,'synthetic unrelated health record');localStorage.setItem('synthetic-kitchen-seeded','1');
 },{building,save,buildingKey,farmKey:farm.FARM_CALENDAR_SAVE_KEY,healthKey});
 await page.goto(gameUrl);await readyGame(page);await enter(page);
 return {errors,initial:save,read:()=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)),farm.FARM_CALENDAR_SAVE_KEY)};
}
async function approach(page,x,y){
 if(await panel(page).isVisible())await panel(page).getByRole('button',{name:'收起厨房操作'}).click();
 await clickInteriorCell(page,x,y);await expect(panel(page)).toBeVisible({timeout:15000});
}
async function action(page,name){await panel(page).getByRole('button',{name,exact:true}).click();await expect(panel(page)).toHaveAttribute('aria-busy','false');}

test('physical kitchen work turns two harvested carrots into one served and stored soup',async({page},testInfo)=>{
 test.setTimeout(90000); // Four real approaches plus the actual 2/3/6/2-second work stages.
 const {read,initial,errors}=await setup(page);
 await approach(page,1,1);await action(page,'取 2 根胡萝卜');expect((await read()).inventory.carrot).toBe(2);
 for(const [x,y,label,stage] of [[1,1,'清洗','washed'],[3,1,'切配','chopped'],[6,1,'烹煮','cooked'],[8,1,'装盘','plated']]){
  if(x!==1)await approach(page,x,y);await action(page,'放到工作台');await action(page,`开始${label}`);
  await expect.poll(async()=>(await read()).kitchen.jobs.length).toBe(1);
  expect(await page.evaluate(()=>window.CoupleFit2D.game.scene.getScene('cottage-interior').children.list.some(item=>item.getData?.('kitchenJobId')))).toBe(true);
  await expect.poll(async()=>(await read()).kitchen.items[0].stage,{timeout:12000}).toBe(stage);
  await action(page,'拿到手中');
  await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.game.scene.getScene('cottage-interior').children.list.filter(item=>item.getData?.('kitchenLocation')==='hand').length)).toBe(1);
 }
 await approach(page,5,4);await panel(page).locator('[data-kitchen-slot="0"]').click();await action(page,'端上桌');
 await expect.poll(async()=>(await read()).kitchen.items[0].location.type).toBe('table');
 expect(await page.evaluate(()=>window.CoupleFit2D.game.scene.getScene('cottage-interior').children.list.some(item=>item.getData?.('kitchenStage')==='plated'&&item.getData('kitchenLocation')==='table'))).toBe(true);
 await expect(page.locator('#interior-tabletop')).toBeHidden(); // Food and decoration controls must not stack.
 await panel(page).getByRole('button',{name:'收起厨房操作'}).click();if(await page.locator('#interior-follow').isVisible())await page.locator('#interior-follow').click();
 await page.screenshot({path:testInfo.outputPath('cooperative-kitchen-served.png')});
 await approach(page,5,4);await action(page,'端回手中');await page.locator('.cooperative-kitchen-hand').getByRole('button',{name:'收入背包',exact:true}).click();
 await expect.poll(async()=>(await read()).kitchen.items.length).toBe(0);
 const result=await read();expect(result.inventory.carrot).toBe(2);expect(result.dishes.carrot_soup).toBe(initial.dishes.carrot_soup+1);expect(result.kitchen.jobs).toEqual([]);
 expect(await page.evaluate(key=>localStorage.getItem(key),healthKey)).toBe('synthetic unrelated health record');expect(errors).toEqual([]);
});

test('a station crafted placed and moved during the same visit opens its fresh kitchen controls',async({page})=>{
 test.setTimeout(60000);
 const {errors}=await setup(page),readBuilding=()=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)),buildingKey);
 await page.locator('#interior-edit').click();await page.locator('[data-interior-tab="craft"]').click();await page.locator('[data-interior-craft="kitchen_sink"]').click();
 await expect.poll(async()=>(await readBuilding()).interiors[homeId].inventory.kitchen_sink).toBe(1);
 await page.locator('[data-interior-tab="inventory"]').click();await page.locator('[data-interior-kind="kitchen_sink"]').click();await clickInteriorCell(page,0,5);await page.locator('#interior-place').click();
 await expect.poll(async()=>(await readBuilding()).interiors[homeId].furniture.length).toBe(7);
 await page.locator('#interior-edit').click();await approach(page,0,5);await expect(panel(page).locator('header strong')).toHaveText('清洗台');
 await expect(panel(page).getByRole('button',{name:'取 2 根胡萝卜',exact:true})).toBeEnabled();
 await panel(page).getByRole('button',{name:'收起厨房操作'}).click();await page.locator('#interior-edit').click();await clickInteriorCell(page,0,5);await page.locator('#interior-move').click();await clickInteriorCell(page,2,5);await page.locator('#interior-place').click();
 await expect.poll(async()=>(await readBuilding()).interiors[homeId].furniture.find(item=>item.id==='interior-7')?.x).toBe(2);
 await page.locator('#interior-edit').click();await approach(page,2,5);await expect(panel(page).locator('header strong')).toHaveText('清洗台');
 await action(page,'取 2 根胡萝卜');await action(page,'放到工作台');
 expect(await page.evaluate(()=>window.CoupleFit2D.game.scene.getScene('cottage-interior').canInteractWithFurniture('interior-7'))).toBe(true);
 expect((await readBuilding()).materials).toEqual({wood:56,stone:37});expect(errors).toEqual([]);
});

for(const interruption of ['blur','hidden document'])test(`actual cooking time pauses during ${interruption} and resumes in the foreground`,async({page})=>{
 const {read,errors}=await setup(page,{runningJob:true}),remaining=async()=>(await read()).kitchen.jobs[0]?.remainingMs??0;
 await expect.poll(remaining).toBeLessThan(6000);expect(await remaining()).toBeGreaterThan(0);
 // Both mobile headless engines do not consistently change focus on tab
 // switching. Set only the browser's read-only focus/visibility inputs, dispatch
 // the real lifecycle event, and assert the actual persisted cooking job.
 await page.evaluate(mode=>{
  if(mode==='blur'){Object.defineProperty(document,'hasFocus',{configurable:true,value:()=>false});window.dispatchEvent(new Event('blur'));}
  else{Object.defineProperty(document,'hidden',{configurable:true,value:true});document.dispatchEvent(new Event('visibilitychange'));}
 },interruption);
 const paused=await remaining();await page.waitForTimeout(1400);expect(await remaining()).toBe(paused);expect((await read()).kitchen.items[0].stage).toBe('chopped');
 await page.evaluate(()=>{delete document.hasFocus;delete document.hidden;document.dispatchEvent(new Event('visibilitychange'));window.dispatchEvent(new Event('focus'));});await page.bringToFront();
 await expect.poll(remaining,{timeout:5000}).toBeLessThan(paused);expect(errors).toEqual([]);
});
