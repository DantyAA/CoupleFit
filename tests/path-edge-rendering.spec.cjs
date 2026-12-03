const {test,expect}=require('@playwright/test');
const url='http://127.0.0.1:5173/game/';
test('connected road verges stay inside saved footprints, cache cleanly, and follow the seasonal ground',async({page})=>{
 await page.goto(url);await page.waitForFunction(()=>window.CoupleFit2D?.getState().player);
 const result=await page.evaluate(async()=>{
  const {createPlayerPathRenderer}=await import('/game/player-path-renderer.mjs');
  const s=window.CoupleFit2D.game.scene.getScene('farm'),before=new Set(s.textures.getTextureKeys());
  const renderer=createPlayerPathRenderer(s,{width:3600,height:2400,depth:4});
  const snapshot={tiles:[{tileId:'tile-50-40',style:'stone'},{tileId:'tile-51-40',style:'stone'}]};
  const raw=JSON.stringify(snapshot),prefix=()=>s.textures.getTextureKeys().filter(k=>!before.has(k)&&k.startsWith('path-inner-verge-'));
  renderer.update(snapshot);const keys=prefix(),sizes=keys.map(k=>{const c=s.textures.get(k).getSourceImage();return Math.max(c.width,c.height)});
  const children=()=>s.children.list.filter(c=>keys.includes(c.texture?.key));
  const sample=(x,y)=>{const c=children().find(c=>x>=c.x&&x<c.x+256&&y>=c.y&&y<c.y+256);if(!c)return [0,0,0,0];return [...c.texture.getContext().getImageData(x-c.x,y-c.y,1,1).data]};
  const inside=sample(2401,1944),outside=sample(2399,1944),join=sample(2448,1944);
  let leaked=0,edgePixels=0;
  for(const child of children()){
   const a=child.texture.getContext().getImageData(0,0,256,256).data;
   for(let y=0;y<256;y++)for(let x=0;x<256;x++)if(a[(y*256+x)*4+3]){edgePixels++;const wx=child.x+x,wy=child.y+y;if(wx<2400||wx>=2496||wy<1920||wy>=1968)leaked++}
  }
  renderer.update(snapshot);const reused=JSON.stringify(prefix())===JSON.stringify(keys);
  renderer.setGroundTexture('grass-winter');const winterKeys=prefix(),winterSprite=s.children.list.find(c=>winterKeys.includes(c.texture?.key)&&2401>=c.x&&2401<c.x+256&&1944>=c.y&&1944<c.y+256);
  const winter=[...winterSprite.texture.getContext().getImageData(2401-winterSprite.x,1944-winterSprite.y,1,1).data];
  renderer.update({tiles:[]});const cleared=prefix().length===0;
  renderer.update(snapshot);renderer.destroy();
  return {inside,outside,join,leaked,edgePixels,reused,winter,cleared,destroyed:prefix().length===0,maxSize:Math.max(...sizes),unchanged:JSON.stringify(snapshot)===raw};
 });
 expect(result.inside[3]).toBeGreaterThan(0);expect(result.outside[3]).toBe(0);expect(result.join[3]).toBe(0);
 expect(result.leaked).toBe(0);expect(result.edgePixels).toBeGreaterThan(300);expect(result.reused).toBe(true);
 expect(result.winter).not.toEqual(result.inside);expect(result.maxSize).toBeLessThanOrEqual(256);
 expect(result.cleared).toBe(true);expect(result.destroyed).toBe(true);expect(result.unchanged).toBe(true);
});

test('removing an original road cell covers its stone and verge with exactly the seasonal ground',async({page})=>{
 await page.goto(url);await page.waitForFunction(()=>window.CoupleFit2D?.getState().player);
 await page.evaluate(()=>{const s=window.CoupleFit2D.game.scene.getScene('farm');s.cameras.main.stopFollow();s.cameras.main.setZoom(1);s.cameras.main.centerOn(592,984)});
 const sample=()=>page.evaluate(()=>new Promise(resolve=>{const s=window.CoupleFit2D.game.scene.getScene('farm'),c=s.cameras.main;const x=Math.round((592-c.scrollX-c.width/2)*c.zoom+c.width/2),y=Math.round((984-c.scrollY-c.height/2)*c.zoom+c.height/2);s.game.renderer.snapshotPixel(x,y,p=>resolve([p.r,p.g,p.b,p.a]))}));
 const raw=await page.evaluate(()=>JSON.stringify({...localStorage})),stone=await sample();
 await page.evaluate(()=>{window.CoupleFit2D.game.scene.getScene('farm').originalPathRenderer.update(['tile-12-20'])});
 const removed=await sample();
 await page.evaluate(()=>{for(const c of window.CoupleFit2D.game.scene.getScene('farm').children.list)if(c.displayTexture?.key==='cobble'||c.texture?.key?.startsWith('path-inner-verge-'))c.setVisible(false)});
 const plain=await sample();
 expect(removed).not.toEqual(stone);expect(removed).toEqual(plain);expect(await page.evaluate(()=>JSON.stringify({...localStorage}))).toBe(raw);
});
