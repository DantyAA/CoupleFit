const {test,expect}=require('@playwright/test');
test.use({baseURL:'http://127.0.0.1:5173'});
test('interrupting furniture construction does not spend materials or place an object',async({page})=>{
 await page.goto('/game/');await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D?.getState().player)).not.toBeNull();
 const point=await page.evaluate(()=>{const s=window.CoupleFit2D.game.scene.getScene('farm');s.player.setPosition(562,744);s.player.body.reset(562,744);s.cameras.main.centerOn(562,899);return{x:504-s.cameras.main.scrollX,y:744-s.cameras.main.scrollY}});
 await page.mouse.click(point.x,point.y);await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.getState().selectedPlot)).toBe('tile-10-15');
 await page.locator('#toggle-build').click();await page.locator('#build-place').click();
 await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.game.scene.getScene('farm').actionSprite?.anims.currentAnim?.key),{intervals:[30]}).toBe('farm-build');
 expect(await page.evaluate(()=>window.CoupleFit2D.getState().buildings.materials)).toEqual({wood:12,stone:8});
 await page.keyboard.down('ArrowRight');await expect.poll(()=>page.evaluate(()=>Boolean(window.CoupleFit2D.game.scene.getScene('farm').actionSprite))).toBe(false);await page.keyboard.up('ArrowRight');
 await page.waitForTimeout(900);
 const result=await page.evaluate(()=>window.CoupleFit2D.getState().buildings);
 expect(result.objects).toHaveLength(0);expect(result.materials).toEqual({wood:12,stone:8});
});
test('construction rechecks the building revision before committing',async({page})=>{
 await page.goto('/game/');await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D?.getState().player)).not.toBeNull();
 const point=await page.evaluate(()=>{const s=window.CoupleFit2D.game.scene.getScene('farm');s.player.setPosition(562,744);s.player.body.reset(562,744);s.cameras.main.centerOn(562,899);return{x:504-s.cameras.main.scrollX,y:744-s.cameras.main.scrollY}});
 await page.mouse.click(point.x,point.y);await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.getState().selectedPlot)).toBe('tile-10-15');
 await page.locator('#toggle-build').click();await page.locator('#build-place').click();
 await expect.poll(()=>page.evaluate(()=>Boolean(window.CoupleFit2D.game.scene.getScene('farm').actionSprite)),{intervals:[30]}).toBe(true);
 await page.evaluate(()=>localStorage.setItem('couplefit-building-v1',JSON.stringify({schemaVersion:1,revision:1,nextId:1,materials:{wood:9,stone:8},objects:[]})));
 await expect(page.locator('#notice')).toContainText('场景已变化');
 const result=await page.evaluate(()=>JSON.parse(localStorage.getItem('couplefit-building-v1')));
 expect(result.revision).toBe(1);expect(result.objects).toHaveLength(0);expect(result.materials.wood).toBe(9);
});
test('place a bench, preserve it on reload, and reclaim its materials',async({page})=>{
 await page.goto('/game/');
 await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D?.getState().player)).not.toBeNull();
 const select=async()=>{const point=await page.evaluate(()=>{const s=window.CoupleFit2D.game.scene.getScene('farm'),c=s.cameras.main;return{x:504-c.scrollX,y:744-c.scrollY}});await page.mouse.click(point.x,point.y);await expect.poll(()=>page.evaluate(()=>{const p=window.CoupleFit2D.getState().player;return Math.hypot(p.x-504,p.y-744)}),{timeout:10000}).toBeLessThan(90)};
 await select();await page.locator('#toggle-build').click();await page.locator('#build-place').click();
 await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.getState().buildings.objects.length)).toBe(1);
 expect(await page.evaluate(()=>window.CoupleFit2D.getState().buildings.materials.wood)).toBe(8);
 await page.locator('#till').click();await expect(page.locator('#notice')).toContainText('这里有家具');
 await page.reload();await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D?.getState().buildings?.objects.length)).toBe(1);
 await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D?.getState().player)).not.toBeNull();
 await select();await page.locator('#toggle-build').click();await page.locator('#build-remove').click();
 await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.getState().buildings.objects.length)).toBe(0);
 expect(await page.evaluate(()=>window.CoupleFit2D.getState().buildings.materials.wood)).toBe(12);
});
test('a cultivated tile cannot be covered by furniture',async({page})=>{
 await page.goto('/game/');
 await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D?.getState().player)).not.toBeNull();
 const point=await page.evaluate(()=>{const s=window.CoupleFit2D.game.scene.getScene('farm'),c=s.cameras.main;return{x:504-c.scrollX,y:744-c.scrollY}});
 await page.mouse.click(point.x,point.y);
 await expect.poll(()=>page.evaluate(()=>{const p=window.CoupleFit2D.getState().player;return Math.hypot(p.x-504,p.y-744)}),{timeout:10000}).toBeLessThan(90);
 await page.locator('#till').click();
 await expect(page.locator('#plot-info')).toContainText('已开垦');
 await page.locator('#toggle-build').click();await page.locator('#build-place').click();
 await expect(page.locator('#notice')).toContainText('农田或作物');
 expect(await page.evaluate(()=>window.CoupleFit2D.getState().buildings.objects)).toHaveLength(0);
});
test('a bench on the neighboring tile blocks tilling its overlapping footprint',async({page})=>{
 await page.addInitScript(()=>localStorage.setItem('couplefit-building-v1',JSON.stringify({schemaVersion:1,revision:1,nextId:2,materials:{wood:8,stone:8},objects:[{id:'object-1',kind:'bench',tileId:'tile-9-15'}]})));
 await page.goto('/game/');await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D?.getState().player)).not.toBeNull();
 const point=await page.evaluate(()=>{const s=window.CoupleFit2D.game.scene.getScene('farm');s.player.setPosition(562,744);s.player.body.reset(562,744);s.cameras.main.centerOn(562,899);return{x:504-s.cameras.main.scrollX,y:744-s.cameras.main.scrollY}});
 await page.mouse.click(point.x,point.y);await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.getState().selectedPlot)).toBe('tile-10-15');
 await page.locator('#till').click();await expect(page.locator('#notice')).toContainText('这里有家具');
 expect(await page.evaluate(()=>window.CoupleFit2D.getState().terrain.tiles)).not.toContain('tile-10-15');
});
test('move furniture to an empty grass tile without charging again',async({page})=>{
 await page.goto('/game/');
 await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D?.getState().player)).not.toBeNull();
 const choose=async(x,y,id)=>{
  const point=await page.evaluate(([x,y])=>{const c=window.CoupleFit2D.game.scene.getScene('farm').cameras.main;return{x:x-c.scrollX,y:y-c.scrollY}},[x,y]);
  await page.mouse.click(point.x,point.y);
  await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.getState().selectedPlot)).toBe(id);
  await expect.poll(()=>page.evaluate(([x,y])=>{const p=window.CoupleFit2D.getState().player;return Math.hypot(p.x-x,p.y-y)},[x,y]),{timeout:10000}).toBeLessThan(90);
 };
 await choose(504,744,'tile-10-15');await page.locator('#toggle-build').click();await page.locator('#build-place').click();
 await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.getState().buildings.objects.length)).toBe(1);
 await page.locator('#build-move').click();await expect(page.locator('#build-move')).toHaveText('放到这里');
 await choose(456,744,'tile-9-15');await page.locator('#build-move').click();
 await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.getState().buildings.objects[0].tileId)).toBe('tile-9-15');
 expect(await page.evaluate(()=>window.CoupleFit2D.getState().buildings.materials.wood)).toBe(8);
 await page.reload();await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D?.getState().buildings?.objects[0]?.tileId)).toBe('tile-9-15');
});
test('choose a lantern, place it with its own cost, persist and reclaim it',async({page})=>{
 await page.goto('/game/');await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D?.getState().player)).not.toBeNull();
 const choose=async()=>{const point=await page.evaluate(()=>{const c=window.CoupleFit2D.game.scene.getScene('farm').cameras.main;return{x:504-c.scrollX,y:744-c.scrollY}});await page.mouse.click(point.x,point.y);await expect.poll(()=>page.evaluate(()=>{const p=window.CoupleFit2D.getState().player;return Math.hypot(p.x-504,p.y-744)}),{timeout:10000}).toBeLessThan(90)};
 await choose();await page.locator('#toggle-build').click();await page.locator('#build-kind').selectOption('lantern');await page.locator('#build-place').click();
 await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.getState().buildings.objects[0]?.kind)).toBe('lantern');
 expect(await page.evaluate(()=>window.CoupleFit2D.getState().buildings.materials)).toEqual({wood:10,stone:6});
 await expect(page.locator('#plot-info')).toContainText('庭院灯');
 await page.reload();await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D?.getState().player)).not.toBeNull();await choose();await page.locator('#toggle-build').click();
 await expect(page.locator('#plot-info')).toContainText('庭院灯');await page.locator('#build-remove').click();await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.getState().buildings.materials)).toEqual({wood:12,stone:8});
});

