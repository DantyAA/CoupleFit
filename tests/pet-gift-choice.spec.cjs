const {test,expect}=require('@playwright/test');
const {clickGameWorld,openBuildCategory,readyGame,openGameMenuAction}=require('./helpers/game-world-point.cjs');
const gameUrl=process.env.CF_GAME_TEST_URL||'http://127.0.0.1:5173/game/';
test('farm gift activity leads to choosing a gift without spending it',async({page})=>{
 await page.addInitScript(()=>localStorage.setItem('couplefit-farm-calendar-v2',JSON.stringify({schemaVersion:2,revision:1,inventory:{carrotSeed:4,strawberrySeed:3,pumpkinSeed:2,carrot:1,strawberry:0,pumpkin:0},plots:{},pet:{affection:0,interactions:0,lastAction:null},calendar:{year:1,season:'spring',day:1}})));
 await page.goto(gameUrl);await expect.poll(()=>page.evaluate(()=>Boolean(window.CoupleFit2D?.getState().player))).toBe(true);
 await page.locator('#pet-room').click();
 await page.getByRole('button',{name:'选择一份礼物'}).click();
 const select=page.getByLabel('选择农场礼物');
 const gift=page.getByRole('button',{name:'送收获礼物'});
 await expect(select).toBeFocused();
 await expect(select).toHaveValue('');
 await expect(gift).toBeDisabled();
 const before=await page.evaluate(()=>window.CoupleFit2D.getState().save);
 expect(before.inventory.carrot).toBe(1);
 expect(before.pet.interactions).toBe(0);
 await select.selectOption('carrot');
 await expect(gift).toBeEnabled();
 expect(await page.evaluate(()=>window.CoupleFit2D.getState().save)).toEqual(before);
 await gift.click();
 await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.getState().save.inventory.carrot)).toBe(0);
 await expect(page.getByRole('button',{name:'选择一份礼物'})).toHaveCount(0);
 await expect(gift).toBeDisabled();
});
test('a saved gift is not reported as failed when the care view cannot refresh',async({page})=>{
 await page.addInitScript(()=>localStorage.setItem('couplefit-farm-calendar-v2',JSON.stringify({schemaVersion:2,revision:1,inventory:{carrotSeed:4,strawberrySeed:3,pumpkinSeed:2,carrot:2,strawberry:0,pumpkin:0},plots:{},pet:{affection:0,interactions:0,lastAction:null},calendar:{year:1,season:'spring',day:1}})));
 await page.goto(gameUrl);await expect.poll(()=>page.evaluate(()=>Boolean(window.CoupleFit2D?.getState().player))).toBe(true);
 await page.locator('#pet-room').click();await page.getByLabel('选择农场礼物').selectOption('carrot');
 await page.evaluate(()=>{const activities=document.querySelector('.pet-room-activities');activities.replaceChildren=()=>{throw Error('synthetic render failure')}});
 const gift=page.getByRole('button',{name:'送收获礼物'});await gift.click();
 await expect(page.getByRole('status').filter({hasText:'照护已保存，画面暂未更新'})).toBeVisible();
 await expect(gift).toBeDisabled();
 expect(await page.evaluate(()=>window.CoupleFit2D.getState().save.inventory.carrot)).toBe(1);
 await page.getByRole('button',{name:'关闭宠物照护'}).click();await page.locator('#pet-room').click();
 const select=page.getByLabel('选择农场礼物');
 await expect(select.locator('option')).toHaveText(['请选择一份农场礼物','胡萝卜 · 1 个']);
 await expect(select).toHaveValue('');
 await expect(page.getByRole('button',{name:'送收获礼物'})).toBeDisabled();
});
test('choose a farm harvest to give the cat',async({page})=>{
 await page.addInitScript(()=>{if(!localStorage.getItem('couplefit-farm-calendar-v2'))localStorage.setItem('couplefit-farm-calendar-v2',JSON.stringify({schemaVersion:2,revision:1,inventory:{carrotSeed:4,strawberrySeed:3,pumpkinSeed:2,carrot:1,strawberry:2,pumpkin:0},plots:{},pet:{affection:0,interactions:0,lastAction:null},calendar:{year:1,season:'spring',day:1}}))});
 await page.goto(gameUrl);await expect.poll(()=>page.evaluate(()=>Boolean(window.CoupleFit2D?.getState().player))).toBe(true);
 await page.locator('#pet-room').click();const select=page.getByLabel('选择农场礼物');await select.selectOption('carrot');await page.getByRole('button',{name:'送收获礼物'}).click();
 await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.getState().save.inventory.carrot)).toBe(0);
 await expect(page.getByRole('status').filter({hasText:'胡萝卜变成了一份陪伴礼物'})).toBeVisible();
 expect(await page.evaluate(()=>window.CoupleFit2D.getState().save.inventory.strawberry)).toBe(2);
 const gift=page.getByRole('button',{name:'送收获礼物'});
 await expect(select).toHaveValue('');
 await expect(select.locator('option')).toHaveText(['请选择一份农场礼物','草莓 · 2 个']);
 await expect(gift).toBeDisabled();
 await select.selectOption('strawberry');
 await expect(gift).toBeEnabled();
 expect(await page.evaluate(()=>window.CoupleFit2D.getState().save.inventory.strawberry)).toBe(2);
 await page.reload();
 await expect.poll(()=>page.evaluate(()=>{
   const save=window.CoupleFit2D?.getState().save;
   return save&&{carrot:save.inventory.carrot,strawberry:save.inventory.strawberry,interactions:save.pet.interactions};
 })).toEqual({carrot:0,strawberry:2,interactions:1});
});
test('a changed inventory cannot cause a different gift to be spent',async({page})=>{
 await page.addInitScript(()=>localStorage.setItem('couplefit-farm-calendar-v2',JSON.stringify({schemaVersion:2,revision:1,inventory:{carrotSeed:4,strawberrySeed:3,pumpkinSeed:2,carrot:1,strawberry:2,pumpkin:0},plots:{},pet:{affection:0,interactions:0,lastAction:null},calendar:{year:1,season:'spring',day:1}})));
 await page.goto(gameUrl);await expect.poll(()=>page.evaluate(()=>Boolean(window.CoupleFit2D?.getState().player))).toBe(true);
 await page.locator('#pet-room').click();await page.getByLabel('选择农场礼物').selectOption('carrot');
 await page.evaluate(()=>{const s=window.CoupleFit2D.getState().save;s.revision++;s.inventory.carrot=0;localStorage.setItem('couplefit-farm-calendar-v3',JSON.stringify(s))});
 await page.getByRole('button',{name:'送收获礼物'}).click();await expect(page.getByRole('status').filter({hasText:'照护未保存'})).toBeVisible();
 expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('couplefit-farm-calendar-v3')).inventory.strawberry)).toBe(2);
 await expect(page.getByRole('region',{name:'团团的陪伴记录'})).toContainText('亲密 0 / 100 · 相伴 0 次');
});
test('basic care remains available when there are no harvest gifts',async({page})=>{
 await page.goto(gameUrl);await expect.poll(()=>page.evaluate(()=>Boolean(window.CoupleFit2D?.getState().player))).toBe(true);
 const inventory=await page.evaluate(()=>window.CoupleFit2D.getState().save.inventory);
 await page.locator('#pet-room').click();
 await expect(page.getByRole('button',{name:'送收获礼物'})).toBeDisabled();
 await expect(page.getByLabel('选择农场礼物').locator('option')).toHaveText(['暂时没有可送的收获']);
 await page.getByRole('button',{name:'轻轻摸摸'}).click();await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.getState().save.pet.affection)).toBe(1);
 expect(await page.evaluate(()=>window.CoupleFit2D.getState().save.inventory)).toEqual(inventory);
});
test('touching the cat and keyboard activation give the same local care',async({page})=>{
 await page.goto(gameUrl);await expect.poll(()=>page.evaluate(()=>Boolean(window.CoupleFit2D?.getState().player))).toBe(true);
 await page.locator('#pet-room').click();const cat=page.getByRole('button',{name:'抚摸团团'});await expect(cat.getByRole('img',{name:'银渐层团团的近景'})).toBeVisible();
 await cat.click();await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.getState().save.pet.affection)).toBe(1);
 await expect(page.getByRole('status').filter({hasText:'团团收到了你的温柔抚摸'})).toBeVisible();
 await cat.focus();await page.keyboard.press('Enter');await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.getState().save.pet.affection)).toBe(2);
 await page.reload();await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.getState().save.pet.affection)).toBe(2);
});
test('a cooked meal can become a picnic with the cat without spending a different item',async({page})=>{
 await page.addInitScript(()=>{
  window.petSoupPhotoCrops=[];
  const draw=CanvasRenderingContext2D.prototype.drawImage;
  CanvasRenderingContext2D.prototype.drawImage=function(source,...args){
   if(this.canvas.width===720&&this.canvas.height===480&&args.length===8&&
     (source.currentSrc||source.src||'').includes('cottage-kitchen-atlas-v1')){
    window.petSoupPhotoCrops.push(args.slice(0,4));
   }
   return draw.call(this,source,...args);
  };
 });
 await page.addInitScript(()=>{if(!localStorage.getItem('couplefit-farm-calendar-v2'))localStorage.setItem('couplefit-farm-calendar-v2',JSON.stringify({schemaVersion:2,revision:1,inventory:{carrotSeed:4,strawberrySeed:3,pumpkinSeed:2,carrot:2,strawberry:1,pumpkin:0},plots:{},pet:{affection:0,interactions:0,lastAction:null},calendar:{year:1,season:'spring',day:1}}))});
 await page.goto(gameUrl);await expect.poll(()=>page.evaluate(()=>Boolean(window.CoupleFit2D?.getState().player))).toBe(true);
 await openGameMenuAction(page,'kitchen');await page.getByRole('button',{name:'制作胡萝卜汤'}).click();await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.getState().save.dishes.carrot_soup)).toBe(1);
 await page.locator('#close').click();await page.locator('#pet-room').click();const select=page.getByLabel('选择农场礼物');await select.selectOption('carrot_soup');await page.getByRole('button',{name:'送收获礼物'}).click();
 await expect(page.getByRole('status').filter({hasText:'准备了胡萝卜汤，记录了一次陪伴'})).toBeVisible();
 const result=await page.evaluate(()=>window.CoupleFit2D.getState().save);expect(result.dishes.carrot_soup).toBe(0);expect(result.inventory.strawberry).toBe(1);expect(result.pet.interactions).toBe(1);
 const plate=page.locator('.pet-room-placed-gift .kitchen-object-icon > span');
 await expect(plate).toBeVisible();
 await expect(plate).toHaveCSS('background-image',/cottage-kitchen-atlas-v1/);
 await page.getByRole('button',{name:'给团团留影'}).click();
 await expect(page.getByRole('img',{name:'团团的小屋留影'})).toBeVisible();
 const {actual,expected}=await page.evaluate(async()=>{
  const {KITCHEN_ART_FRAMES}=await import('/game/cooperative-kitchen-art.mjs');
  const {x,y,width,height}=KITCHEN_ART_FRAMES.food_plated;
  return {actual:window.petSoupPhotoCrops,expected:[[x,y,width,height]]};
 });
 expect(actual).toEqual(expected);
 expect(await page.evaluate(()=>window.CoupleFit2D.getState().save)).toEqual(result);
 await page.reload();await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D?.getState().save?.pet.interactions)).toBe(1);
});
test('a stale picnic selection cannot spend a different dish or crop',async({page})=>{
 await page.addInitScript(()=>localStorage.setItem('couplefit-farm-calendar-v2',JSON.stringify({schemaVersion:2,revision:1,inventory:{carrotSeed:4,strawberrySeed:3,pumpkinSeed:2,carrot:2,strawberry:2,pumpkin:0},plots:{},pet:{affection:0,interactions:0,lastAction:null},calendar:{year:1,season:'spring',day:1}})));
 await page.goto(gameUrl);await expect.poll(()=>page.evaluate(()=>Boolean(window.CoupleFit2D?.getState().player))).toBe(true);
 await openGameMenuAction(page,'kitchen');await page.getByRole('button',{name:'制作胡萝卜汤'}).click();await page.locator('#close').click();await page.locator('#pet-room').click();await page.getByLabel('选择农场礼物').selectOption('carrot_soup');
 await page.evaluate(()=>{const s=window.CoupleFit2D.getState().save;s.revision++;s.dishes.carrot_soup=0;localStorage.setItem('couplefit-farm-calendar-v3',JSON.stringify(s))});
 await page.getByRole('button',{name:'送收获礼物'}).click();await expect(page.getByRole('status').filter({hasText:'照护未保存'})).toBeVisible();
 const s=await page.evaluate(()=>JSON.parse(localStorage.getItem('couplefit-farm-calendar-v3')));expect(s.inventory.strawberry).toBe(2);expect(s.pet.interactions).toBe(0);
});

