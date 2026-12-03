/** Phaser camera gestures shared by farm and cottage. They move only the
 * viewport: navigating, furnishing and saving remain owned by each scene. */
export function createWorldCameraGestures(scene,{camera=scene.cameras.main,enabled=()=>true,onPanBegin=()=>{},onMultiTouch=()=>{},minZoom=.55,maxZoom=1.8,threshold=10}={}){
 const input=scene.input,points=new Map(),suppressed=new Set();
 let destroyed=false,pinching=false;
 if(input.manager?.pointers?.length<3)input.addPointer(2-input.manager.pointers.length+1);
 const allowed=p=>!destroyed&&enabled(p)&&p?.event?.target===scene.game.canvas;
 const begin=()=>{camera.stopFollow();onPanBegin();};
 function zoomAt(zoom,x,y){
  zoom=Math.max(minZoom,Math.min(maxZoom,zoom));
  const old=camera.zoom,wx=camera.scrollX+camera.width/2+(x-camera.x-camera.width/2)/old,wy=camera.scrollY+camera.height/2+(y-camera.y-camera.height/2)/old;
  camera.setZoom(zoom);camera.setScroll(wx-camera.width/2-(x-camera.x-camera.width/2)/zoom,wy-camera.height/2-(y-camera.y-camera.height/2)/zoom);
 }
 function down(p){
  suppressed.delete(p.id);if(destroyed||p?.event?.target!==scene.game.canvas)return;
  points.set(p.id,{x:p.x,y:p.y,startX:p.x,startY:p.y,dragged:false});
  // Track the whole touch group even when camera motion is temporarily disabled
  // by a furniture drag. A second finger must cancel that action, never save it.
  if(points.size>1){pinching=true;for(const id of points.keys())suppressed.add(id);onMultiTouch();if(allowed(p))begin();}
 }
 function move(p){
  const point=points.get(p.id);if(!point||!p.isDown)return;
  if(!allowed(p)){point.x=p.x;point.y=p.y;return;}
  if(points.size>1){
   const other=[...points.entries()].find(([id])=>id!==p.id)?.[1];
   if(other){const before=Math.hypot(point.x-other.x,point.y-other.y),after=Math.hypot(p.x-other.x,p.y-other.y);if(before>8&&after>8)zoomAt(camera.zoom*after/before,(p.x+other.x)/2,(p.y+other.y)/2);}
  }else if(!pinching){
   if(!point.dragged&&Math.hypot(p.x-point.startX,p.y-point.startY)>=threshold){point.dragged=true;suppressed.add(p.id);begin();}
   if(point.dragged)camera.setScroll(camera.scrollX-(p.x-point.x)/camera.zoom,camera.scrollY-(p.y-point.y)/camera.zoom);
  }
  point.x=p.x;point.y=p.y;
 }
 function up(p){points.delete(p.id);if(!points.size)pinching=false;}
 function wheel(p,objects,dx,dy){if(!allowed(p)||!Number.isFinite(dy)||!dy)return;begin();zoomAt(camera.zoom*Math.exp(-dy*.0015),p.x,p.y);p.event?.preventDefault?.();}
 function reset(){for(const id of points.keys())suppressed.add(id);points.clear();pinching=false;}
 const visibility=()=>{if(document.hidden)reset();};
 input.on('pointerdown',down);input.on('pointermove',move);input.on('pointerup',up);input.on('pointerupoutside',up);input.on('wheel',wheel);
 window.addEventListener('blur',reset);document.addEventListener('visibilitychange',visibility);
 function destroy(){if(destroyed)return;destroyed=true;reset();input.off('pointerdown',down);input.off('pointermove',move);input.off('pointerup',up);input.off('pointerupoutside',up);input.off('wheel',wheel);window.removeEventListener('blur',reset);document.removeEventListener('visibilitychange',visibility);scene.events.off('shutdown',destroy);}
 scene.events.once('shutdown',destroy);
 return Object.freeze({wasGesture:id=>suppressed.has(id),isDragging:()=>pinching||[...points.values()].some(p=>p.dragged),reset,destroy});
}
