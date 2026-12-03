/** Rendering only. Preserve original texture dimensions and world phase so
 * reclaimed roads still reveal exactly the same grass as the base ground. */
let sequence=0;
export function createOutdoorMaterials(scene,{width,height}={}){
 if(!scene?.textures||!Number.isFinite(width)||!Number.isFinite(height)||width<=0||height<=0)throw new TypeError('Outdoor materials require a scene and bounds');
 const prefix=`outdoor-material-${++sequence}`,owned=new Set(),cache=new Map();
 let destroyed=false;
 const macro=scene.textures.createCanvas(`${prefix}-field`,900,600);owned.add(macro.key);
 const ctx=macro.getContext();let seed=19437;
 const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 // Large, low contrast patches interrupt the repeated grass rhythm. They are
 // world-fixed, never a checkerboard of differently tinted individual tiles.
 // Above both road renderers: removed paths and unmodified grass receive the
 // same broad lighting, preserving seamless reclamation edges.
 for(let i=0;i<30;i++){
  const x=random()*900,y=random()*600,r=55+random()*120;
  const gradient=ctx.createRadialGradient(x,y,0,x,y,r);
  gradient.addColorStop(0,i%3===0?'rgba(225,215,154,.19)':i%3===1?'rgba(64,88,57,.15)':'rgba(148,164,98,.12)');
  gradient.addColorStop(1,'rgba(130,145,90,0)');ctx.fillStyle=gradient;ctx.fillRect(x-r,y-r,r*2,r*2);
 }
 macro.refresh();
 const field=scene.add.image(0,0,macro.key).setOrigin(0).setDisplaySize(width,height).setDepth(-.99);
 function textureKey(key){
  if(destroyed)throw Error('Outdoor materials have been destroyed');
  if(cache.has(key))return cache.get(key);
  const original=scene.textures.get(key),source=original?.getSourceImage();
  if(!source)throw Error('Ground texture unavailable');
  const w=source.naturalWidth||source.width,h=source.naturalHeight||source.height;
  const texture=scene.textures.createCanvas(`${prefix}-${key}`,w,h);owned.add(texture.key);
  const context=texture.getContext();context.drawImage(source,0,0,w,h);
  const pixels=context.getImageData(0,0,w,h),data=pixels.data,winter=key.includes('winter');
  const saturation=winter ? .94 : .82,contrast=winter ? .98 : .92;
  for(let i=0;i<data.length;i+=4){
   const luma=data[i]*.2126+data[i+1]*.7152+data[i+2]*.0722;
   for(let c=0;c<3;c++)data[i+c]=Math.max(0,Math.min(255,128+((luma+(data[i+c]-luma)*saturation)-128)*contrast+1));
  }
  context.putImageData(pixels,0,0);texture.refresh();cache.set(key,texture.key);return texture.key;
 }
 return Object.freeze({textureKey,setSeason:season=>field.setAlpha(season==='winter' ? .25 : 1),destroy(){if(destroyed)return;destroyed=true;field.destroy();for(const key of owned)if(scene.textures.exists(key))scene.textures.remove(key);owned.clear();cache.clear();}});
}
