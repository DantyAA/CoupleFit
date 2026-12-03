const {test,expect}=require('@playwright/test');test.use({baseURL:'http://127.0.0.1:5173'});
test('preview explains invalid terrain and shows the selected furniture at a valid tile',async({page})=>{
 await page.goto('/game/');await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D?.getState().player)).not.toBeNull();await page.locator('#toggle-build').click();
 const clickWorld=async(x,y)=>{const p=await page.evaluate(([x,y])=>{const c=window.CoupleFit2D.game.scene.getScene('farm').cameras.main;return{x:x-c.scrollX,y:y-c.scrollY}},[x,y]);await page.mouse.click(p.x,p.y)};
 await clickWorld(648,744);await expect(page.locator('#build-preview-info')).toContainText('远离道路');
 expect(await page.evaluate(()=>window.CoupleFit2D.game.scene.getScene('farm').buildPreviewSprite.visible)).toBe(true);
 await clickWorld(504,744);await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.getState().selectedPlot)).toBe('tile-10-15');
 await page.locator('#build-kind').selectOption('lantern');await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.game.scene.getScene('farm').buildPreviewSprite.texture.key)).toBe('lantern');
 await expect.poll(()=>page.evaluate(()=>{const p=window.CoupleFit2D.getState().player;return Math.hypot(p.x-504,p.y-744)}),{timeout:10000}).toBeLessThan(90);
 await expect(page.locator('#build-preview-info')).toContainText('可以放置');expect(await page.evaluate(()=>window.CoupleFit2D.getState().buildings.objects.length)).toBe(0);
 const visible=await page.evaluate(()=>{const s=window.CoupleFit2D.game.scene.getScene('farm'),c=s.cameras.main;return {y:s.buildPreviewSprite.y-c.scrollY,bar:document.querySelector('.actions').getBoundingClientRect().top}});expect(visible.y).toBeLessThan(visible.bar-20);
 await page.locator('#toggle-build').click();expect(await page.evaluate(()=>window.CoupleFit2D.game.scene.getScene('farm').buildPreviewSprite.visible)).toBe(false);
});
test('preview rejects a bench overlapping a neighboring tilled plot',async({page})=>{
 await page.addInitScript(()=>localStorage.setItem('couplefit-farm-terrain-v1',JSON.stringify({schemaVersion:1,revision:1,tiles:['tile-9-15']})));
 await page.goto('/game/');await expect.poll(()=>page.evaluate(()=>Boolean(window.CoupleFit2D?.getState().player))).toBe(true);
 await page.locator('#toggle-build').click();
 const point=await page.evaluate(()=>{const c=window.CoupleFit2D.game.scene.getScene('farm').cameras.main;return{x:504-c.scrollX,y:744-c.scrollY}});
 await page.mouse.click(point.x,point.y);
 await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.getState().selectedPlot)).toBe('tile-10-15');
 await expect(page.locator('#build-preview-info')).toContainText('农田或作物');
 await expect.poll(()=>page.evaluate(()=>{const p=window.CoupleFit2D.getState().player;return Math.hypot(p.x-504,p.y-744)}),{timeout:10000}).toBeLessThan(90);
 await page.locator('#build-place').click();await expect(page.locator('#notice')).toContainText('农田或作物');
 expect(await page.evaluate(()=>window.CoupleFit2D.getState().buildings.objects)).toHaveLength(0);
});

test('building cannot trap the cat at the edge of its navigation clearance',async({page})=>{
 await page.goto('/game/');
 await expect.poll(()=>page.evaluate(()=>Boolean(window.CoupleFit2D?.getState().player))).toBe(true);
 await page.evaluate(()=>{
  const s=window.CoupleFit2D.game.scene.getScene('farm');
  s.player.body.reset(570,744);s.player.setPosition(570,744);
  s.partner.setPosition(850,900);s.cat.setPosition(455,726);
  // Keep the cat at the boundary so the test exercises the two-pixel gap.
  s.catFollow={update:({position})=>({position,moving:false})};
  s.cameras.main.stopFollow();s.cameras.main.centerOn(504,800);
 });
 await page.locator('#toggle-build').click();
 const point=await page.evaluate(()=>{const c=window.CoupleFit2D.game.scene.getScene('farm').cameras.main;return{x:504-c.scrollX,y:744-c.scrollY}});
 await page.mouse.click(point.x,point.y);
 await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.getState().selectedPlot)).toBe('tile-10-15');
 await expect(page.locator('#build-preview-info')).toContainText('先让人物和团团离开');
 const before=await page.evaluate(()=>window.CoupleFit2D.getState().buildings);
 await page.locator('#build-place').click();
 await expect(page.locator('#notice')).toContainText('先让人物和团团离开');
 expect(await page.evaluate(()=>window.CoupleFit2D.getState().buildings)).toEqual(before);
});

test('placement rechecks cat clearance after the building animation',async({page})=>{
 await page.goto('/game/');
 await expect.poll(()=>page.evaluate(()=>Boolean(window.CoupleFit2D?.getState().player))).toBe(true);
 await page.evaluate(()=>{
  const s=window.CoupleFit2D.game.scene.getScene('farm');
  s.player.body.reset(570,744);s.player.setPosition(570,744);
  s.partner.setPosition(850,900);s.cat.setPosition(400,726);
  s.catFollow={update:({position})=>({position,moving:false})};
  s.cameras.main.stopFollow();s.cameras.main.centerOn(504,800);
 });
 await page.locator('#toggle-build').click();
 const point=await page.evaluate(()=>{const c=window.CoupleFit2D.game.scene.getScene('farm').cameras.main;return{x:504-c.scrollX,y:744-c.scrollY}});
 await page.mouse.click(point.x,point.y);
 await expect(page.locator('#build-preview-info')).toContainText('可以放置');
 const before=await page.evaluate(()=>window.CoupleFit2D.getState().buildings);
 await page.locator('#build-place').click();
 await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.game.scene.getScene('farm').actionKind)).toBe('build');
 await page.evaluate(()=>window.CoupleFit2D.game.scene.getScene('farm').cat.setPosition(455,726));
 await expect(page.locator('#notice')).toContainText('先让人物和团团离开');
 expect(await page.evaluate(()=>window.CoupleFit2D.getState().buildings)).toEqual(before);
});
