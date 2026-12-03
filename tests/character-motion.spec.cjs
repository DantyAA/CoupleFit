const {test, expect} = require('@playwright/test');

test('upward movement uses a back-facing walk and turning switches to the side', async ({page}) => {
  await page.goto('http://127.0.0.1:5173/game/');
  await expect.poll(() => page.evaluate(() => Boolean(window.CoupleFit2D?.getState().player))).toBe(true);
  await expect.poll(() => page.evaluate(() => window.CoupleFit2D.game.scene.getScene('farm').player.texture.key)).toBe('male');
  await page.keyboard.down('ArrowUp');
  await expect.poll(() => page.evaluate(() => window.CoupleFit2D.game.scene.getScene('farm').walkSprite?.anims.currentAnim?.key)).toBe('walk-male-back');
  await page.keyboard.up('ArrowUp');
  await expect.poll(() => page.evaluate(() => window.CoupleFit2D.game.scene.getScene('farm').player.texture.key)).toBe('male-idle-back');
  await page.locator('#help').click();await page.locator('#close').click();
  await expect.poll(() => page.evaluate(() => window.CoupleFit2D.game.scene.getScene('farm').player.texture.key)).toBe('male-idle-back');
  await page.keyboard.down('ArrowRight');
  await expect.poll(() => page.evaluate(() => window.CoupleFit2D.game.scene.getScene('farm').walkSprite?.anims.currentAnim?.key)).toBe('walk-male');
  await page.keyboard.up('ArrowRight');
  await expect.poll(() => page.evaluate(() => Boolean(window.CoupleFit2D.game.scene.getScene('farm').walkSprite))).toBe(false);
  await expect.poll(() => page.evaluate(() => window.CoupleFit2D.game.scene.getScene('farm').player.texture.key)).toBe('male-idle-side');
  await page.keyboard.down('ArrowDown');
  await expect.poll(() => page.evaluate(() => window.CoupleFit2D.game.scene.getScene('farm').walkSprite?.anims.currentAnim?.key)).toBe('walk-male-front');
  await page.keyboard.up('ArrowDown');
});

test('companion retains a side-facing idle after walking east', async ({page}) => {
  await page.goto('http://127.0.0.1:5173/game/');
  await expect.poll(() => page.evaluate(() => Boolean(window.CoupleFit2D?.getState().player))).toBe(true);
  await page.evaluate(() => {
    const s=window.CoupleFit2D.game.scene.getScene('farm');
    s.player.setPosition(1000,1200);s.player.body.reset(1000,1200);
    s.partner.setPosition(800,1200);s.partnerMotion.reset({x:800,y:1200});
  });
  await expect.poll(() => page.evaluate(() => {const s=window.CoupleFit2D.game.scene.getScene('farm');return !s.companionWalk&&s.partner.texture.key==='female-idle-side'}),{timeout:10000}).toBe(true);
});

test('companion uses her back-facing walk while following north', async ({page}) => {
  await page.goto('http://127.0.0.1:5173/game/');
  await expect.poll(() => page.evaluate(() => Boolean(window.CoupleFit2D?.getState().player))).toBe(true);
  await page.evaluate(() => {
    const s=window.CoupleFit2D.game.scene.getScene('farm');
    s.player.setPosition(800,1000);s.player.body.reset(800,1000);
    s.partner.setPosition(800,1200);s.partnerMotion.reset({x:800,y:1200});
  });
  await expect.poll(() => page.evaluate(() => window.CoupleFit2D.game.scene.getScene('farm').companionWalk?.anims.currentAnim?.key)).toBe('walk-female-back');
  await expect.poll(() => page.evaluate(() => {const s=window.CoupleFit2D.game.scene.getScene('farm');return !s.companionWalk&&s.partner.texture.key==='female-idle-back'}),{timeout:10000}).toBe(true);
});

