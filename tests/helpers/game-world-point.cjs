/** Convert a world coordinate through the live camera (zoom/rotation included)
 * and the canvas's actual DOM dimensions. Never change production camera zoom. */
async function gameWorldPoint(page,x,y){
 return page.evaluate(({x,y})=>{
  const scene=window.CoupleFit2D.game.scene.getScene('farm'),camera=scene.cameras.main;
  const zero=camera.getWorldPoint(0,0),unitX=camera.getWorldPoint(1,0),unitY=camera.getWorldPoint(0,1);
  const ax=unitX.x-zero.x,ay=unitX.y-zero.y,bx=unitY.x-zero.x,by=unitY.y-zero.y;
  const determinant=ax*by-ay*bx,dx=x-zero.x,dy=y-zero.y;
  if(!Number.isFinite(determinant)||Math.abs(determinant)<1e-10)throw Error('Camera transform is not invertible');
  const screenX=(dx*by-dy*bx)/determinant,screenY=(ax*dy-ay*dx)/determinant;
  const canvas=scene.game.canvas,rect=canvas.getBoundingClientRect(),size=scene.scale.gameSize;
  return {x:rect.left+screenX*rect.width/size.width,y:rect.top+screenY*rect.height/size.height};
 },{x,y});
}
async function clickGameWorld(page,x,y){const point=await gameWorldPoint(page,x,y);await page.mouse.click(point.x,point.y);}
async function readyGame(page){await page.waitForFunction(()=>Boolean(window.CoupleFit2D?.game.scene.getScene('farm')?.player),{},{timeout:30000});}
async function openBuildCategory(page,name){
 const category=page.locator('#build-controls details').filter({has:page.locator('summary',{hasText:name})});
 if(!await category.evaluate(element=>element.open))await category.locator('summary').click();
}
/** Open the compact game menu only when needed, then click its actual action. */
async function openGameMenuAction(page,id){
 const action=page.locator(id.startsWith('#')?id:`#${id}`);
 if(!await action.isVisible()){
  // Menus can contain settings or the advanced notebook. Open actual ancestor
  // disclosures from the outside in; clicking a descendant of a closed details
  // element would otherwise wait forever or tempt a force-click workaround.
  const ancestors=action.locator('xpath=ancestor::details');
  for(let index=0;index<await ancestors.count();index++){
   const menu=ancestors.nth(index);
   if(!await menu.evaluate(element=>element.open))await menu.locator(':scope > summary').click();
  }
 }
 await action.click();
}
module.exports={gameWorldPoint,clickGameWorld,readyGame,openBuildCategory,openGameMenuAction};
