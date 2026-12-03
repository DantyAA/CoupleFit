/** Formal-map fence display. Original code-native timber parts are temporary
 * art, not Stardew textures or a claimed final asset pack. No storage or input
 * handling: the host commits first, then calls render with the saved entities.
 */
import {fenceRenderPlan,validateFences} from './ported/terrain/fence.mjs';
import {FARM_CELL} from './farm-grid.mjs';
export function fenceNeighbours(drawSum){let n=drawSum;const north=n>=1000;if(north)n-=1000;const south=n>=500;if(south)n-=500;const east=n>=100;if(east)n-=100;const west=n===10;return {north,east,south,west};}
/** Geometry is independent from Phaser and uses ground coordinates for depth.
 * Every beam retains both endpoints, so vertical gates can split front/back.
 */
export function fenceScenePlan(fence,fences,options){
 const p=fenceRenderPlan(fence,fences,options),r=p.bounds,c={x:r.x+r.width/2,y:r.y+r.height/2},s=r.width,parts=[],neighbours=fenceNeighbours(p.drawSum);
 const beam=(from,to,kind='rail',height=s*.46,width=s*.105)=>parts.push({kind,from,to,height,width,depth:(from.y+to.y)/2+.02});
 const post=(x,y,kind='post')=>parts.push({kind,x,y,height:s*.78,width:s*.2,depth:y+.04});
 if(!p.intact){post(c.x-s*.06,c.y,'brokenPost');beam({x:c.x-s*.31,y:c.y+s*.02},{x:c.x+s*.18,y:c.y+s*.17},'brokenRail',s*.13,s*.12);return {...p,center:c,neighbours,parts};}
 if(!p.isGate){
  // Four independent half spans reproduce all 16 connectivity combinations.
  for(const [side,dx,dy]of [['north',0,-1],['east',1,0],['south',0,1],['west',-1,0]])if(neighbours[side])for(const height of [s*.28,s*.59])beam(c,{x:c.x+dx*s/2,y:c.y+dy*s/2},'rail',height);
  post(c.x,c.y);
  if(p.heldItemId)parts.push({kind:'torch',x:c.x+p.heldOffset.x,y:c.y+p.heldOffset.y,height:s*.25,width:s*.08,depth:c.y+.07});
 }else{
  const vertical=['vertical','north-end','south-end'].includes(p.orientation),unsupported=p.orientation==='unsupported';
  let a=vertical?{x:c.x,y:c.y-s*.43}:{x:c.x-s*.43,y:c.y},b=vertical?{x:c.x,y:c.y+s*.43}:{x:c.x+s*.43,y:c.y};
  if(p.orientation==='east-end'||p.orientation==='south-end')[a,b]=[b,a];
  post(a.x,a.y,'hingePost');post(b.x,b.y,'latchPost');
  // Core topology deliberately excludes gates from a neighbour fence's links.
  // The gate therefore owns the fixed spans OUTSIDE its opening, joining each
  // real compatible outer fence centre to the jamb, never crossing the leaf.
  for(const [side,dx,dy]of [['north',0,-1],['east',1,0],['south',0,1],['west',-1,0]]){
   if(!neighbours[side]||(vertical?dx!==0:dy!==0))continue;
   const outer={x:c.x+dx*s,y:c.y+dy*s},jamb={x:c.x+dx*s*.43,y:c.y+dy*s*.43};
   for(const height of [s*.28,s*.59])beam(outer,jamb,'gateFixedRail',height);
  }
  let end=b;
  if(p.open&&!unsupported)end=vertical?{x:a.x+s*.48,y:a.y}:{x:a.x,y:a.y+s*.48};
  // Front/back halves remain separate objects at their own ground depths.
  const mid={x:(a.x+end.x)/2,y:(a.y+end.y)/2};
  for(const [from,to]of [[a,mid],[mid,end]])for(const height of [s*.25,s*.62])beam(from,to,p.open?'openGateRail':'closedGateRail',height,s*.12);
  beam(a,end,'gateBrace',s*.25,s*.07);parts[parts.length-1].toHeight=s*.65;
  if(unsupported)parts.push({kind:'unsupportedGate',x:c.x,y:c.y,height:s*.4,width:s*.2,depth:c.y+.06});
 }
 return {...p,center:c,neighbours,parts};
}
function polygon(g,points,color,alpha=1){g.fillStyle(color,alpha).fillPoints(points,true);}
function beamPoints(from,to,width,height,toHeight=height){const a={x:from.x,y:from.y-height},b={x:to.x,y:to.y-toHeight},length=Math.hypot(b.x-a.x,b.y-a.y)||1,px=-(b.y-a.y)/length*width/2,py=(b.x-a.x)/length*width/2;return [{x:a.x+px,y:a.y+py},{x:b.x+px,y:b.y+py},{x:b.x-px,y:b.y-py},{x:a.x-px,y:a.y-py}];}
function drawBeam(g,p){
 const face=beamPoints(p.from,p.to,p.width,p.height,p.toHeight),shadow=face.map(v=>({x:v.x+1,y:v.y+2.4}));polygon(g,shadow,0x5c3b24);polygon(g,face,0xa77843);
 g.lineStyle(.75,0xe8c58a,.9).lineBetween(face[0].x,face[0].y,face[1].x,face[1].y);g.lineStyle(.65,0x744c2c,.7).lineBetween(face[3].x,face[3].y,face[2].x,face[2].y);
 const dx=p.to.x-p.from.x,dy=p.to.y-p.from.y-((p.toHeight??p.height)-p.height),len=Math.hypot(dx,dy)||1;
 for(const offset of [-.9,.6]){const ox=-dy/len*offset,oy=dx/len*offset;g.lineStyle(.4,offset<0?0xc79a61:0x78502e,.7).lineBetween(p.from.x+dx*.12+ox,p.from.y+dy*.12-p.height+oy,p.from.x+dx*.86+ox,p.from.y+dy*.86-p.height+oy);}
}
function drawPost(g,p){const h=p.kind==='brokenPost'?p.height*.44:p.height,w=p.width,x=p.x-w/2,y=p.y-h;
 g.fillStyle(0x5b3d25,.21).fillEllipse(p.x,p.y+2,w*1.8,5);g.fillStyle(0x624126).fillRoundedRect(x+1,y+1.5,w,h,1.5);g.fillStyle(0xab7a46).fillRoundedRect(x,y,w*.78,h,1.4);g.fillStyle(0xc39860).fillRect(x+.9,y+2,1.2,Math.max(0,h-4));
 polygon(g,[{x,y},{x:x+w*.5,y:y-3},{x:x+w,y},{x:x+w*.5,y:y+2}],0xddb67b);
 for(let i=0;i<2;i++)g.lineStyle(.45,0x74502e,.65).lineBetween(x+3+i*2,y+5+i*3,x+2.5+i*2,p.y-3);
 for(const offset of [.3,.62]){g.fillStyle(0x5b4c3f).fillCircle(p.x-.5,p.y-h*offset,.85);g.fillStyle(0xe4ceb0,.8).fillCircle(p.x-.75,p.y-h*offset-.25,.3);}
 if(p.kind==='hingePost')for(const offset of [.25,.6])g.fillStyle(0x65594a).fillRoundedRect(p.x-w*.4,p.y-h*offset,w*.9,2,1);
}
function drawPart(scene,part,id){const g=scene.add.graphics().setDepth(part.depth).setData({fenceId:id,fencePart:part.kind,temporaryFenceArt:true});
 if(part.from)drawBeam(g,part);
 else if(part.kind==='torch'){g.lineStyle(2.2,0x705334).lineBetween(part.x,part.y,part.x,part.y-part.height);g.fillStyle(0xe9ba62).fillEllipse(part.x,part.y-part.height,4.4,6.2);g.fillStyle(0xffe1a1).fillEllipse(part.x,part.y-part.height-.4,2,3.8);}
 else if(part.kind!=='unsupportedGate')drawPost(g,part);
 return g;
}
export function createFenceScene(scene,{catalog,gateItemId='325',cellSize=FARM_CELL}={}){
 if(!scene?.add?.graphics||!catalog||!Number.isFinite(cellSize)||cellSize<=0)throw new TypeError('Invalid fence scene');
 const nodes=new Map();let previous=null,destroyed=false;
 function clear(){for(const node of nodes.values())for(const part of node.parts)part.destroy();nodes.clear();}
 function render(fences=[]){if(destroyed)return;validateFences(fences);const key=JSON.stringify(fences);if(key===previous)return;
  const plans=fences.map(f=>fenceScenePlan(f,fences,{catalog,gateItemId,cellSize}));clear();previous=key;
  for(const plan of plans){const shadow=scene.add.graphics().setDepth(plan.center.y-.08).setData({fenceId:plan.id,fencePart:'contactShadow',temporaryFenceArt:true});shadow.fillStyle(0x493a28,.13).fillEllipse(plan.center.x,plan.center.y+1,cellSize*.75,cellSize*.17);
   const parts=[shadow,...plan.parts.map(part=>drawPart(scene,part,plan.id))];nodes.set(plan.id,{parts,plan,bounds:plan.bounds});
  }
 }
 function hitAt(fences,x,y){validateFences(fences);if(!Number.isFinite(x)||!Number.isFinite(y))return null;return [...fences].reverse().find(f=>x>=f.col*cellSize&&x<(f.col+1)*cellSize&&y>=f.row*cellSize&&y<(f.row+1)*cellSize)??null;}
 function feedback(id,{reducedMotion=false}={}){const n=nodes.get(id);if(!n||reducedMotion||!scene.tweens?.add)return;for(const part of n.parts)scene.tweens.killTweensOf?.(part);scene.tweens.add({targets:n.parts,x:2,duration:50,yoyo:true,repeat:1,onComplete:()=>{for(const part of n.parts)if(part.active)part.x=0;}});}
 function destroy(){if(destroyed)return;destroyed=true;clear();scene.events.off?.('shutdown',destroy);}
 scene.events.once('shutdown',destroy);return Object.freeze({render,hitAt,nodes,feedback,destroy});
}
