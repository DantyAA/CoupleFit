const {expect}=require('@playwright/test');
const sceneKey='cottage-interior';
async function readyInterior(page){
 await page.waitForFunction(key=>{const s=window.CoupleFit2D?.game.scene.getScene(key);return s?.sys.isActive()&&s.player&&s.currentView;},sceneKey);
 await expect(page.locator('.cottage-ui')).toBeVisible();
}
async function interiorPoint(page,x,y){
 return page.evaluate(({key,x,y})=>{
  const s=window.CoupleFit2D.game.scene.getScene(key),point=s.pointForCell(x,y),camera=s.cameras.main;
  const zero=camera.getWorldPoint(0,0),unitX=camera.getWorldPoint(1,0),unitY=camera.getWorldPoint(0,1);
  const ax=unitX.x-zero.x,ay=unitX.y-zero.y,bx=unitY.x-zero.x,by=unitY.y-zero.y,det=ax*by-ay*bx,dx=point.x-zero.x,dy=point.y-zero.y;
  const sx=(dx*by-dy*bx)/det,sy=(ax*dy-ay*dx)/det,rect=s.game.canvas.getBoundingClientRect(),size=s.scale.gameSize;
  return {x:rect.left+sx*rect.width/size.width,y:rect.top+sy*rect.height/size.height};
 },{key:sceneKey,x,y});
}
/** Pan through the public pointer gesture, never mutate the production camera.
 * The HUD deliberately remains hit-testable; find a clear canvas spot instead
 * of clicking through controls or shrinking the room to make a test pass. */
async function panInteriorToCell(page,x,y){
 for(let attempt=0;attempt<10;attempt++){
  const point=await interiorPoint(page,x,y);
  const view=await page.evaluate(point=>{
   const canvas=(x,y)=>document.elementFromPoint(x,y)?.tagName==='CANVAS';
   if(point.x>=8&&point.x<innerWidth-8&&point.y>=80&&point.y<innerHeight-80&&canvas(point.x,point.y))return {visible:true};
   const spots=[];for(let y=100;y<innerHeight-90;y+=36)for(let x=32;x<innerWidth-24;x+=36)if(canvas(x,y))spots.push({x,y});
   if(!spots.length)throw Error('Room canvas is completely blocked by controls');
   const preferred={x:innerWidth*.45,y:innerHeight*.6};spots.sort((a,b)=>Math.hypot(a.x-preferred.x,a.y-preferred.y)-Math.hypot(b.x-preferred.x,b.y-preferred.y));
   return {visible:false,start:spots[0],width:innerWidth,height:innerHeight};
  },point);
  if(view.visible)return point;
  const dx=Math.max(-view.width*.5,Math.min(view.width*.5,view.start.x-point.x)),dy=Math.max(-view.height*.35,Math.min(view.height*.35,view.start.y-point.y));
  const end={x:Math.max(8,Math.min(view.width-8,view.start.x+dx)),y:Math.max(80,Math.min(view.height-80,view.start.y+dy))};
  await page.mouse.move(view.start.x,view.start.y);await page.mouse.down();await page.mouse.move(end.x,end.y,{steps:10});await page.mouse.up();await page.waitForTimeout(70);
 }
 throw Error(`Cannot reach interior cell ${x},${y} using real camera panning`);
}
async function clickInteriorCell(page,x,y){const point=await panInteriorToCell(page,x,y);const hit=await page.evaluate(p=>document.elementFromPoint(p.x,p.y)?.tagName==='CANVAS',point);expect(hit,'the real room cell must not be blocked by a HUD control').toBe(true);await page.mouse.click(point.x,point.y);}
async function expectInteriorClosed(page){await expect(page.locator('.cottage-ui')).toHaveCount(0);await expect.poll(()=>page.evaluate(key=>Boolean(window.CoupleFit2D.game.scene.isActive(key)),sceneKey)).toBe(false);await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.game.scene.isActive('farm'))).toBe(true);}
module.exports={sceneKey,readyInterior,interiorPoint,panInteriorToCell,clickInteriorCell,expectInteriorClosed};
