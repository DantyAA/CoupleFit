const {test,expect}=require('@playwright/test');
const {clickGameWorld}=require('./helpers/game-world-point.cjs');
async function selectLand(page){
 await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
 await clickGameWorld(page,504,744);
 await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.getState().selectedPlot)).toBe('tile-10-15');
}

test.use({baseURL:'http://127.0.0.1:5173'});

async function openTabs(context){
 const first=await context.newPage();
 await first.goto('/game/');
 await expect.poll(()=>first.evaluate(()=>Boolean(window.CoupleFit2D?.getState().player))).toBe(true);
 const second=await context.newPage();
 await second.goto('/game/');
 await expect.poll(()=>second.evaluate(()=>Boolean(window.CoupleFit2D?.getState().player))).toBe(true);
 await first.bringToFront();
 return {first,second};
}

test('another tab refreshes farm, materials, furniture and collision without reload',async({context})=>{
 const {first,second}=await openTabs(context);
 const save=await second.evaluate(()=>window.CoupleFit2D.getState().save);
 save.revision++;save.plots['tile-10-15']={crop:'carrot',watered:1,wateredToday:false};
 await second.evaluate(s=>localStorage.setItem('couplefit-farm-calendar-v3',JSON.stringify(s)),save);
 await expect.poll(()=>first.evaluate(()=>window.CoupleFit2D.getState().save.plots['tile-10-15']?.crop)).toBe('carrot');
 await expect.poll(()=>first.evaluate(()=>{const scene=window.CoupleFit2D.game.scene.getScene('farm');return {soil:scene.soilSprites.get('tile-10-15')?.visible,crop:scene.plotSprites.get('tile-10-15')?.visible,indicator:scene.cropIndicators.get('tile-10-15')?.texture.key}})).toEqual({soil:true,crop:true,indicator:'crop-thirsty'});
 const furniture={schemaVersion:1,revision:1,nextId:2,materials:{wood:8,stone:8},objects:[{id:'object-1',kind:'bench',tileId:'tile-8-15'}]};
 await second.evaluate(s=>localStorage.setItem('couplefit-building-v1',JSON.stringify(s)),furniture);
 await expect.poll(()=>first.evaluate(()=>window.CoupleFit2D.getState().buildings.objects[0]?.tileId)).toBe('tile-8-15');
 await expect(first.locator('#build-materials')).toHaveText('木材 8 · 石材 8');
 expect(await first.evaluate(async()=>{const s=window.CoupleFit2D.game.scene.getScene('farm'),{furnitureObstacles}=await import('/game/furniture-collision.mjs'),[r]=furnitureObstacles(window.CoupleFit2D.getState().buildings.objects),x=r.x+r.width/2,y=r.y+r.height/2;return {sprite:s.buildingSprites.has('object-1'),colliders:s.furniturePhysics.filter(({zone,collider})=>collider.active&&zone.x===x&&zone.y===y&&zone.width===r.width&&zone.height===r.height).length,blocked:!s.navigator.isWalkable({x,y})}})).toEqual({sprite:true,colliders:1,blocked:true});
 const terrain={schemaVersion:1,revision:1,tiles:['tile-9-15']};
 await second.evaluate(s=>localStorage.setItem('couplefit-farm-terrain-v1',JSON.stringify(s)),terrain);
 await expect.poll(()=>first.evaluate(()=>window.CoupleFit2D.game.scene.getScene('farm').soilSprites.get('tile-9-15')?.visible)).toBe(true);
});

test('an external change cancels an unfinished farm action',async({context})=>{
 const {first,second}=await openTabs(context);
 await first.evaluate(()=>{const s=window.CoupleFit2D.game.scene.getScene('farm');s.player.setPosition(562,744);s.player.body.reset(562,744)});
 await selectLand(first);
 await first.locator('[data-context-action="till"]').click();
 await expect.poll(()=>first.evaluate(()=>Boolean(window.CoupleFit2D.game.scene.getScene('farm').actionSprite)),{intervals:[20]}).toBe(true);
 const save=await second.evaluate(()=>window.CoupleFit2D.getState().save);save.revision++;save.calendar.day=2;
 await second.evaluate(s=>localStorage.setItem('couplefit-farm-calendar-v3',JSON.stringify(s)),save);
 await expect.poll(()=>first.evaluate(()=>window.CoupleFit2D.getState().save.calendar.day)).toBe(2);
 await expect.poll(()=>first.evaluate(()=>Boolean(window.CoupleFit2D.game.scene.getScene('farm').actionSprite))).toBe(false);
 await first.waitForTimeout(1100);
 expect(await first.evaluate(()=>window.CoupleFit2D.getState().terrain.tiles)).not.toContain('tile-10-15');
});

test('a terrain change in the same tab invalidates an unfinished till action',async({page})=>{
 await page.goto('/game/');await expect.poll(()=>page.evaluate(()=>Boolean(window.CoupleFit2D?.getState().player))).toBe(true);
 await page.evaluate(()=>{const s=window.CoupleFit2D.game.scene.getScene('farm');s.player.setPosition(562,744);s.player.body.reset(562,744)});
 await selectLand(page);
 await page.locator('[data-context-action="till"]').click();await expect.poll(()=>page.evaluate(()=>Boolean(window.CoupleFit2D.game.scene.getScene('farm').actionSprite)),{intervals:[20]}).toBe(true);
 await page.evaluate(()=>localStorage.setItem('couplefit-farm-terrain-v1',JSON.stringify({schemaVersion:1,revision:1,tiles:['tile-9-15']})));
 await expect.poll(()=>page.evaluate(()=>Boolean(window.CoupleFit2D.game.scene.getScene('farm').actionSprite))).toBe(false);
 await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.getState().terrain.revision)).toBe(1);
 await expect(page.locator('#notice')).toContainText('农场已变化');
 expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('couplefit-farm-terrain-v1')))).toEqual({schemaVersion:1,revision:1,tiles:['tile-9-15']});
});

test('corrupt external save keeps the last scene and bytes, blocks writes, and recovers after repair',async({context})=>{
 const {first,second}=await openTabs(context);
 const original=await first.evaluate(()=>window.CoupleFit2D.getState());
 await second.evaluate(()=>localStorage.setItem('couplefit-building-v1','{broken'));
 await expect(first.locator('#notice')).toContainText('存档无法读取');
 expect(await first.evaluate(()=>window.CoupleFit2D.getState().buildings)).toEqual(original.buildings);
 // Corruption removes the world write affordance; a visible guarded entry
 // must still refuse to open or change any of the preserved snapshots.
 await selectLand(first);
 await expect(first.locator('[data-context-action="till"]')).toHaveCount(0);
 await first.locator('#game-date').click();
 await expect(first.locator('#notice')).toContainText('暂停修改');
 await expect(first.locator('#dialog')).not.toBeVisible();
 expect(await second.evaluate(()=>localStorage.getItem('couplefit-building-v1'))).toBe('{broken');
 expect(await first.evaluate(()=>window.CoupleFit2D.getState().terrain)).toEqual(original.terrain);
 const fixed={schemaVersion:1,revision:1,nextId:1,materials:{wood:7,stone:8},objects:[]};
 await second.evaluate(s=>localStorage.setItem('couplefit-building-v1',JSON.stringify(s)),fixed);
 await expect.poll(()=>first.evaluate(()=>window.CoupleFit2D.getState().buildings.materials.wood)).toBe(7);
 await expect(first.locator('#notice')).toContainText('更改已更新');
});