test('companion uses a front-facing walk with alternating steps while following south', async ({page}) => {
  await page.goto('http://127.0.0.1:5173/game/');
  await expect.poll(() => page.evaluate(() => Boolean(window.CoupleFit2D?.getState().player))).toBe(true);
  await page.evaluate(() => {
    const s=window.CoupleFit2D.game.scene.getScene('farm');
    s.player.setPosition(800,1200);s.player.body.reset(800,1200);
    s.partner.setPosition(800,800);s.partnerMotion.reset({x:800,y:800});
  });
  await expect.poll(() => page.evaluate(() => window.CoupleFit2D.game.scene.getScene('farm').companionWalk?.anims.currentAnim?.key)).toBe('walk-female-front');
  const frames = await page.evaluate(() => new Promise(resolve => {
    const seen = []; const timer = setInterval(() => {
      const walk=window.CoupleFit2D.game.scene.getScene('farm').companionWalk;
      if (walk?.anims.currentAnim?.key==='walk-female-front') seen.push({frame:Number(walk.frame.name),flip:walk.flipX});
    }, 30);
    setTimeout(() => { clearInterval(timer); resolve(seen); }, 1200);
  }));
  expect(new Set(frames.map(item => item.frame))).toEqual(new Set([0,1,2,3]));
  expect(frames.every(item => !item.flip)).toBe(true);
});

test('walking pose follows movement, stops when blocked, and preserves action facing', async ({page}) => {
  await page.goto('http://127.0.0.1:5173/game/');
  await expect.poll(() => page.evaluate(() => Boolean(window.CoupleFit2D?.getState().player))).toBe(true);
  await page.keyboard.down('ArrowLeft');
  await expect.poll(() => page.evaluate(() => {
    const s=window.CoupleFit2D.game.scene.getScene('farm');
    return Boolean(s.walkSprite && s.walkSprite.flipX);
  })).toBe(true);
  // A motionless body models sustained contact with an obstacle while input remains held.
  await page.evaluate(() => { window.CoupleFit2D.game.scene.getScene('farm').player.body.moves=false; });
  await expect.poll(() => page.evaluate(() => Boolean(window.CoupleFit2D.game.scene.getScene('farm').walkSprite))).toBe(false);
  await page.keyboard.up('ArrowLeft');
  await expect.poll(() => page.evaluate(() => window.CoupleFit2D.game.scene.getScene('farm').keys.LEFT.isDown)).toBe(false);
  await page.evaluate(() => {
    const s=window.CoupleFit2D.game.scene.getScene('farm');
    s.player.body.moves=true;
    s.playFarmAction('till',{x:s.player.x+50,y:s.player.y});
  });
  await expect.poll(() => page.evaluate(() => Boolean(window.CoupleFit2D.game.scene.getScene('farm').actionSprite))).toBe(false);
  expect(await page.evaluate(() => window.CoupleFit2D.game.scene.getScene('farm').player.flipX)).toBe(false);
});

test('switching away clears held controls and stops automatic navigation', async ({page}) => {
  await page.goto('http://127.0.0.1:5173/game/');
  await expect.poll(() => page.evaluate(() => Boolean(window.CoupleFit2D?.getState().player))).toBe(true);
  await page.keyboard.down('ArrowLeft');
  await expect.poll(() => page.evaluate(() => window.CoupleFit2D.game.scene.getScene('farm').player.body.velocity.length())).toBeGreaterThan(0);
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  await expect.poll(() => page.evaluate(() => {
    const scene=window.CoupleFit2D.game.scene.getScene('farm');
    return {velocity:scene.player.body.velocity.length(),held:scene.keys.LEFT.isDown};
  })).toEqual({velocity:0,held:false});
  await page.keyboard.up('ArrowLeft');
  await page.evaluate(() => { const s=window.CoupleFit2D.game.scene.getScene('farm'); s.dirs.right=true; window.CoupleFit2D.moveTo(s.player.x+150,s.player.y); window.dispatchEvent(new Event('blur')); });
  expect(await page.evaluate(() => ({destination:window.CoupleFit2D.getState().destination,dirs:window.CoupleFit2D.game.scene.getScene('farm').dirs}))).toEqual({destination:null,dirs:{}});
});

