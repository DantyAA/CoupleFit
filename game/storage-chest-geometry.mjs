import {tileFromId} from './farm-geometry.mjs';
export const storageChestPoints=ledger=>(ledger?.chests??[]).map(c=>({...tileFromId(c.tileId),chestId:c.id}));
export const storageChestObstacles=ledger=>storageChestPoints(ledger).map(p=>({x:p.x-23,y:p.y-14,width:46,height:28}));