test('drag a nearby piece of furniture onto a valid tile without spending materials',async({page})=>{
 await page.addInitScript(()=>{if(!localStorage.getItem('couplefit-building-v1'))localStorage.setItem('couplefit-building-v1',JSON.stringify({schemaVersion:1,revision:1,nextId:2,materials:{wood:8,stone:8},objects:[{id:'object-1',kind:'bench',tileId:'tile-10-15'}]}))});
 await page.goto('/game/');await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D?.getState().player)).not.toBeNull();
 const coords=await page.evaluate(()=>{const s=window.CoupleFit2D.game.scene.getScene('farm');s.player.setPosition(480,810);s.player.body.reset(480,810);s.partner.setPosition(800,1000);s.cat.setPosition(850,1000);s.cameras.main.stopFollow();s.cameras.main.centerOn(480,900);const c=s.cameras.main;return{a:{x:504-c.scrollX,y:744-c.scrollY},b:{x:456-c.scrollX,y:744-c.scrollY}}});
 await page.locator('#toggle-build').click();await page.mouse.move(coords.a.x,coords.a.y);await page.mouse.down();await page.mouse.move(coords.b.x,coords.b.y,{steps:5});
 expect((await page.evaluate(()=>window.CoupleFit2D.getState().buildings)).objects[0].tileId).toBe('tile-10-15');await page.mouse.up();
 await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.getState().buildings.objects[0].tileId),{timeout:10000}).toBe('tile-9-15');expect((await page.evaluate(()=>window.CoupleFit2D.getState().buildings)).materials).toEqual({wood:8,stone:8});
 await page.reload();await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D?.getState().buildings?.objects[0]?.tileId)).toBe('tile-9-15');
});

