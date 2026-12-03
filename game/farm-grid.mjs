// Shared tile coordinates, independent of terrain and original road rules.
import {PLANNED_FARM_BOUNDS,containsWorldPoint} from './world-expansion.mjs';

export const FARM_CELL=48;
export function tileAt(x,y){
  if(!containsWorldPoint(PLANNED_FARM_BOUNDS,x,y))return null;
  const col=Math.floor(x/FARM_CELL),row=Math.floor(y/FARM_CELL);
  return {id:`tile-${col}-${row}`,x:(col+.5)*FARM_CELL,y:(row+.5)*FARM_CELL};
}
export function tileFromId(id){
  const m=typeof id==='string'&&/^tile-(0|[1-9]\d{0,3})-(0|[1-9]\d{0,3})$/.exec(id);
  return m?tileAt((Number(m[1])+.5)*FARM_CELL,(Number(m[2])+.5)*FARM_CELL):null;
}
