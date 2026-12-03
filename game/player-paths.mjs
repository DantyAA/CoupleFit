/** Local-only player paving. This save is separate from health and farm data.
 * Paving is currently free: do not debit a different storage key until a single
 * authoritative transaction can update the path and materials together.
 * Legacy original-path removals remain readable for migration only. Current
 * original-path edits are owned by building-store, not this storage key.
 * Cooperating farm writers must hold withFarmWriteLock while editing.
 */
import {FARM_CELL, canTill, tileFromId} from './farm-geometry.mjs';
import {readOriginalTreeState} from './fixed-tree-layout.mjs';
import {furnitureObstacles} from './furniture-collision.mjs';
import {validateOriginalPathRemovals} from './original-paths.mjs';

export const PLAYER_PATHS_SAVE_KEY = 'couplefit-player-paths-v1';
export const PLAYER_PATH_STYLES = Object.freeze(['stone', 'wood']);
const MAX_TILES = 4000;
const empty = () => ({schemaVersion:2, revision:0, tiles:[], removedOriginalTiles:[]});
const validNumber = n => Number.isSafeInteger(n) && n >= 0;
const validStyle = style => PLAYER_PATH_STYLES.includes(style);
const validTile = id => typeof id === 'string' && tileFromId(id)?.id === id;
const exact = (value, keys) => value && typeof value === 'object' && !Array.isArray(value)
  && Object.keys(value).sort().join(',') === [...keys].sort().join(',');
const copy = state => JSON.parse(JSON.stringify(state));
export class PlayerPathError extends Error {
  constructor(code, message, cause) { super(message, {cause}); this.name = 'PlayerPathError'; this.code = code; }
}
const fail = (code, message) => { throw new PlayerPathError(code, message); };
function validate(state) {
  if (!state || ![1,2].includes(state.schemaVersion)) fail('UNSUPPORTED_SCHEMA', '道路存档版本不支持，原内容已保留。');
  const keys = state.schemaVersion === 1 ? ['schemaVersion','revision','tiles'] : ['schemaVersion','revision','tiles','removedOriginalTiles'];
  if (!exact(state,keys) || !validNumber(state.revision) || !Array.isArray(state.tiles) || state.tiles.length > MAX_TILES ||
      state.tiles.some(t => !exact(t,['tileId','style']) || !validTile(t.tileId) || !validStyle(t.style)) ||
      new Set(state.tiles.map(t => t.tileId)).size !== state.tiles.length)
    fail('CORRUPT_SAVE', '道路存档格式异常，原内容已保留。');
  if (state.schemaVersion === 2) {
    try { validateOriginalPathRemovals(state.removedOriginalTiles); }
    catch { fail('CORRUPT_SAVE', '原有道路存档格式异常，原内容已保留。'); }
  }
  return state;
}
const overlaps = (a,b) => a.x < b.x+b.width && a.x+a.width > b.x && a.y < b.y+b.height && a.y+a.height > b.y;
const tileRect = tile => ({x:tile.x-FARM_CELL/2,y:tile.y-FARM_CELL/2,width:FARM_CELL,height:FARM_CELL});
/** Pass complete fresh snapshots, including legacy plots. Additional rectangles
 * must include buildings, permanent objects and actors that must stay clear.
 * This is a local advisory check, not an atomic multiplayer reservation.
 */
export function checkPathPlacement(tileId, {plots, furniture, obstacles, originalTrees, removedOriginalTiles, cottageLayout} = {}) {
  const tile = validTile(tileId) ? tileFromId(tileId) : null;
  try {readOriginalTreeState(originalTrees);} catch {return {ok:false, code:'INVALID_OCCUPANCY', message:'无法确认原有树木状态。'};}
  try {if (removedOriginalTiles !== undefined) validateOriginalPathRemovals(removedOriginalTiles);}
  catch {return {ok:false, code:'INVALID_OCCUPANCY', message:'无法确认原有道路状态。'};}
  if (!tile || !canTill(tile, originalTrees, removedOriginalTiles, cottageLayout,{allowCottageEntrance:true})) return {ok:false, code:'INVALID_GROUND', message:'请选择空闲的草地铺路。'};
  if (!Array.isArray(plots) || !Array.isArray(furniture) || !Array.isArray(obstacles) ||
      plots.some(p => !p || !Number.isFinite(p.x) || !Number.isFinite(p.y)) ||
      obstacles.some(r => !r || !Number.isFinite(r.x) || !Number.isFinite(r.y) || !Number.isFinite(r.width) || !Number.isFinite(r.height) || r.width < 0 || r.height < 0))
    return {ok:false, code:'INVALID_OCCUPANCY', message:'无法确认土地是否空闲。'};
  let rectangles;
  try { rectangles = furnitureObstacles(furniture); } catch { return {ok:false, code:'INVALID_OCCUPANCY', message:'无法确认家具位置。'}; }
  const footprint = tileRect(tile);
  if (plots.some(p => overlaps(footprint, tileRect(p))) || [...rectangles,...obstacles].some(r => overlaps(footprint,r)))
    return {ok:false, code:'OCCUPIED', message:'这里已有农田或物品。'};
  return {ok:true, tile};
}
/** Call from both till and furniture placement before committing. Paths are
 * walkable ground; do not add them to character navigation obstacles. */
