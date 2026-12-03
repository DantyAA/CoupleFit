import atlasUrl from '../assets/2d/interiors/cottage-kitchen-atlas-v1.webp';
import rawUrl from '../assets/2d/inventory-carrot.webp';
export const KITCHEN_ATLAS_URL=atlasUrl;
export const KITCHEN_RAW_URL=rawUrl;
export const KITCHEN_ATLAS_KEY='cottage-kitchen-art';
export const KITCHEN_ART_FRAMES=Object.freeze({
 kitchen_sink:{x:54,y:23,width:277,height:382},
 kitchen_prep:{x:420,y:100,width:421,height:301},
 kitchen_stove:{x:924,y:36,width:304,height:373},
 kitchen_plating:{x:33,y:514,width:322,height:298},
 kitchen_counter:{x:406,y:515,width:453,height:296},
 food_washed:{x:932,y:516,width:309,height:278},
 food_chopped:{x:61,y:948,width:263,height:235},
 food_cooked:{x:444,y:856,width:340,height:329},
 food_plated:{x:915,y:926,width:307,height:263},
});
export function createKitchenIcon(kind,{size=36}={}){
 const root=document.createElement('span');root.className='kitchen-object-icon';root.setAttribute('aria-hidden','true');Object.assign(root.style,{width:`${size}px`,height:`${size}px`,display:'inline-grid',placeItems:'center',flexShrink:'0'});
 if(kind==='food_raw'){const image=document.createElement('img');image.src=rawUrl;image.alt='';Object.assign(image.style,{width:'100%',height:'100%',objectFit:'contain'});root.append(image);return root;}
 const frame=KITCHEN_ART_FRAMES[kind];if(!frame)throw new TypeError('Unknown kitchen art');
 const image=document.createElement('span'),scale=size/Math.max(frame.width,frame.height);Object.assign(image.style,{display:'block',width:`${frame.width*scale}px`,height:`${frame.height*scale}px`,backgroundImage:`url(${JSON.stringify(atlasUrl)})`,backgroundRepeat:'no-repeat',backgroundSize:`${1283*scale}px ${1226*scale}px`,backgroundPosition:`${-frame.x*scale}px ${-frame.y*scale}px`});root.append(image);return root;
}
