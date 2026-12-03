import atlasUrl from '../assets/2d/interiors/cottage-tabletop-atlas-v1.webp';

export const TABLETOP_ATLAS_URL=atlasUrl;
export const TABLETOP_ATLAS_KEY='cottage-interior-decorations';
// Alpha-bound sampling rectangles, not edited or independently rescaled art.
export const TABLETOP_ART_FRAMES=Object.freeze({
 wooden_cup:Object.freeze({x:130,y:237,width:340,height:295}),
 flower_vase:Object.freeze({x:646,y:147,width:326,height:423}),
 fruit_bowl:Object.freeze({x:1128,y:185,width:398,height:368}),
 clean_table:Object.freeze({x:1594,y:105,width:559,height:529}),
});
/** Identical pixels for HUD previews and world sprites, with preserved aspect. */
export function createDecorationIcon(kind,{size=36}={}){
 const frame=TABLETOP_ART_FRAMES[kind];if(!frame||!Number.isFinite(size)||size<=0)throw new TypeError('Unknown tabletop art');
 const root=document.createElement('span');root.className='interior-decoration-icon';root.setAttribute('aria-hidden','true');
 Object.assign(root.style,{width:`${size}px`,height:`${size}px`,display:'inline-grid',placeItems:'center',flexShrink:'0'});
 const image=document.createElement('span'),scale=size/Math.max(frame.width,frame.height);
 Object.assign(image.style,{display:'block',width:`${frame.width*scale}px`,height:`${frame.height*scale}px`,backgroundImage:`url(${JSON.stringify(atlasUrl)})`,backgroundRepeat:'no-repeat',backgroundSize:`${2172*scale}px ${724*scale}px`,backgroundPosition:`${-frame.x*scale}px ${-frame.y*scale}px`});root.append(image);return root;
}
