import {tileFromId} from './farm-grid.mjs';
const FRAME_CLOSED='storage-chest-cropped-closed',FRAME_OPEN='storage-chest-cropped-open';
/** Read transparency from the already loaded texture. Never rewrites the PNG. */
function frames(texture){
 if(texture.has(FRAME_CLOSED)&&texture.has(FRAME_OPEN))return;
 const image=texture.getSourceImage(),width=image.naturalWidth??image.width,height=image.naturalHeight??image.height;
 if(width!==1774||height!==887)throw Error('STORAGE_CHEST_ATLAS_SIZE_REQUIRED');
 const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;const ctx=canvas.getContext('2d',{willReadFrequently:true});if(!ctx)throw Error('STORAGE_CHEST_CANVAS_REQUIRED');ctx.drawImage(image,0,0);const pixels=ctx.getImageData(0,0,width,height).data;
 for(let frame=0;frame<2;frame++){
  let minX=887,minY=887,maxX=-1,maxY=-1;for(let y=0;y<887;y++)for(let x=0;x<887;x++){if(pixels[(y*width+x+frame*887)*4+3]>8){minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y);}}
  if(maxX<minX||maxY<minY)throw Error('STORAGE_CHEST_EMPTY_FRAME');
  const name=frame===0?FRAME_CLOSED:FRAME_OPEN;if(!texture.has(name))texture.add(name,0,frame*887+minX,minY,maxX-minX+1,maxY-minY+1);
 }
}
/** Two authored open/closed frames only. Crossfade is presentation, not the
 * original five-frame lid animation or source inventory authority. */
export function createStorageChestLayer(scene,{textureKey='storage-chest-atlas'}={}){
 const texture=scene.textures.get(textureKey);if(!scene.textures.exists(textureKey))throw Error('STORAGE_CHEST_TEXTURE_REQUIRED');frames(texture);
 const nodes=new Map();let disposed=false;
 const reduced=()=>typeof window!=='undefined'&&window.matchMedia?.('(prefers-reduced-motion: reduce)').matches===true;
 function make(chest){
  const tile=tileFromId(chest.tileId);if(!tile)throw Error('INVALID_CHEST_TILE');
  const makeImage=(frame,alpha)=>{const sprite=scene.add.image(tile.x,tile.y,textureKey,frame).setOrigin(.5,1).setDepth(tile.y).setAlpha(alpha);sprite.setDisplaySize(56,56*sprite.frame.height/sprite.frame.width);return sprite;};
  const closed=makeImage(FRAME_CLOSED,1),open=makeImage(FRAME_OPEN,0);
  // An independent zone remains interactive even when either image alpha=0.
  const target=scene.add.zone(tile.x,tile.y,56,Math.max(closed.displayHeight,open.displayHeight)).setOrigin(.5,1).setDepth(tile.y+.01).setInteractive({useHandCursor:true});target.on('pointerdown',(pointer,localX,localY,event)=>{event?.stopPropagation?.();scene.events.emit('storage-chest-interact',{id:chest.id});});
  return{id:chest.id,tileId:chest.tileId,closed,open,target,isOpen:false};
 }
 function setOpen(id,value){const n=nodes.get(id);if(!n||disposed)return;value=Boolean(value);if(n.isOpen===value)return;n.isOpen=value;scene.tweens.killTweensOf([n.closed,n.open]);const closedAlpha=value?0:1,openAlpha=value?1:0;
  if(reduced()){n.closed.setAlpha(closedAlpha);n.open.setAlpha(openAlpha);}else{scene.tweens.add({targets:n.closed,alpha:closedAlpha,duration:130,ease:'Sine.easeOut'});scene.tweens.add({targets:n.open,alpha:openAlpha,duration:130,ease:'Sine.easeOut'});}
 }
 function remove(n){scene.tweens.killTweensOf([n.closed,n.open]);n.closed.destroy();n.open.destroy();n.target.destroy();}
 function sync(ledger){if(disposed)return;if(!Array.isArray(ledger?.chests))throw Error('STORAGE_CHEST_LEDGER_REQUIRED');const ids=new Set(ledger.chests.map(c=>c.id));for(const [id,n]of nodes)if(!ids.has(id)){remove(n);nodes.delete(id);}for(const chest of ledger.chests){let n=nodes.get(chest.id);if(!n){n=make(chest);nodes.set(chest.id,n);}else if(n.tileId!==chest.tileId){const tile=tileFromId(chest.tileId);if(!tile)throw Error('INVALID_CHEST_TILE');n.tileId=chest.tileId;for(const sprite of [n.closed,n.open])sprite.setPosition(tile.x,tile.y).setDepth(tile.y);n.target.setPosition(tile.x,tile.y).setDepth(tile.y+.01);}}}
 function destroy(){if(disposed)return;disposed=true;for(const n of nodes.values())remove(n);nodes.clear();scene.events.off('shutdown',destroy);}
 scene.events.once('shutdown',destroy);return{nodes,sync,setOpen,destroy};
}
