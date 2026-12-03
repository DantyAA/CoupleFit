/** Pure preparation for eventually storing the cottage in the same snapshot
 * as construction materials, trees, roads and furniture. Not wired to storage.
 * Schema 6 is a proposed format: it must not be written until building-store,
 * export, all farm writers and the live scene understand and validate it.
 * Local snapshots are not a multiplayer authority.
 */
import {COTTAGE_LAYOUT,cottageLayoutAt} from './cottage-layout.mjs';
import {previewCottagePlacement} from './cottage-placement.mjs';
import {PLANNED_FARM_BOUNDS} from './world-expansion.mjs';

const validAnchor=anchor=>anchor&&typeof anchor==='object'&&!Array.isArray(anchor)&&
  Object.keys(anchor).sort().join(',')==='x,y'&&Number.isSafeInteger(anchor.x)&&Number.isSafeInteger(anchor.y);
export class CottageMoveError extends Error {
  constructor(code,message){super(message);this.name='CottageMoveError';this.code=code;}
}
const fail=(code,message)=>{throw new CottageMoveError(code,message);};

/** Position missing from a validated old building snapshot means the original
 * location; a bad new location is an error, never a fallback or a reset. */
export function cottageLayoutFromBuilding(snapshot){
  if(!snapshot||![1,2,3,4,5,6].includes(snapshot.schemaVersion))
    fail('UNSUPPORTED_SCHEMA','建造存档版本不支持，原内容已保留。');
  if(snapshot.schemaVersion<6)return COTTAGE_LAYOUT;
  const anchor=snapshot.cottage;
  if(!validAnchor(anchor))fail('CORRUPT_SAVE','主屋位置存档格式异常，原内容已保留。');
  const layout=cottageLayoutAt(anchor.x,anchor.y),r=layout.protectedArea,b=PLANNED_FARM_BOUNDS;
  if(r.left<b.x||r.top<b.y||r.right>b.x+b.width||r.bottom>b.y+b.height)
    fail('CORRUPT_SAVE','主屋位置超出农场，原内容已保留。');
  return layout;
}

/** Compute an unpublished v6 snapshot. The caller must validate and reload
 * all occupancy under the shared farm lock and pass that same building object
 * to the preview. This function does not perform I/O, debit resources, establish
 * authority, or grant permission to persist the proposed schema. */
export function prepareCottageBuildingMove(building,anchor,{expectedRevision,occupancy}={}){
  if(!building||![5,6].includes(building.schemaVersion)||!Number.isSafeInteger(building.revision)||building.revision<0)
    fail('INVALID_SNAPSHOT','请先读取完整的建造存档。');
  cottageLayoutFromBuilding(building);
  if(!Number.isSafeInteger(expectedRevision)||building.revision!==expectedRevision)
    fail('REVISION_CONFLICT','农场布局已变化，请重新选择。');
  if(building.revision===Number.MAX_SAFE_INTEGER)fail('REVISION_LIMIT','建造存档版本已达上限。');
  if(!validAnchor(anchor))fail('INVALID_ANCHOR','请选择有效的主屋位置。');
  if(!occupancy||occupancy.buildings!==building)
    fail('INVALID_OCCUPANCY','请使用锁内重新读取的农场布局。');
  const result=previewCottagePlacement(anchor,occupancy);
  if(!result.ok)fail(result.code,result.message);
  // Copy all existing data, preserving it as part of one future storage write.
  const next=JSON.parse(JSON.stringify(building));
  next.schemaVersion=6;next.revision++;next.cottage={x:anchor.x,y:anchor.y};
  return {next,layout:result.layout};
}
