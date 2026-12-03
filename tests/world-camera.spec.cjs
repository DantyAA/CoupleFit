const {test,expect}=require('@playwright/test');
const {readyGame,clickGameWorld,gameWorldPoint,openGameMenuAction}=require('./helpers/game-world-point.cjs');
const url='http://127.0.0.1:5173/game/';
const raw=page=>page.evaluate(()=>JSON.stringify({...localStorage}));
const state=page=>page.evaluate(()=>{const s=window.CoupleFit2D.game.scene.getScene('farm'),c=s.cameras.main;return {x:s.player.x,y:s.player.y,scrollX:c.scrollX,scrollY:c.scrollY,zoom:c.zoom,follows:Boolean(c._follow),free:s.cameraFree}});
async function setup(page){await page.goto(url);await readyGame(page);await page.evaluate(()=>{const s=window.CoupleFit2D.game.scene.getScene('farm');s.player.setPosition(2400,1600);s.player.body.reset(2400,1600);s.cameras.main.centerOn(2400,1755)});await page.waitForTimeout(150);}
async function drag(page){const v=page.viewportSize(),start={x:v.width*.4,y:v.height*.55};expect(await page.evaluate(p=>document.elementFromPoint(p.x,p.y)?.tagName,start)).toBe('CANVAS');await page.mouse.move(start.x,start.y);await page.mouse.down();await page.mouse.move(start.x+70,start.y+65,{steps:12});await page.mouse.up();}

test('farm drag pans without walking or saving, then tap walks in the free view until explicit recenter',async({page})=>{
 await setup(page);const before=await state(page),saved=await raw(page);await drag(page);
 await expect(page.locator('#camera-return')).toBeVisible();const moved=await state(page);
 expect(Math.hypot(moved.scrollX-before.scrollX,moved.scrollY-before.scrollY)).toBeGreaterThan(50);expect(Math.hypot(moved.x-before.x,moved.y-before.y)).toBeLessThan(1);expect(moved.free).toBe(true);expect(moved.follows).toBe(false);expect(await raw(page)).toBe(saved);
 await clickGameWorld(page,2460,1680);
 await expect.poll(async()=>{const p=await state(page);return Math.hypot(p.x-2460,p.y-1680)},{timeout:10000}).toBeLessThan(10);
 const walked=await state(page);expect(walked.follows).toBe(false);expect(walked.scrollX).toBeCloseTo(moved.scrollX,1);expect(walked.scrollY).toBeCloseTo(moved.scrollY,1);expect(await raw(page)).toBe(saved);
 await page.locator('#camera-return').click();await expect(page.locator('#camera-return')).toBeHidden();expect((await state(page)).follows).toBe(true);expect(await raw(page)).toBe(saved);
});

test('farm wheel zoom keeps its pointer anchor and respects zoom limits without spending',async({page,browserName})=>{
 await setup(page);await drag(page);const saved=await raw(page),v=page.viewportSize(),point={x:v.width*.45,y:v.height*.45};await page.mouse.move(point.x,point.y);
 const anchor=()=>page.evaluate(p=>{const c=window.CoupleFit2D.game.scene.getScene('farm').cameras.main;return c.getWorldPoint(p.x,p.y)},point);
 // Playwright cannot inject native wheel events into mobile WebKit. Exercise
 // its canvas DOM listener instead; Chromium retains real mouse wheel input.
 const wheel=async delta=>{if(browserName==='webkit')await page.locator('canvas').dispatchEvent('wheel',{deltaY:delta,clientX:point.x,clientY:point.y,bubbles:true,cancelable:true});else await page.mouse.wheel(0,delta);await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));};
 const before=await anchor(),old=(await state(page)).zoom;await wheel(-120);await expect.poll(async()=>(await state(page)).zoom).toBeGreaterThan(old+.05);const after=await anchor();expect(Math.hypot(after.x-before.x,after.y-before.y)).toBeLessThan(2);
 await wheel(-10000);await expect.poll(async()=>(await state(page)).zoom).toBe(1.5);await wheel(10000);await expect.poll(async()=>(await state(page)).zoom).toBe(.45);expect(await raw(page)).toBe(saved);
});

test('two-finger farm pinch zooms the camera without a navigation or inventory action',async({page,browserName})=>{
 test.skip(browserName!=='chromium','CDP touch injection is Chromium-only; WebKit drag/wheel remain covered');
 await setup(page);const before=await state(page),saved=await raw(page),v=page.viewportSize(),y=v.height*.5,x=v.width*.5,cdp=await page.context().newCDPSession(page);
 await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:x-50,y,id:1},{x:x+50,y,id:2}]});
 for(let n=1;n<=6;n++)await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x-50-n*5,y,id:1},{x:x+50+n*5,y,id:2}]});
 await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 await expect.poll(async()=>(await state(page)).zoom).toBeGreaterThan(before.zoom+.15);const after=await state(page);expect(Math.hypot(after.x-before.x,after.y-before.y)).toBeLessThan(1);expect(after.follows).toBe(false);expect(await raw(page)).toBe(saved);await expect(page.locator('#camera-return')).toBeVisible();
});


test('a pinch starting on placed furniture cannot move it, spend materials or navigate on release',async({page,browserName})=>{
 test.skip(browserName!=='chromium','CDP multi-touch injection is Chromium-only');
 await page.addInitScript(()=>localStorage.setItem('couplefit-building-v1',JSON.stringify({schemaVersion:1,revision:1,nextId:2,materials:{wood:8,stone:8},objects:[{id:'object-1',kind:'bench',tileId:'tile-10-15'}]})));
 await page.goto(url);await readyGame(page);await page.evaluate(()=>{const s=window.CoupleFit2D.game.scene.getScene('farm');s.player.setPosition(480,810);s.player.body.reset(480,810);s.cameras.main.stopFollow();s.cameras.main.centerOn(480,900)});await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
 await openGameMenuAction(page,'toggle-build');const a=await gameWorldPoint(page,504,744),b={x:a.x+80,y:a.y},before=await state(page),saved=await raw(page),cdp=await page.context().newCDPSession(page);
 await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{...a,id:1}]});
 await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.game.scene.getScene('farm').furnitureDrag?.id)).toBe('object-1');
 await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{...a,id:1},{...b,id:2}]});
 for(let n=1;n<=5;n++)await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:a.x-n*5,y:a.y+n*3,id:1},{x:b.x+n*5,y:b.y+n*3,id:2}]});
 // Lift the furniture finger first, then move/release the remaining finger.
 await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[{x:b.x+25,y:b.y+15,id:2}]});
 await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:b.x+30,y:b.y+20,id:2}]});
 await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await page.waitForTimeout(1000);
 expect(await raw(page)).toBe(saved);const after=await state(page);expect(Math.hypot(after.x-before.x,after.y-before.y)).toBeLessThan(1);expect(after.follows).toBe(false);
 expect(await page.evaluate(()=>window.CoupleFit2D.getState().buildings.objects)).toEqual([{id:'object-1',kind:'bench',tileId:'tile-10-15'}]);expect(await page.evaluate(()=>Boolean(window.CoupleFit2D.game.scene.getScene('farm').furnitureDrag))).toBe(false);await cdp.detach();
});
