/** Reuse ResourceClump's real multi-tile renderer/hit-test/feedback and geometry. */
import {createResourceClumpScene,resourceClumpApproachPoints} from './resource-clump-scene.mjs';
import {giantCropBoundingBox} from './ported/farming/giant-crop.mjs';
export {resourceClumpApproachPoints as giantCropApproachPoints};
export function giantCropPoint(entity){const r=giantCropBoundingBox(entity,{tileSize:48});return {id:`giant-crop:${entity.id}`,x:r.x+r.width/2,y:r.y+r.height/2};}
export function createGiantCropScene(scene){const base=createResourceClumpScene(scene);return{...base,render(ledger){base.render(ledger);for(const e of ledger?.entities??[]){const node=base.nodes.get(e.id);if(!node)continue;const r=giantCropBoundingBox(e,{tileSize:48});node.image.setTexture('pumpkin').setDisplaySize(r.width+18,r.height+38).setData({temporaryGiantCropArt:true,giantCropId:e.id});}}};}
