import {tileFromId} from './farm-grid.mjs';
export const worldSignPoints=ledger=>(ledger?.signs??[]).map(sign=>({...tileFromId(sign.tileId),worldSignId:sign.id}));
export const worldSignObstacles=ledger=>worldSignPoints(ledger).map(p=>({x:p.x-10,y:p.y-7,width:20,height:14}));