test('care room displays saved affection and updates it only after a successful interaction',async({page})=>{
 await page.goto(gameUrl);await expect.poll(()=>page.evaluate(()=>Boolean(window.CoupleFit2D?.getState().player))).toBe(true);
 await page.locator('#pet-room').click();const bond=page.getByRole('region',{name:'团团的陪伴记录'});await expect(bond).toContainText('亲密 0 / 100 · 相伴 0 次');await expect(page.getByRole('meter',{name:'团团的亲密度'})).toHaveJSProperty('value',0);
 await page.getByRole('button',{name:'轻轻摸摸'}).click();await expect(bond).toContainText('亲密 1 / 100 · 相伴 1 次');await expect(page.getByRole('meter',{name:'团团的亲密度'})).toHaveJSProperty('value',1);
 await page.reload();await expect.poll(()=>page.evaluate(()=>Boolean(window.CoupleFit2D?.getState().player))).toBe(true);await page.locator('#pet-room').click();await expect(page.getByRole('region',{name:'团团的陪伴记录'})).toContainText('亲密 1 / 100 · 相伴 1 次');await page.screenshot({path:test.info().outputPath('cat-bond.png')});
});

test('a real pet interaction can be saved as an optional local keepsake',async({page})=>{
 await page.goto(gameUrl);await expect.poll(()=>page.evaluate(()=>Boolean(window.CoupleFit2D?.getState().player))).toBe(true);await page.locator('#pet-room').click();
 const journal=page.getByRole('region',{name:'小岛陪伴手记'}),save=journal.getByRole('button',{name:'保存这个瞬间：初次相伴'});await expect(save).toBeDisabled();
 await page.getByRole('button',{name:'轻轻摸摸'}).click();await expect(save).toBeEnabled();await save.click();await expect(journal).toContainText('你与团团有了第一次相伴');await journal.screenshot({path:test.info().outputPath('island-journal.png')});
 await page.reload();await expect.poll(()=>page.evaluate(()=>Boolean(window.CoupleFit2D?.getState().player))).toBe(true);await page.locator('#pet-room').click();await expect(page.getByRole('region',{name:'小岛陪伴手记'})).toContainText('你与团团有了第一次相伴');
});

