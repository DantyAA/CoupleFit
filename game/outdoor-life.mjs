/** Small world-anchored ambient motion. No actor, collision, item or save is
 * changed. Canopies sway gently; buildings and trunks never float or scale. */
const phase=id=>{let n=0;for(const c of String(id))n=(Math.imul(n,31)+c.charCodeAt(0))>>>0;return n%6283/1000;};
export function createOutdoorLife(scene){
 const water=scene.add.graphics().setDepth(-.9),light=scene.add.graphics();
 let lastPaint=-Infinity,destroyed=false;
 const originalAngles=new Map();
 function tick(time,{trees=[],plantedTrees=[],cottage,pond,season='spring',reducedMotion=false,paused=false}={}){
  if(destroyed)return;
  for(const entry of [...trees,...plantedTrees]){
   const sprite=entry?.sprite??entry;if(!sprite?.active)continue;
   if(!originalAngles.has(sprite))originalAngles.set(sprite,sprite.rotation);
   const base=originalAngles.get(sprite),p=phase(entry.id??`${sprite.x}:${sprite.y}`);
   sprite.setRotation(base+(reducedMotion||paused?0:Math.sin(time*.00072+p)*.003+Math.sin(time*.00113+p*2)*.0012));
  }
  for(const sprite of originalAngles.keys())if(!sprite.active)originalAngles.delete(sprite);
  if(paused||time-lastPaint<90)return;lastPaint=time;
  water.clear();light.clear();
  // The illustrated pond's water occupies its lower centre. Keep every ring
  // inside that painted area; winter ice receives no moving water marks.
  if(pond?.active&&season!=='winter'&&!reducedMotion){
   const left=pond.x-pond.displayWidth*.24,top=pond.y-pond.displayHeight*.08;
   for(let i=0;i<3;i++){
    const t=((time*.00022+i*.337)%1),r=5+t*20;
    water.lineStyle(.9,0xfff6d8,(1-t)*.18).strokeEllipse(left+pond.displayWidth*(.12+i*.12),top+pond.displayHeight*(.04+(i%2)*.09),r*2,r*.48);
   }
  }
  if(cottage?.sprite){
   const s=cottage.sprite,sx=s.width/1536,sy=s.height/1024;
   light.setDepth(s.y+.01);
   // Restrained warmth flickers within existing painted windows, rather than
   // placing a giant glow over the cottage facade.
   for(const [x,y,w,h,p] of [[835,353,96,113,0],[410,676,91,126,1],[988,675,92,126,2]]){
    const alpha=(reducedMotion || paused) ? .025 : .025+Math.sin(time*.0014+p)*.008;
    light.fillStyle(0xffe4a8,alpha).fillEllipse(s.x-s.width/2+x*sx,s.y-s.height+y*sy,w*sx,h*sy);
   }
  }
 }
 return Object.freeze({tick,destroy(){if(destroyed)return;destroyed=true;for(const [sprite,angle] of originalAngles)if(sprite.active)sprite.setRotation(angle);originalAngles.clear();water.destroy();light.destroy();}});
}
