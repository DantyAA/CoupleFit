/** Pure local doorway entry latch. Pass the live cottage layout.kitchen point:
 * it is in front of the physical wall, unlike the decorative sprite anchor.
 * The caller owns navigation, opening the room and all persistence checks.
 *
 * Entry requires an unblocked sample farther than 70 world pixels, followed
 * by reaching the inclusive 36px doorway circle. Initial placement inside,
 * blocked transitions and moving the cottage onto a person never auto-enter.
 * After leaving a room, call latch() before positioning at layout.approach;
 * that marker is 65px from the doorway, so walking away is needed to rearm.
 */
export const COTTAGE_DOORWAY_ENTER_RADIUS=36;
export const COTTAGE_DOORWAY_REARM_RADIUS=70;
const point=p=>p!==null&&typeof p==='object'&&!Array.isArray(p)&&Number.isFinite(p.x)&&Number.isFinite(p.y);

export function createCottageDoorway(){
 let armed=false,trackedDoor=null;
 const latch=()=>{armed=false;};
 const reset=()=>{latch();trackedDoor=null;};
 return Object.freeze({
  update(input){
   if(!input||typeof input!=='object'||Array.isArray(input)){reset();return false;}
   const {position,door,blocked=false}=input;
   if(!point(position)||!point(door)||typeof blocked!=='boolean'){reset();return false;}
   if(!trackedDoor||trackedDoor.x!==door.x||trackedDoor.y!==door.y){
    latch();trackedDoor={x:door.x,y:door.y};
   }
   if(blocked){latch();return false;}
   const distance=Math.hypot(position.x-door.x,position.y-door.y);
   if(!Number.isFinite(distance)){latch();return false;}
   if(distance>COTTAGE_DOORWAY_REARM_RADIUS){armed=true;return false;}
   if(armed&&distance<=COTTAGE_DOORWAY_ENTER_RADIUS){latch();return true;}
   return false;
  },
  latch,
  reset,
 });
}
