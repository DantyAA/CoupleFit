/** Animate only the cottage's existing painted door. The source artwork is
 * cropped at runtime; no replacement house, input handler or saved state.
 * The caller owns entry eligibility and must cancel on movement/scene changes.
 */
const SOURCE={width:1536,height:1024};
const DOOR={x:633,y:610,width:150,height:262};
let sequence=0;
function doorPath(context){
 context.beginPath();context.moveTo(0,DOOR.height);context.lineTo(0,78);
 context.bezierCurveTo(0,31,31,2,75,2);context.bezierCurveTo(119,2,150,31,150,78);
 context.lineTo(DOOR.width,DOOR.height);context.closePath();
}
const validSprite=s=>s&&[s.x,s.y,s.width,s.height].every(Number.isFinite)&&s.width>0&&s.height>0;

/** Door art rectangle in world coordinates; also used for pointer hit testing. */
export function cottageDoorBounds(layout){
 const sprite=layout?.sprite;if(!validSprite(sprite))throw new TypeError('Invalid cottage layout');
 return {x:sprite.x-sprite.width/2+DOOR.x*sprite.width/SOURCE.width,
  y:sprite.y-sprite.height+DOOR.y*sprite.height/SOURCE.height,
  width:DOOR.width*sprite.width/SOURCE.width,height:DOOR.height*sprite.height/SOURCE.height};
}

export function createCottageDoorAnimation(scene,{getCottage,getTexture}={}){
 if(!scene?.add||!scene?.textures||!scene?.tweens||typeof getCottage!=='function'||typeof getTexture!=='function')throw new TypeError('Door animation requires a scene and cottage providers');
 const prefix=`couplefit-cottage-door-${++sequence}`,ownedTextures=new Set(),panels=new Map();
 let active=null,destroyed=false;
 function canvasTexture(key,draw){
  const texture=scene.textures.createCanvas(key,DOOR.width,DOOR.height);
  if(!texture)throw Error('Door texture unavailable');ownedTextures.add(key);
  const context=texture.getContext();context.clearRect(0,0,DOOR.width,DOOR.height);draw(context);texture.refresh();return key;
 }
 function panelTexture(sourceKey){
  if(panels.has(sourceKey))return panels.get(sourceKey);
  const source=scene.textures.get(sourceKey)?.getSourceImage();
  const width=source?.naturalWidth||source?.width,height=source?.naturalHeight||source?.height;
  if(!source||!Number.isFinite(width)||!Number.isFinite(height)||width<1||height<1)throw Error('Cottage source artwork unavailable');
  const key=canvasTexture(`${prefix}-panel-${panels.size}`,context=>{
   context.save();doorPath(context);context.clip();
   context.drawImage(source,DOOR.x*width/SOURCE.width,DOOR.y*height/SOURCE.height,DOOR.width*width/SOURCE.width,DOOR.height*height/SOURCE.height,0,0,DOOR.width,DOOR.height);context.restore();
  });panels.set(sourceKey,key);return key;
 }
 function openingTexture(){
  const key=`${prefix}-opening`;if(ownedTextures.has(key))return key;
  return canvasTexture(key,context=>{
   context.save();doorPath(context);context.clip();
   const depth=context.createLinearGradient(0,0,DOOR.width,DOOR.height);depth.addColorStop(0,'#201911');depth.addColorStop(.65,'#332619');depth.addColorStop(1,'#63492a');context.fillStyle=depth;context.fillRect(0,0,DOOR.width,DOOR.height);
   // A thin warm threshold remains behind the leaf, never outside its arch.
   context.fillStyle='rgba(214,172,97,.12)';context.fillRect(3,DOOR.height-12,DOOR.width-6,8);context.restore();
  });
 }
 function dispose(run){run.tween?.stop();run.leaf?.destroy();run.opening?.destroy();run.light?.destroy();}
 function cancel(){
  if(!active)return;const run=active;active=null;dispose(run);if(typeof run.onCancelled==='function')run.onCancelled();
 }
 function play({onOpened,onCancelled}={}){
  if(destroyed||active)return false;
  let run;
  try{
   const layout=getCottage(),sprite=layout?.sprite;if(!validSprite(sprite))return false;
   const sourceKey=getTexture();if(typeof sourceKey!=='string'||!scene.textures.exists(sourceKey))return false;
   const leafKey=panelTexture(sourceKey),openingKey=openingTexture();
   const sx=sprite.width/SOURCE.width,sy=sprite.height/SOURCE.height;
   const x=sprite.x-sprite.width/2+DOOR.x*sx,y=sprite.y-sprite.height+DOOR.y*sy;
   run={onOpened,onCancelled,tween:null,leaf:null,opening:null,light:null};
   run.light=scene.add.graphics().setDepth(sprite.y+.05).setAlpha(0);
   run.light.fillStyle(0xffd99a,.32).fillEllipse(x+DOOR.width*sx*.56,y+DOOR.height*sy+5,DOOR.width*sx*1.3,14);
   run.opening=scene.add.image(x,y,openingKey).setOrigin(0,0).setScale(sx,sy).setDepth(sprite.y+.1);
   run.leaf=scene.add.image(x,y+DOOR.height*sy,leafKey).setOrigin(0,1).setScale(sx,sy).setDepth(sprite.y+.2);
   active=run;const progress={value:0};
   const duration=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches?120:520;
   run.tween=scene.tweens.add({targets:progress,value:1,duration,ease:'Cubic.easeInOut',
    onUpdate:()=>{if(active!==run)return;const t=progress.value;run.leaf.setScale(sx*(1-.87*t),sy);const shade=Math.round(255-60*t);run.leaf.setTint((shade<<16)|(shade<<8)|shade);run.light.setAlpha(.4*t);},
    onComplete:()=>{if(active!==run)return;active=null;dispose(run);if(typeof run.onOpened==='function')run.onOpened();}
   });
   return true;
  }catch{
   if(active===run)active=null;if(run)dispose(run);return false;
  }
 }
 function destroy(){if(destroyed)return;destroyed=true;try{cancel();}finally{scene.events?.off('shutdown',destroy);for(const key of ownedTextures)if(scene.textures.exists(key))scene.textures.remove(key);ownedTextures.clear();panels.clear();}}
 scene.events?.once('shutdown',destroy);
 return Object.freeze({play,cancel,isPlaying:()=>active!==null,destroy});
}
