import {validateHouseDesign} from './house-design.mjs';
import {validateInteriorLayout,validateInteriorActors} from './interior-layout.mjs';
/** Preserve every object, attachment, inventory and finish. This does not move
 * actors or increment revisions: the owning transaction does that exactly once.
 * [] means an explicitly empty home, not multiplayer authentication.
 */
export function resizeInteriorForHouse(room,design,{actors}={}){
 if(!validateHouseDesign(design))return {ok:false,code:'INVALID_HOUSE_DESIGN'};
 const original=validateInteriorLayout(room);if(!original.ok)return original;
 const beforeActors=validateInteriorActors(room,actors,{requireNonempty:false});if(!beforeActors.ok)return beforeActors;
 const next=JSON.parse(JSON.stringify(room));next.width=design.width;next.height=design.depth;next.doorway={x:Math.floor(design.width/2),y:design.depth-1};
 const geometry=validateInteriorLayout(next);if(!geometry.ok)return geometry;
 const afterActors=validateInteriorActors(next,actors,{requireNonempty:false});if(!afterActors.ok)return afterActors;
 return {ok:true,next};
}
