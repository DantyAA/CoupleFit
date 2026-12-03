const {clickGameWorld}=require('./helpers/game-world-point.cjs');
const {test,expect}=require('@playwright/test');
test.use({baseURL:'http://127.0.0.1:5173'});
test('crop indicators use transparent bitmap textures',async({page})=>{
 await page.goto('/game/');await expect.poll(()=>page.evaluate(()=>Boolean(window.CoupleFit2D?.getState().player))).toBe(true);
 const textures=await page.evaluate(()=>{
  const scene=window.CoupleFit2D.game.scene.getScene('farm');
  return ['crop-thirsty','crop-ready'].map(key=>{
   const image=scene.textures.get(key).getSourceImage();const canvas=document.createElement('canvas');canvas.width=64;canvas.height=64;
   const ctx=canvas.getContext('2d');ctx.drawImage(image,0,0,64,64);
   return {width:image.width,height:image.height,corner:[...ctx.getImageData(0,0,1,1).data],center:[...ctx.getImageData(32,32,1,1).data]};
  });
 });
 for(const texture of textures){expect([texture.width,texture.height]).toEqual([64,64]);expect(texture.corner[3]).toBe(0);expect(texture.center[3]).toBeGreaterThan(200);expect(Math.max(...texture.center.slice(0,3))).toBeGreaterThan(100)}
});
test('field indicators follow watering, the next day, harvest and reload',async({page})=>{
 await page.addInitScript(()=>{if(!localStorage.getItem('couplefit-farm-calendar-v2'))localStorage.setItem('couplefit-farm-calendar-v2',JSON.stringify({schemaVersion:2,revision:1,inventory:{carrotSeed:4,strawberrySeed:3,pumpkinSeed:2,carrot:0,strawberry:0,pumpkin:0},plots:{'tile-10-15':{crop:'carrot',watered:1,wateredToday:false},'tile-9-15':{crop:'carrot',watered:1,wateredToday:true},'field-4':{crop:'carrot',watered:2,wateredToday:false}},pet:{affection:0,interactions:0,lastAction:null},calendar:{year:1,season:'spring',day:1}}))});
 await page.goto('/game/');await expect.poll(()=>page.evaluate(()=>Boolean(window.CoupleFit2D?.getState().player))).toBe(true);
 const state=()=>page.evaluate(()=>{const m=window.CoupleFit2D.game.scene.getScene('farm').cropIndicators;return Object.fromEntries(['tile-10-15','tile-9-15','field-4'].map(id=>{const s=m.get(id);return [id,s?.visible?s.texture.key:null]}))});
 expect(await state()).toEqual({'tile-10-15':'crop-thirsty','tile-9-15':null,'field-4':'crop-ready'});
 await page.locator('#game-date').click();await expect(page.locator('#day-farm-summary')).toContainText('1 块待浇水 · 1 块已浇水 · 1 块可收获');await page.locator('#close').click();
 await clickGameWorld(page,504,744);
 await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.getState().selectedPlot)).toBe('tile-10-15');
 await page.locator('[data-context-action="water"]').click();await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.getState().save.plots['tile-10-15'].wateredToday),{timeout:10000}).toBe(true);
 expect((await state())['tile-10-15']).toBeNull();
 await page.locator('#game-date').click();await expect(page.locator('#day-farm-summary')).toContainText('0 块待浇水 · 2 块已浇水 · 1 块可收获');await page.locator('#next-day').click();
 await expect.poll(async()=>(await state())['tile-10-15']).toBe('crop-ready');expect((await state())['tile-9-15']).toBe('crop-ready');await expect(page.locator('#plot-info')).toContainText('收获 3 个（当季 +1）');
 await clickGameWorld(page,504,744);await page.locator('[data-context-action="harvest"]').click();await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.getState().save.plots['tile-10-15']),{timeout:10000}).toBeUndefined();
 expect((await state())['tile-10-15']).toBeNull();expect(await page.evaluate(()=>window.CoupleFit2D.getState().save.inventory.carrot)).toBe(3);
 await page.reload();await expect.poll(()=>page.evaluate(()=>Boolean(window.CoupleFit2D?.getState().player))).toBe(true);
 expect((await state())['tile-10-15']).toBeNull();expect((await state())['tile-9-15']).toBe('crop-ready');
});

test('calendar guides the player to crops without automatically watering or harvesting',async({page})=>{
 await page.addInitScript(()=>localStorage.setItem('couplefit-farm-calendar-v2',JSON.stringify({schemaVersion:2,revision:1,inventory:{carrotSeed:4,strawberrySeed:3,pumpkinSeed:2,carrot:0,strawberry:0,pumpkin:0},plots:{'tile-10-15':{crop:'carrot',watered:1,wateredToday:false},'field-4':{crop:'carrot',watered:2,wateredToday:false}},pet:{affection:0,interactions:0,lastAction:null},calendar:{year:1,season:'spring',day:1}})));
 await page.goto('/game/');await expect.poll(()=>page.evaluate(()=>Boolean(window.CoupleFit2D?.getState().player))).toBe(true);const before=await page.evaluate(()=>window.CoupleFit2D.getState().save);
 await page.locator('#game-date').click();await page.getByRole('button',{name:'去照看待浇水的作物'}).click();
 await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.getState().selectedPlot)).toBe('tile-10-15');await expect(page.locator('#dialog')).not.toHaveAttribute('open');
 await expect.poll(()=>page.evaluate(()=>{const p=window.CoupleFit2D.getState().player;return Math.min(Math.hypot(p.x-446,p.y-744),Math.hypot(p.x-562,p.y-744))}),{timeout:10000}).toBeLessThan(18);
 expect(await page.evaluate(()=>window.CoupleFit2D.getState().save)).toEqual(before);
 await page.locator('#game-date').click();await page.getByRole('button',{name:'去看看成熟的作物'}).click();
 await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.getState().selectedPlot)).toBe('field-4');expect(await page.evaluate(()=>window.CoupleFit2D.getState().save)).toEqual(before);
});

test('calendar-guided movement reaches the plot under irregular frame timing',async({page})=>{
 await page.addInitScript(()=>localStorage.setItem('couplefit-farm-calendar-v2',JSON.stringify({schemaVersion:2,revision:1,inventory:{carrotSeed:4,strawberrySeed:3,pumpkinSeed:2,carrot:0,strawberry:0,pumpkin:0},plots:{'tile-10-15':{crop:'carrot',watered:1,wateredToday:false}},pet:{affection:0,interactions:0,lastAction:null},calendar:{year:1,season:'spring',day:1}})));
 await page.goto('/game/');await expect.poll(()=>page.evaluate(()=>Boolean(window.CoupleFit2D?.getState().player))).toBe(true);await page.locator('#game-date').click();await page.getByRole('button',{name:'去照看待浇水的作物'}).click();
 await page.evaluate(()=>{window.testFrameLoad=setInterval(()=>{const end=performance.now()+75;while(performance.now()<end){}},150)});
 try{await expect.poll(()=>page.evaluate(()=>{const p=window.CoupleFit2D.getState().player;return Math.min(Math.hypot(p.x-446,p.y-744),Math.hypot(p.x-562,p.y-744))}),{timeout:15000}).toBeLessThan(16)}finally{await page.evaluate(()=>clearInterval(window.testFrameLoad))}
 expect(await page.evaluate(()=>window.CoupleFit2D.getState().save.plots['tile-10-15'].wateredToday)).toBe(false);
});