test('touch controls stop on cancel and preserve another finger holding the same direction',async({page})=>{
 await page.goto('http://127.0.0.1:5173/game/');
 await expect.poll(()=>page.evaluate(()=>Boolean(window.CoupleFit2D?.getState().player))).toBe(true);
 await page.locator('#toggle-dpad').click();
 const button=page.locator('[data-dir=right]');
 await button.evaluate(el=>{el.setPointerCapture=()=>{}});
 const fire=(type,id)=>button.dispatchEvent(type,{pointerId:id,pointerType:'touch',button:0,bubbles:true});
 await fire('pointerdown',11);await fire('pointerdown',12);
 await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.game.scene.getScene('farm').dirs.right)).toBe(true);
 await fire('pointerup',11);
 expect(await page.evaluate(()=>window.CoupleFit2D.game.scene.getScene('farm').dirs.right)).toBe(true);
 await fire('pointercancel',12);
 await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.game.scene.getScene('farm').dirs.right)).toBe(false);
 await fire('pointerdown',13);await page.locator('#toggle-dpad').click();
 await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.game.scene.getScene('farm').player.body.velocity.length())).toBe(0);
 await page.locator('#toggle-dpad').click();await fire('pointerdown',14);await fire('lostpointercapture',13);
 expect(await page.evaluate(()=>window.CoupleFit2D.game.scene.getScene('farm').dirs.right)).toBe(true);
 await fire('lostpointercapture',14);
 await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.game.scene.getScene('farm').dirs.right)).toBe(false);
});

test('farm action restores the same side-facing pose immediately when completed or interrupted', async ({page}) => {
  await page.goto('http://127.0.0.1:5173/game/');
  await expect.poll(() => page.evaluate(() => Boolean(window.CoupleFit2D?.getState().player))).toBe(true);
  const completed = await page.evaluate(() => new Promise(resolve => {
    const s = window.CoupleFit2D.game.scene.getScene('farm');
    s.player.setTexture('male-idle-back');
    s.playFarmAction('till', {x:s.player.x-40,y:s.player.y}, () => resolve({texture:s.player.texture.key,flip:s.player.flipX,visible:s.player.visible}));
  }));
  expect(completed).toEqual({texture:'male-idle-side',flip:true,visible:true});
  const interrupted = await page.evaluate(() => {
    const s = window.CoupleFit2D.game.scene.getScene('farm');
    s.player.setTexture('male');
    s.playFarmAction('water', {x:s.player.x+40,y:s.player.y});
    s.stopFarmAction();
    return {texture:s.player.texture.key,flip:s.player.flipX,visible:s.player.visible};
  });
  expect(interrupted).toEqual({texture:'male-idle-side',flip:false,visible:true});
});

test('planting scatters seeds toward the plot from either side', async ({page}) => {
  await page.goto('http://127.0.0.1:5173/game/');
  await expect.poll(() => page.evaluate(() => Boolean(window.CoupleFit2D?.getState().player))).toBe(true);
  const poses = await page.evaluate(() => {
    const s = window.CoupleFit2D.game.scene.getScene('farm');
    return [-58, 58].map(offset => {
      s.playFarmAction('plant', {x:s.player.x+offset,y:s.player.y});
      const pose = {offset, actionFlip:s.actionSprite.flipX, idleFlip:s.player.flipX};
      s.stopFarmAction();
      return pose;
    });
  });
  // The source art scatters to the left; the side-facing idle art faces right.
  expect(poses).toEqual([
    {offset:-58, actionFlip:false, idleFlip:true},
    {offset:58, actionFlip:true, idleFlip:false},
  ]);
});

test('hoe and watering actions return through a recovery pose before completing', async ({page}) => {
  await page.goto('http://127.0.0.1:5173/game/');
  await expect.poll(() => page.evaluate(() => Boolean(window.CoupleFit2D?.getState().player))).toBe(true);
  for (const [action, expected] of [['till', [0,1,2,3,2,0]], ['water', [0,1,2,1,3]]]) {
    const result = await page.evaluate(action => new Promise(resolve => {
      const s = window.CoupleFit2D.game.scene.getScene('farm');
      const seen = [];
      s.playFarmAction(action, {x:s.player.x+40,y:s.player.y}, () => resolve({seen, visible:s.player.visible}));
      seen.push(Number(s.actionSprite.frame.name));
      s.actionSprite.on('animationupdate', (_animation, frame) => seen.push(Number(frame.frame.name)));
    }), action);
    expect(result.seen).toEqual(expected);
    expect(result.visible).toBe(true);
  }
});

test('initial hint clears without hiding later action feedback', async ({page}) => {
  await page.goto('http://127.0.0.1:5173/game/');
  await expect(page.locator('#notice')).toHaveText('点击草地选择，走近后锄地种植。');
  await expect(page.locator('#notice')).toBeHidden({timeout:6000});
  await page.locator('#till').click();
  await expect(page.locator('#notice')).toBeVisible();
  await expect(page.locator('#notice')).toContainText('先点击');
  await expect(page.locator('#notice')).toBeHidden({timeout:6000});
});
