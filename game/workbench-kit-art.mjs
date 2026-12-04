import {createChestKitIcon} from './storage-chest-art.mjs';
import trap from '../assets/2d/fishing/willow-trap-v1.png';
import sign from '../assets/2d/signs/oak-sign-v1.png';
/** Reuse each actual placed object's existing project artwork. */
export function createWorkbenchKitIcon(itemId,size=56){
 const id=itemId.replace(/^\(BC\)/,'');if(id==='storage_chest_kit')return createChestKitIcon(size);
 const src={river_trap:trap,world_sign:sign}[id];if(!src)return null;
 const image=document.createElement('img');image.src=src;image.alt='';image.draggable=false;image.style.cssText=`width:${size}px;height:${size}px;object-fit:contain;flex-shrink:0`;return image;
}
