const {test,expect}=require('@playwright/test');
const {readyGame}=require('./helpers/game-world-point.cjs');
test.use({baseURL:'http://127.0.0.1:5173',reducedMotion:'no-preference'});

async function snapshot(page){return page.evaluate(()=>{
 const scene=window.CoupleFit2D.game.scene.getScene('farm'),state=window.CoupleFit2D.getState();
 return {trees:scene.treeSprites.map(({id,sprite})=>({id,x:sprite.x,y:sprite.y,width:sprite.displayWidth,height:sprite.displayHeight,rotation:sprite.rotation})),save:JSON.stringify(state.save),buildings:JSON.stringify(state.buildings),terrain:JSON.stringify(state.terrain),storedBuilding:localStorage.getItem('couplefit-building-v1')};
});}
const fixedTrees=trees=>trees.map(({rotation,...tree})=>tree);

test('farm trees sway subtly, then settle for reduced motion without changing world or saves',async({page},testInfo)=>{
 const errors=[];page.on('pageerror',error=>errors.push(error.message));
 await page.goto('/game/');await readyGame(page);
 const initial=await snapshot(page);expect(initial.trees.length).toBeGreaterThan(0);
 await expect.poll(async()=>{
  const next=await snapshot(page);
  return next.trees.some((tree,i)=>Math.abs(tree.rotation-initial.trees[i].rotation)>.0001);
 }).toBe(true);
 const moving=await snapshot(page);
 for(const tree of moving.trees)expect(Math.abs(tree.rotation)).toBeLessThanOrEqual(.00421);
 expect(fixedTrees(moving.trees)).toEqual(fixedTrees(initial.trees));
 expect({...moving,trees:undefined}).toEqual({...initial,trees:undefined});
 await page.emulateMedia({reducedMotion:'reduce'});
 await expect.poll(async()=>(await snapshot(page)).trees.every(tree=>tree.rotation===0)).toBe(true);
 const settled=await snapshot(page);
 await page.evaluate(()=>new Promise(resolve=>{let frames=0;const frame=()=>++frames===12?resolve():requestAnimationFrame(frame);requestAnimationFrame(frame);}));
 expect((await snapshot(page)).trees).toEqual(settled.trees);
 expect({...settled,trees:undefined}).toEqual({...initial,trees:undefined});
 await page.screenshot({path:testInfo.outputPath('outdoor-life-reduced-motion.png')});
 expect(errors).toEqual([]);
});

test('real Phaser water graphics omit ripples for winter and reduced motion',async({page},testInfo)=>{
 const errors=[];page.on('pageerror',error=>errors.push(error.message));
 await page.goto('/game/');await readyGame(page);
 const before=await snapshot(page);
 const result=await page.evaluate(async()=>{
  const scene=window.CoupleFit2D.game.scene.getScene('farm');
  // Inspect the actual integrated graphic before creating a separate instance.
  const liveWater=scene.children.list.find(child=>child.type==='Graphics'&&child.depth===-.9);
  const live={exists:Boolean(liveWater),commands:liveWater?.commandBuffer.length,season:window.CoupleFit2D.getState().save.calendar.season};
  const {createOutdoorLife}=await import('/game/outdoor-life.mjs');
  const oldChildren=new Set(scene.children.list),instance=createOutdoorLife(scene);
  const layers=scene.children.list.filter(child=>!oldChildren.has(child));
  const water=layers.find(child=>child.depth===-.9);
  try{
   instance.tick(1000,{pond:scene.pondSprite,season:'spring'});const spring=water.commandBuffer.length;
   instance.tick(1200,{pond:scene.pondSprite,season:'winter'});const winter=water.commandBuffer.length;
   instance.tick(1400,{pond:scene.pondSprite,season:'spring',reducedMotion:true});const reduced=water.commandBuffer.length;
   instance.tick(1600,{pond:scene.pondSprite,season:'spring'});const resumed=water.commandBuffer.length;
   return {live,spring,winter,reduced,resumed};
  }finally{instance.destroy();}
 });
 expect(result.live.exists).toBe(true);
 if(result.live.season==='winter')expect(result.live.commands).toBe(0);else expect(result.live.commands).toBeGreaterThan(0);
 expect(result.spring).toBeGreaterThan(0);expect(result.winter).toBe(0);expect(result.reduced).toBe(0);expect(result.resumed).toBeGreaterThan(0);
 const after=await snapshot(page);expect(fixedTrees(after.trees)).toEqual(fixedTrees(before.trees));expect({...after,trees:undefined}).toEqual({...before,trees:undefined});
 await page.screenshot({path:testInfo.outputPath('outdoor-life-environment.png')});
 expect(errors).toEqual([]);
});
