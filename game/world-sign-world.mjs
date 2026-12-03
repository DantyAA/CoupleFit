import {storageChestWorld} from './storage-chest-world.mjs';
/** Reuse actual ground/roads/soil/actors authority; moving sign alone excluded. */
export function worldSignWorld(farm,context){return{
 near:storageChestWorld(farm,context).near,
 canPlace({type,tileId,sign,ledger}){const remaining=ledger.signs.filter(s=>s.id!==sign?.id),filtered={...farm,worldSigns:{...ledger,signs:remaining}};return storageChestWorld(filtered,context).canPlace({type,tileId,chest:null,ledger:{chests:[...(farm.storageChests?.chests??[]),...remaining.map(s=>({id:s.id,tileId:s.tileId}))]}});}
};}
