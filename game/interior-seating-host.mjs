/** Source seating in normalized square tiles; the renderer maps Y to the room's
 * existing 48px floor grid. Occupancy is transient, never a second room ledger. */
import {INTERIOR_CATALOG,validateInteriorLayout,validateInteriorActors} from './interior-layout.mjs';
import {createFurnitureState,furnitureCheckForAction,furnitureAddSittingFarmer,furnitureSittingDirection} from './ported/furniture/furniture.mjs';
export const isInteriorSeat=item=>item?.kind==='chair'||item?.kind==='bench';
export function planInteriorSeat({room,furnitureId,actorId,actorPosition,occupied=[]}){
 if(!validateInteriorLayout(room).ok||typeof actorId!=='string'||!Number.isFinite(actorPosition?.x)||!Number.isFinite(actorPosition?.y))throw Error('INVALID_INTERIOR_SEATING_CONTEXT');
 if(!validateInteriorActors(room,[{id:actorId,x:Math.floor(actorPosition.x),y:Math.floor(actorPosition.y)}]).ok)throw Error('INVALID_INTERIOR_SEATING_CONTEXT');
 const item=room.furniture.find(i=>i.id===furnitureId);if(!isInteriorSeat(item))throw Error('INTERIOR_SEAT_UNAVAILABLE');
 const spec=INTERIOR_CATALOG[item.kind],turned=item.rotation%180!==0,w=turned?spec.height:spec.width,h=turned?spec.width:spec.height;
 const state=createFurnitureState({itemId:item.kind,type:item.kind==='chair'?0:1,tile:{x:item.x,y:item.y},bounds:{x:item.x*64,y:item.y*64,width:w*64,height:h*64},defaultBounds:{x:item.x*64,y:item.y*64,width:spec.width*64,height:spec.height*64},rotations:4,currentRotation:item.rotation/90,sittingFarmers:occupied});
 const action=furnitureCheckForAction(state,{hasLocation:true});if(!action.effects?.some(e=>e.type==='begin-sitting'))throw Error('INTERIOR_SEAT_UNAVAILABLE');
 const sit=furnitureAddSittingFarmer(state,{id:actorId,standingPosition:{x:actorPosition.x*64,y:actorPosition.y*64}});
 if(sit.position===null)throw Error('INTERIOR_SEAT_OCCUPIED_OR_TOO_FAR');
 return{state:sit.state,furnitureId,seat:sit.seat,position:{x:sit.position.x+.5,y:sit.position.y+.5},direction:furnitureSittingDirection(sit.state),roomRevision:room.revision};
}
