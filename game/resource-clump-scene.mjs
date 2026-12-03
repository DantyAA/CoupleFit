/** Formal-map presentation bridge. Existing stone art is temporary, not a
 * dedicated ore model or a completed mining animation. No persistence here. */
import {FARM_CELL} from './farm-grid.mjs';
import {resourceClumpBoundingBox} from './ported/terrain/resource-clump.mjs';
export const resourceClumpTargetId=id=>`resource-clump:${id}`;
export function resourceClumpPoint(entity){const r=resourceClumpBoundingBox(entity,{tileSize:FARM_CELL});return {id:resourceClumpTargetId(entity.id),x:r.x+r.width/2,y:r.y+r.height/2};}
export function resourceClumpApproachPoints(entity){const r=resourceClumpBoundingBox(entity,{tileSize:FARM_CELL});return [{x:r.x-58,y:r.y+r.height/2},{x:r.x+r.width+58,y:r.y+r.height/2},{x:r.x+r.width/2,y:r.y+r.height+58},{x:r.x+r.width/2,y:r.y-58}];}
export function createResourceClumpScene(scene){
 let key=null;const nodes=new Map();
 function clear(){for(const n of nodes.values()){n.image.destroy();n.shadow.destroy();}nodes.clear();}
 function render(ledger){const next=JSON.stringify(ledger?.entities??[]);if(next===key)return;key=next;clear();
  for(const entity of ledger?.entities??[]){if(entity.destroyed)continue;const r=resourceClumpBoundingBox(entity,{tileSize:FARM_CELL}),x=r.x+r.width/2,y=r.y+r.height;
   const shadow=scene.add.ellipse(x,y-5,r.width*.9,18,0x354229,.2).setDepth(y-.03);
   const image=scene.add.image(x,y,'resource-stones').setOrigin(.5,1).setDisplaySize(r.width+10,r.height+8).setDepth(y).setData({resourceClumpId:entity.id,resourceClumpHealth:entity.health,temporaryResourceArt:true});
   nodes.set(entity.id,{image,shadow});
  }
 }
 function feedback(id,{reducedMotion=false}={}){const node=nodes.get(id);if(!node||reducedMotion)return;scene.tweens.add({targets:node.image,x:node.image.x+3,yoyo:true,repeat:1,duration:45,onComplete:()=>{if(node.image.active)node.image.x=Math.round(node.image.x/24)*24;}});}
 function hitAt(ledger,x,y){return (ledger?.entities??[]).find(e=>{if(e.destroyed)return false;const r=resourceClumpBoundingBox(e,{tileSize:FARM_CELL});return x>=r.x&&x<r.x+r.width&&y>=r.y&&y<r.y+r.height;})??null;}
 scene.events.once('shutdown',clear);return {render,feedback,hitAt,nodes};
}
