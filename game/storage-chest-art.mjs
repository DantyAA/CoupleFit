import atlas from '../assets/2d/storage/oak-chest-atlas-v1.png';
/** CSS samples the original closed half without producing a new bitmap. */
export function createChestKitIcon(size=56){const icon=document.createElement('span');icon.setAttribute('aria-hidden','true');Object.assign(icon.style,{display:'block',width:`${size}px`,height:`${size}px`,backgroundImage:`url(${JSON.stringify(atlas)})`,backgroundSize:'200% 100%',backgroundPosition:'left center',backgroundRepeat:'no-repeat',flexShrink:'0'});return icon;}
