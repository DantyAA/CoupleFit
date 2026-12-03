/** Side access for the project's existing 2x3 bed. Existing bed geometry is
 * preserved; source canonical 64px offsets map through each room rotation. */
import {createBedFurniture,setBedType,bedAdditionalPlacementStatus} from './ported/objects/bed-furniture.mjs';
const model=setBedType(createBedFurniture({itemId:'couplefit.bed',tile:{x:0,y:0},bounds:{x:0,y:0,width:128,height:192}}),0);
export function roomBedHasSideAccess(room,bed,solid){
 const transform=({x,y})=>{switch(bed.rotation){case 0:return{x:bed.x+x,y:bed.y+y};case 90:return{x:bed.x+2-y,y:bed.y+x};case 180:return{x:bed.x+1-x,y:bed.y+2-y};case 270:return{x:bed.x+y,y:bed.y+1-x};default:throw new TypeError('Invalid bed rotation');}};
 return bedAdditionalPlacementStatus(model,{location:{id:room.homeId},x:0,y:0},{baseAdditionalPlacementStatus:()=>0,canItemBePlacedHere:(_location,local)=>{const p=transform(local);return p.x>=0&&p.y>=0&&p.x<room.width&&p.y<room.height&&!solid.has(`${p.x},${p.y}`);}})!==-1;
}
/** A previously boxed-in bed is not grounds to reject an unrelated legacy edit.
 * Every new bed and every newly blocked old bed must retain a usable side. */
export function roomBedAccessChangeAllowed(before,after,beforeSolid,afterSolid){return after.furniture.filter(f=>f.kind==='bed').every(bed=>{if(roomBedHasSideAccess(after,bed,afterSolid))return true;const previous=before.furniture.find(f=>f.id===bed.id&&f.kind==='bed');return previous&&previous.x===bed.x&&previous.y===bed.y&&previous.rotation===bed.rotation&&!roomBedHasSideAccess(before,previous,beforeSolid);});}