test('losing focus during a furniture drag preserves the original placement',async({page})=>{
 await page.addInitScript(()=>localStorage.setItem('couplefit-building-v1',JSON.stringify({schemaVersion:1,revision:1,nextId:2,materials:{wood:8,stone:8},objects:[{id:'object-1',kind:'bench',tileId:'tile-10-15'}]})));
 await page.goto('/game/');await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D?.getState().player)).not.toBeNull();
 const coords=await page.evaluate(()=>{const s=window.CoupleFit2D.game.scene.getScene('farm');s.player.setPosition(480,810);s.player.body.reset(480,810);s.partner.setPosition(800,1000);s.cat.setPosition(850,1000);s.cameras.main.stopFollow();s.cameras.main.centerOn(480,900);const c=s.cameras.main;return{a:{x:504-c.scrollX,y:744-c.scrollY},b:{x:456-c.scrollX,y:744-c.scrollY}}});
 await page.locator('#toggle-build').click();await page.mouse.move(coords.a.x,coords.a.y);await page.mouse.down();await page.mouse.move(coords.b.x,coords.b.y,{steps:5});await page.evaluate(()=>window.dispatchEvent(new Event('blur')));await page.mouse.up();
 expect((await page.evaluate(()=>window.CoupleFit2D.getState().buildings)).objects[0].tileId).toBe('tile-10-15');expect((await page.evaluate(()=>window.CoupleFit2D.getState().buildings)).revision).toBe(1);
});

test('touch dragging moves nearby furniture on a touch-capable browser',async({page,browserName})=>{
 test.skip(browserName!=='chromium','Touch gesture injection requires Chromium DevTools.');
 await page.addInitScript(()=>{if(!localStorage.getItem('couplefit-building-v1'))localStorage.setItem('couplefit-building-v1',JSON.stringify({schemaVersion:1,revision:1,nextId:2,materials:{wood:8,stone:8},objects:[{id:'object-1',kind:'bench',tileId:'tile-10-15'}]}))});
 await page.goto('/game/');await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D?.getState().player)).not.toBeNull();
 const coords=await page.evaluate(()=>{const s=window.CoupleFit2D.game.scene.getScene('farm');s.player.setPosition(480,810);s.player.body.reset(480,810);s.partner.setPosition(800,1000);s.cat.setPosition(850,1000);s.cameras.main.stopFollow();s.cameras.main.centerOn(480,900);const c=s.cameras.main;return{a:{x:504-c.scrollX,y:744-c.scrollY},b:{x:456-c.scrollX,y:744-c.scrollY}}});
 await page.locator('#toggle-build').click();const cdp=await page.context().newCDPSession(page);await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[coords.a]});await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[coords.b]});await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.getState().buildings.objects[0].tileId),{timeout:10000}).toBe('tile-9-15');await cdp.detach();
});

test('dragging onto a blocked tile leaves furniture and materials untouched',async({page})=>{
 await page.addInitScript(()=>localStorage.setItem('couplefit-building-v1',JSON.stringify({schemaVersion:1,revision:1,nextId:2,materials:{wood:8,stone:8},objects:[{id:'object-1',kind:'bench',tileId:'tile-10-15'}]})));
 await page.goto('/game/');await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D?.getState().player)).not.toBeNull();
 const coords=await page.evaluate(()=>{const s=window.CoupleFit2D.game.scene.getScene('farm');s.player.setPosition(480,810);s.player.body.reset(480,810);s.partner.setPosition(800,1000);s.cat.setPosition(850,1000);s.cameras.main.stopFollow();s.cameras.main.centerOn(480,900);const c=s.cameras.main;return{a:{x:504-c.scrollX,y:744-c.scrollY},b:{x:504-c.scrollX,y:792-c.scrollY}}});
 await page.locator('#toggle-build').click();await page.mouse.move(coords.a.x,coords.a.y);await page.mouse.down();await page.mouse.move(coords.b.x,coords.b.y,{steps:5});await page.mouse.up();
 await expect(page.locator('#notice')).toContainText('先让人物和团团离开家具位置');const state=await page.evaluate(()=>window.CoupleFit2D.getState().buildings);expect(state.objects[0].tileId).toBe('tile-10-15');expect(state.materials).toEqual({wood:8,stone:8});expect(state.revision).toBe(1);
});