test('damaged keepsake storage is preserved and does not block basic pet care',async({page})=>{
 await page.addInitScript(()=>localStorage.setItem('couplefit-island-memories-v1','{bad'));await page.goto(gameUrl);await expect.poll(()=>page.evaluate(()=>Boolean(window.CoupleFit2D?.getState().player))).toBe(true);await page.locator('#pet-room').click();
 await expect(page.getByRole('region',{name:'小岛陪伴手记'})).toContainText('原内容已保留');await page.getByRole('button',{name:'轻轻摸摸'}).click();await expect(page.getByRole('region',{name:'团团的陪伴记录'})).toContainText('亲密 1 / 100');
 expect(await page.evaluate(()=>localStorage.getItem('couplefit-island-memories-v1'))).toBe('{bad');
});

test('planting leaves a keepsake available even if the crop is later cleared',async({page})=>{
 await page.addInitScript(()=>localStorage.setItem('couplefit-farm-terrain-v1',JSON.stringify({schemaVersion:1,revision:1,tiles:['tile-10-15']})));
 await page.goto(gameUrl);
 await readyGame(page);
 await clickGameWorld(page,504,744);
 await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.getState().selectedPlot)).toBe('tile-10-15');
 await page.getByLabel('打开农事工具').click();
 await page.locator('#plant').click();
 await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.getState().save.plots['tile-10-15']?.crop),{timeout:10000}).toBe('carrot');
 await openGameMenuAction(page,'toggle-build');
 await openBuildCategory(page,'整理土地');
 page.once('dialog',d=>d.accept());await page.locator('#clear-crop').click();await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.getState().save.plots['tile-10-15'])).toBeUndefined();await openGameMenuAction(page,'toggle-build');
 await page.locator('#pet-room').click();const journal=page.getByRole('region',{name:'小岛陪伴手记'}),button=journal.getByRole('button',{name:'保存这个瞬间：菜园的新芽'});await expect(button).toBeEnabled();await button.click();await expect(journal).toContainText('种下一颗种子，小岛的菜园有了新开始');
});

