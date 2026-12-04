const {test,expect}=require('@playwright/test');
const {readyGame}=require('./helpers/game-world-point.cjs');

const gameUrl=process.env.CF_GAME_TEST_URL || 'http://127.0.0.1:5173/game/';
const listPhotos=page=>page.evaluate(()=>new Promise((resolve,reject)=>{
  const request=indexedDB.open('couplefit-island-album-v1',1);
  request.onupgradeneeded=()=>{
    request.transaction.abort();
    resolve(0);
  };
  request.onerror=()=>reject(request.error);
  request.onsuccess=()=>{
    const db=request.result;
    const count=db.transaction('photos','readonly').objectStore('photos').count();
    count.onsuccess=()=>{db.close();resolve(count.result);};
    count.onerror=()=>{db.close();reject(count.error);};
  };
}));

test('a portrait includes the saved gift and the free feeding bowl without spending again',async({page})=>{
  await page.addInitScript(()=>{
    window.petPortraitProps=[];
    const draw=CanvasRenderingContext2D.prototype.drawImage;
    CanvasRenderingContext2D.prototype.drawImage=function(source,...args){
      if(this.canvas.width===720&&this.canvas.height===480&&args.length===4){
        const name=(source.currentSrc||source.src||'').match(/\b(pet-food-bowl|inventory-carrot)\b/)?.[1];
        if(name)window.petPortraitProps.push(name);
      }
      return draw.call(this,source,...args);
    };
    if (localStorage.getItem('couplefit-farm-calendar-v2')) return;
    localStorage.setItem('couplefit-farm-calendar-v2',JSON.stringify({
      schemaVersion:2,revision:1,inventory:{carrotSeed:4,strawberrySeed:3,pumpkinSeed:2,carrot:1,strawberry:0,pumpkin:0},
      plots:{},pet:{affection:0,interactions:0,lastAction:null},calendar:{year:1,season:'spring',day:1}
    }));
  });
  await page.goto(gameUrl);
  await readyGame(page);
  await page.locator('#pet-room').click();
  await page.getByLabel('选择农场礼物').selectOption('carrot');
  await page.getByRole('button',{name:'送收获礼物'}).click();
  await expect(page.locator('.pet-room-placed-gift')).toBeVisible();
  const afterGift=await page.evaluate(()=>window.CoupleFit2D.getState().save);
  expect(afterGift.inventory.carrot).toBe(0);
  await page.getByRole('button',{name:'喂一点点'}).click();
  await expect(page.locator('.pet-room-food-bowl')).toBeVisible();
  const beforePhoto=await page.evaluate(()=>window.CoupleFit2D.getState().save);
  expect(beforePhoto.inventory).toEqual(afterGift.inventory);

  const photo=page.getByRole('region',{name:'团团留影'});
  await photo.getByRole('button',{name:'给团团留影'}).click();
  const image=photo.getByRole('img',{name:'团团的小屋留影'});
  await expect(image).toBeVisible();
  await expect.poll(()=>image.evaluate(img=>img.naturalWidth)).toBe(720);
  expect(await page.evaluate(()=>window.petPortraitProps)).toEqual(['pet-food-bowl','inventory-carrot']);
  expect(await listPhotos(page)).toBe(0);
  const save=photo.getByRole('button',{name:'收入本机相册'});
  await save.click();
  await expect(photo.getByRole('status')).toHaveText('已收入本机相册。');
  await expect(save).toBeDisabled();
  expect(await listPhotos(page)).toBe(1);
  expect(await page.evaluate(()=>window.CoupleFit2D.getState().save)).toEqual(beforePhoto);
  await page.reload();
  await readyGame(page);
  expect(await listPhotos(page)).toBe(1);
});

test('a journal guide leads to a real free interaction and a saved keepsake',async({page})=>{
  await page.addInitScript(()=>{
    if(localStorage.getItem('couplefit-farm-calendar-v2'))return;
    localStorage.setItem('couplefit-farm-calendar-v2',JSON.stringify({
      schemaVersion:2,revision:1,inventory:{carrotSeed:4,strawberrySeed:3,pumpkinSeed:2,carrot:1,strawberry:0,pumpkin:0},
      plots:{},pet:{affection:0,interactions:0,lastAction:null},calendar:{year:1,season:'spring',day:1}
    }));
  });
  await page.goto(gameUrl);
  await readyGame(page);
  await page.locator('#pet-room').click();
  const journal=page.getByRole('region',{name:'小岛陪伴手记'});
  const welcome=page.locator('.pet-room-description');
  await expect(welcome.getByRole('button')).toHaveCount(0);
  const record=journal.getByRole('button',{name:'保存这个瞬间：初次相伴'});
  await expect(record).toBeDisabled();
  const before=await page.evaluate(()=>window.CoupleFit2D.getState().save);
  await journal.getByRole('button',{name:'摸摸团团'}).click();
  await expect(record).toBeEnabled();
  await record.click();
  await expect(journal.getByText('你与团团有了第一次相伴，小岛添了一份温柔。')).toBeVisible();
  const after=await page.evaluate(()=>window.CoupleFit2D.getState().save);
  expect(after.pet.interactions).toBe(before.pet.interactions+1);
  expect(after.inventory).toEqual(before.inventory);
  await journal.getByRole('button',{name:'保存这个瞬间：一份收获'}).click();
  await expect(welcome.getByRole('button',{name:'查看手记：一份收获'})).toBeVisible();

  await page.reload();
  await readyGame(page);
  await page.locator('#pet-room').click();
  await expect(journal.getByText('你与团团有了第一次相伴，小岛添了一份温柔。')).toBeVisible();
  await expect(welcome).toContainText('最近收进手记的是《一份收获》。');
  await welcome.getByRole('button',{name:'查看手记：一份收获'}).click();
  await expect(journal.getByRole('article').filter({hasText:'把收获放进背包'})).toBeFocused();
  await page.evaluate(()=>{
    const key='couplefit-island-memories-v1';
    const oldValue=localStorage.getItem(key);
    localStorage.removeItem(key);
    window.dispatchEvent(new StorageEvent('storage',{key,oldValue,newValue:null,storageArea:localStorage}));
  });
  await expect(welcome.getByRole('button')).toHaveCount(0);
  await expect(welcome).toContainText('团团还记得上次的温柔抚摸。');
});

