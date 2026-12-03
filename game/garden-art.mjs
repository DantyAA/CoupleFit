import gazania from '../assets/2d/garden/gazania.png';
import heliophila from '../assets/2d/garden/heliophila.png';
import emptyPlanter from '../assets/2d/garden/empty-planter.png';
import seedPacket from '../assets/2d/inventory-seed-packet.webp';

export const GARDEN_ASSET_URLS=Object.freeze({gazania,heliophila,emptyPlanter});
// Native runtime frames from actual alpha bounds (>8). Source PNGs remain intact.
export const GARDEN_ART_FRAMES=Object.freeze({
 gazania:Object.freeze({x:68,y:217,width:563,height:388}),
 heliophila:Object.freeze({x:143,y:206,width:485,height:413}),
 emptyPlanter:Object.freeze({x:55,y:100,width:658,height:561}),
});
const names={gazania:'勋章菊',heliophila:'白野花',emptyPlanter:'空木花箱'};
function framedIcon(kind,size){
 const frame=GARDEN_ART_FRAMES[kind],scale=size/Math.max(frame.width,frame.height),image=document.createElement('span');
 Object.assign(image.style,{display:'block',width:`${frame.width*scale}px`,height:`${frame.height*scale}px`,backgroundImage:`url(${JSON.stringify(GARDEN_ASSET_URLS[kind])})`,backgroundRepeat:'no-repeat',backgroundSize:`${768*scale}px ${768*scale}px`,backgroundPosition:`${-frame.x*scale}px ${-frame.y*scale}px`});return image;
}
/** Real rendered flowers in inventory and world, never an independent reward. */
export function createGardenIcon(kind,{size=36}={}){
 if(!Number.isFinite(size)||size<=0)throw new TypeError('Invalid garden icon size');
 const root=document.createElement('span');root.className='garden-art-icon';root.setAttribute('aria-hidden','true');
 Object.assign(root.style,{width:`${size}px`,height:`${size}px`,display:'inline-grid',placeItems:'center',flexShrink:'0',position:'relative'});
 if(kind==='bouquet'){
  // A UI arrangement of the same harvested species, not a new source asset.
  for(const [species,left,top] of [['gazania',0,.23],['gazania',.32,.23],['heliophila',.18,0]]){
   const image=framedIcon(species,size*.7);Object.assign(image.style,{position:'absolute',left:`${size*left}px`,top:`${size*top}px`});root.append(image);
  }
 }else if(GARDEN_ART_FRAMES[kind]){root.append(framedIcon(kind,size));root.title=names[kind]}
 else if(kind==='gazaniaSeed'||kind==='heliophilaSeed'||kind==='seedPacket'){
  const image=document.createElement('img');image.src=seedPacket;image.alt='';image.width=size;image.height=size;image.style.objectFit='contain';root.append(image);
 }else throw new TypeError('Unknown garden art');
 return root;
}