test('nearby care responds to feeding and play without using farm items',async({page})=>{
 await page.goto(gameUrl);
 await expect.poll(()=>page.evaluate(()=>Boolean(window.CoupleFit2D?.getState().player))).toBe(true);
 const inventory=await page.evaluate(()=>window.CoupleFit2D.getState().save.inventory);
 await page.locator('#pet-room').click();
 const sprite=page.locator('.pet-room-cat-sprite');
 const ball=page.getByRole('button',{name:'拨动小布球',includeHidden:true});
 const bowl=page.locator('.pet-room-food-bowl');
 await expect(ball).toBeHidden();
 await expect(bowl).toBeHidden();
 await page.getByRole('button',{name:'喂一点点'}).click();
 await expect(sprite).toHaveCSS('animation-name','cat-care-feed');
 await expect(bowl).toBeVisible();
 await expect.poll(()=>bowl.evaluate(image=>image.complete&&image.naturalWidth>0)).toBe(true);
 await expect(page.getByRole('status').filter({hasText:'团团低头吃了几口。'})).toBeVisible();
 await expect.poll(()=>page.evaluate(()=>performance.getEntriesByType('resource').some(entry=>entry.name.includes('silver-cat-tail-swish')))).toBe(true);
 await page.getByRole('button',{name:'陪团团玩'}).click();
 await expect(bowl).toBeHidden();
 await expect.poll(()=>page.locator('.pet-room-portrait-stage').evaluate(stage=>[
   getComputedStyle(stage.querySelector('.pet-room-cat-sprite')).animationName,
   getComputedStyle(stage.querySelector('.pet-room-play-ball')).animationName,
 ])).toEqual(['cat-care-play, cat-tail-swish','pet-room-ball-roll']);
 await expect(sprite).toHaveCSS('background-image',/silver-cat-tail-swish/);
 await expect(page.getByRole('status').filter({hasText:'你陪团团玩了一会儿。'})).toBeVisible();
 const saved=await page.evaluate(()=>window.CoupleFit2D.getState().save);
 expect(saved.inventory).toEqual(inventory);
 expect(saved.pet.interactions).toBe(2);
 await expect(ball).toHaveCSS('animation-name','none');
 await expect(ball).toBeVisible();
 await expect(ball).toHaveCSS('width','44px');
 await ball.focus();
 await page.keyboard.press('Enter');
 await expect(ball).toHaveCSS('animation-name','pet-room-ball-roll');
 await expect(page.getByRole('status').filter({hasText:'你拨了拨小布球。'})).toBeVisible();
 await expect(ball).toHaveCSS('animation-name','none');
 expect(await page.evaluate(()=>window.CoupleFit2D.getState().save)).toEqual(saved);
 await page.getByRole('button',{name:'喂一点点'}).click();
 await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.getState().save.pet.interactions)).toBe(3);
 await expect(ball).toBeHidden();
});