test('the shutter keeps Tuantuan’s visible blink frame from the original sheet',async({page})=>{
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.addInitScript(()=>{
    window.petPhotoFrames=[];
    const draw=CanvasRenderingContext2D.prototype.drawImage;
    CanvasRenderingContext2D.prototype.drawImage=function(source,...args){
      if(this.canvas.width===720&&this.canvas.height===480&&args.length===8&&
        (source.currentSrc||source.src||'').includes('silver-cat-blink')){
        window.petPhotoFrames.push({offset:args[0],frameWidth:args[2]});
      }
      return draw.call(this,source,...args);
    };
  });
  await page.goto(gameUrl);
  await readyGame(page);
  await page.locator('#pet-room').click();
  await page.getByRole('button',{name:'抚摸团团'}).click();
  const sprite=page.locator('.pet-room-cat-sprite');
  await expect(sprite).toHaveAttribute('data-reaction','pet');
  const shutter=await page.getByRole('button',{name:'给团团留影'}).elementHandle();
  const atShutter=await sprite.evaluate(async (node,shutter)=>{
    const blink=node.getAnimations().find(animation=>animation.animationName==='cat-care-pet');
    blink.pause();
    await blink.ready;
    blink.currentTime=560;
    await new Promise(resolve=>requestAnimationFrame(resolve));
    const position=getComputedStyle(node).backgroundPositionX;
    shutter.click();
    blink.currentTime=0;
    return position;
  },shutter);
  expect(parseFloat(atShutter)).toBeCloseTo(66.6667);
  await expect(page.getByRole('img',{name:'团团的小屋留影'})).toBeVisible();
  expect(await page.evaluate(()=>window.petPhotoFrames)).toEqual([{offset:1086,frameWidth:543}]);
});

test('the shutter captures the visible approved tail frame',async({page})=>{
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.addInitScript(()=>{
    // The integrated farm loads more than the browser's default 250 entries.
    performance.setResourceTimingBufferSize(2000);
    window.petTailFrames=[];
    const draw=CanvasRenderingContext2D.prototype.drawImage;
    CanvasRenderingContext2D.prototype.drawImage=function(source,...args){
      if(this.canvas.width===720&&this.canvas.height===480&&args.length===8&&
        (source.currentSrc||source.src||'').includes('silver-cat-tail-swish')){
        window.petTailFrames.push({offset:args[0],frameWidth:args[2]});
      }
      return draw.call(this,source,...args);
    };
  });
  await page.goto(gameUrl);
  await readyGame(page);
  await page.locator('#pet-room').click();
  await expect.poll(()=>page.evaluate(()=>performance.getEntriesByType('resource')
    .some(entry=>entry.name.includes('silver-cat-tail-swish')))).toBe(true);
  await page.getByRole('button',{name:'陪团团玩'}).click();
  const sprite=page.locator('.pet-room-cat-sprite');
  await expect(sprite).toHaveCSS('background-image',/silver-cat-tail-swish/);
  const shutter=await page.getByRole('button',{name:'给团团留影'}).elementHandle();
  const {index,unapprovedFrame}=await sprite.evaluate(async (node,shutter)=>{
    const {readPetPortraitFrame}=await import('/game/pet-portrait.mjs');
    const tail=node.getAnimations().find(animation=>animation.animationName==='cat-tail-swish');
    tail.pause();
    await tail.ready;
    tail.currentTime=630;
    await new Promise(resolve=>requestAnimationFrame(resolve));
    const {backgroundImage,backgroundPositionX}=getComputedStyle(node);
    const index=Math.round(parseFloat(backgroundPositionX)*8/100);
    shutter.click();
    node.style.backgroundImage=backgroundImage.replace(/\.webp(?=["')])/,'.webp?unapproved=1');
    const unapprovedFrame=readPetPortraitFrame(node);
    node.style.removeProperty('background-image');
    return {index,unapprovedFrame};
  },shutter);
  expect(index).toBeGreaterThan(0);
  expect(index).toBeLessThan(8);
  expect(unapprovedFrame).toBe(0);
  await expect(page.getByRole('img',{name:'团团的小屋留影'})).toBeVisible();
  expect(await page.evaluate(()=>window.petTailFrames)).toEqual([{offset:index*543,frameWidth:543}]);
});