export function pathOccupiesRect(state, rect) {
  validate(state);
  if (!rect || !Number.isFinite(rect.x) || !Number.isFinite(rect.y) || !Number.isFinite(rect.width) || !Number.isFinite(rect.height) || rect.width < 0 || rect.height < 0) throw new TypeError('Invalid footprint');
  return state.tiles.some(t => overlaps(rect, tileRect(tileFromId(t.tileId))));
}
export function createPlayerPathStore({storage} = {}) {
  if (storage === undefined) { try { storage = globalThis.localStorage; } catch (cause) { throw new PlayerPathError('STORAGE_UNAVAILABLE','道路存档不可用。',cause); } }
  if (!storage || typeof storage.getItem !== 'function' || typeof storage.setItem !== 'function') fail('STORAGE_UNAVAILABLE','道路存档不可用。');
  const read = () => { try { return storage.getItem(PLAYER_PATHS_SAVE_KEY); } catch (cause) { throw new PlayerPathError('STORAGE_READ','读取道路存档失败。',cause); } };
  const decode = raw => { if (raw === null) return empty(); let state; try { state = JSON.parse(raw); } catch (cause) { throw new PlayerPathError('CORRUPT_SAVE','道路存档无法解析，原内容已保留。',cause); } validate(state); return state.schemaVersion === 1 ? {...state,schemaVersion:2,removedOriginalTiles:[]} : state; };
  return Object.freeze({
    load() { return copy(decode(read())); },
    // Caller holds withFarmWriteLock and obtains all occupancy snapshots inside
    // that lock. This is local coordination, not a server transaction.
    commit(command, {expectedRevision, plots, furniture, obstacles, originalTrees, removedOriginalTiles, cottageLayout} = {}) {
      const raw = read(), state = decode(raw);
      if (expectedRevision !== undefined && (!validNumber(expectedRevision) || expectedRevision !== state.revision)) fail('REVISION_CONFLICT','道路已更新，请重新读取。');
      if (!command || !validTile(command.tileId) ||
          !(command.type === 'place' ? exact(command,['type','tileId','style']) :
            command.type === 'remove' && exact(command,['type','tileId']))) fail('INVALID_COMMAND','道路位置或操作无效。');
      const index = state.tiles.findIndex(t => t.tileId === command.tileId);
      if (command.type === 'place') {
        if (!validStyle(command.style)) fail('INVALID_COMMAND','道路样式无效。');
        const result = checkPathPlacement(command.tileId,{plots,furniture,obstacles,originalTrees,removedOriginalTiles,cottageLayout});
        if (!result.ok) fail(result.code,result.message);
        if (index < 0) { if (state.tiles.length >= MAX_TILES) fail('PATH_LIMIT','道路数量已达上限。'); state.tiles.push({tileId:command.tileId,style:command.style}); }
        else state.tiles[index].style = command.style;
      } else if (command.type === 'remove') {
        if (index < 0) fail('NOT_FOUND','这里没有玩家铺设的道路。');
        state.tiles.splice(index,1);
      } else fail('INVALID_COMMAND','未知道路操作。');
      if (state.revision === Number.MAX_SAFE_INTEGER) fail('REVISION_LIMIT','道路存档版本已达上限。');
      state.revision++; validate(state);
      if (read() !== raw) fail('REVISION_CONFLICT','道路已更新，请重试。');
      try { storage.setItem(PLAYER_PATHS_SAVE_KEY,JSON.stringify(state)); } catch (cause) { throw new PlayerPathError('STORAGE_WRITE','道路保存失败。',cause); }
      return copy(state);
    }
  });
}
