/** Adapt source Furniture held-object rules to the existing room ledger.
 * Each existing table slot projects one heldObject; never collapse four slots
 * into one or create a second inventory. The caller validates room/revision,
 * distance, kitchen occupancy and commits the entire room atomically. */
import {createFurnitureState,furnitureDropIn,furniturePickHeldObject} from './ported/furniture/furniture.mjs';
import {INTERIOR_DECORATIONS} from './interior-decorations.mjs';

const decoration=(kind,count)=>({itemId:kind,qualifiedItemId:'(O)'+kind,typeId:'(O)',runtimeType:'Object',objectType:true,bigCraftable:false,count,quality:0,maxStack:999,name:INTERIOR_DECORATIONS[kind].name});
const reject=code=>({ok:false,code});
export function planRoomSurfaceTransfer({table,slot,existingKind=null,incomingKind=null,ownedCount,maxInventory=999}={}){
 if(!table||table.kind!=='table'||!Number.isSafeInteger(table.x)||!Number.isSafeInteger(table.y)||![0,90,180,270].includes(table.rotation)||!Number.isInteger(slot)||slot<0||slot>3||!Number.isSafeInteger(ownedCount)||ownedCount<0||!Number.isSafeInteger(maxInventory)||maxInventory<1||ownedCount>maxInventory)return reject('INVALID_COMMAND');
 if(existingKind!==null&&!Object.hasOwn(INTERIOR_DECORATIONS,existingKind)||incomingKind!==null&&!Object.hasOwn(INTERIOR_DECORATIONS,incomingKind))return reject('INVALID_COMMAND');
 const state=createFurnitureState({itemId:'table',type:11,tile:{x:table.x,y:table.y},bounds:{x:table.x*64,y:table.y*64,width:128,height:128},rotations:4,currentRotation:table.rotation/90,heldObject:existingKind===null?null:decoration(existingKind,1)});
 if(incomingKind!==null){
  if(existingKind!==null)return reject('OCCUPIED');
  if(ownedCount<1)return reject('ITEM_UNAVAILABLE');
  const plan=furnitureDropIn(state,decoration(incomingKind,ownedCount),{hasLocation:true});
  if(!plan.handled||plan.consumed!==1||plan.state.heldObject?.itemId!==incomingKind)return reject('SURFACE_UNAVAILABLE');
  return{ok:true,inventoryCount:plan.remainingItem?.count??0,heldKind:incomingKind,effects:plan.effects};
 }
 if(existingKind===null)return reject('NOT_FOUND');
 const plan=furniturePickHeldObject(state,{addItemToInventory:()=>({accepted:ownedCount<maxInventory})});
 if(!plan.handled)return reject('INVENTORY_LIMIT');
 return{ok:true,inventoryCount:ownedCount+1,heldKind:null,effects:plan.effects};
}