test('reduced motion keeps the saved care and skips the portrait animation',async({page})=>{
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.goto(gameUrl);
 await expect.poll(()=>page.evaluate(()=>Boolean(window.CoupleFit2D?.getState().player))).toBe(true);
 await page.locator('#pet-room').click();
 await page.getByRole('button',{name:'陪团团玩'}).click();
 await expect(page.getByRole('status').filter({hasText:'你陪团团玩了一会儿。'})).toBeVisible();
 await expect(page.locator('.pet-room-cat-sprite')).toHaveCSS('animation-name','none');
 await expect(page.locator('.pet-room-cat-sprite')).toHaveCSS('background-image',/silver-cat-blink/);
 const ball=page.getByRole('button',{name:'拨动小布球'});
 await expect(ball).toBeVisible();
 await expect(ball).toHaveCSS('animation-name','none');
 const saved=await page.evaluate(()=>window.CoupleFit2D.getState().save);
 expect(saved.pet.interactions).toBe(1);
 await ball.click();
 await expect(page.getByRole('status').filter({hasText:'你拨了拨小布球。'})).toBeVisible();
 await expect(ball).toBeVisible();
 await expect(ball).toHaveCSS('animation-name','none');
 await expect(page.locator('.pet-room-cat-sprite')).toHaveCSS('animation-name','none');
 expect(await page.evaluate(()=>window.CoupleFit2D.getState().save)).toEqual(saved);
});
