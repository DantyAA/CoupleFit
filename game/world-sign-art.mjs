import board from '../assets/2d/signs/oak-sign-v1.png';
import carrot from '../assets/2d/inventory-carrot.webp';
import strawberry from '../assets/2d/inventory-strawberry.webp';
import pumpkin from '../assets/2d/inventory-pumpkin.webp';
import jam from '../assets/2d/inventory-strawberry-jam.webp';
import wood from '../assets/2d/inventory-wood.webp';
import soup from '../assets/2d/inventory-carrot-soup.webp';
import seed from '../assets/2d/inventory-seed-packet.webp';
import {unqualifiedItemId} from './ported/items/item.mjs';
import {createChestKitIcon} from './storage-chest-art.mjs';
export const WORLD_SIGN_BOARD_URL=board,WORLD_SIGN_BOARD_KEY='world-sign-board';
const images={carrot,strawberry,pumpkin,strawberry_preserve:jam,strawberryJam:jam,driftwood:wood,carrotSoup:soup,carrotSeed:seed,strawberrySeed:seed,pumpkinSeed:seed};
export function worldSignItemArt(item){const id=unqualifiedItemId(item),url=images[id];return url?{key:'sign-item-'+id,url}:id==='storage_chest_kit'?{key:'storage-chest-atlas',frame:'storage-chest-cropped-closed'}:null;}
export function preloadWorldSignAssets(scene){if(!scene.textures.exists(WORLD_SIGN_BOARD_KEY))scene.load.image(WORLD_SIGN_BOARD_KEY,board);for(const[id,url]of Object.entries(images))if(!scene.textures.exists('sign-item-'+id))scene.load.image('sign-item-'+id,url);}
export function createWorldSignItemIcon(item,size=40){if(unqualifiedItemId(item)==='storage_chest_kit')return createChestKitIcon(size);const art=worldSignItemArt(item);if(art?.url){const image=document.createElement('img');image.src=art.url;image.alt='';image.draggable=false;Object.assign(image.style,{width:`${size}px`,height:`${size}px`,objectFit:'contain'});return image;}const text=document.createElement('span');text.textContent=(item.displayName??item.name??unqualifiedItemId(item)).slice(0,1);return text;}
