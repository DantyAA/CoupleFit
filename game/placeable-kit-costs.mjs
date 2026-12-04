/** One project-owned material cost for crafting, direct placement and refund. */
export const PLACEABLE_KIT_COSTS=Object.freeze({storage_chest_kit:Object.freeze({driftwood:4}),world_sign:Object.freeze({driftwood:2}),river_trap:Object.freeze({driftwood:4,wildFiber:2})});
/** UI projection only; the farm transaction validates and consumes the real bank. */
export const hasPlaceableKit=(bank,id)=>Object.hasOwn(PLACEABLE_KIT_COSTS,id)&&bank?.slots?.some(item=>(item?.qualifiedItemId??item?.itemId)==='(BC)'+id)===true;
