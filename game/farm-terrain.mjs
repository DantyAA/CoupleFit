/** Separate local-only tilled terrain, leaving existing farm and health saves intact.
 * Revision checking is optimistic: localStorage offers no atomic cross-tab CAS.
 * Planting is stored separately and is not a transaction with this store.
 */
export const FARM_TERRAIN_SAVE_KEY = 'couplefit-farm-terrain-v1';
export class FarmTerrainError extends Error {
  constructor(code, message, cause) { super(message, {cause}); this.name = 'FarmTerrainError'; this.code = code; }
}
const fail = (code, message) => { throw new FarmTerrainError(code, message); };
const integer = value => Number.isSafeInteger(value) && value >= 0;
const validTile = value => typeof value === 'string' && /^tile-(?:0|[1-9]\d{0,3})-(?:0|[1-9]\d{0,3})$/.test(value);
const exact = (value, keys) => value && typeof value === 'object' && !Array.isArray(value)
  && Object.keys(value).sort().join(',') === [...keys].sort().join(',');
const copy = state => ({schemaVersion: 1, revision: state.revision, tiles: [...state.tiles]});
const initial = () => ({schemaVersion: 1, revision: 0, tiles: []});
function validate(state) {
  if (state?.schemaVersion !== 1) fail('UNSUPPORTED_SCHEMA', '土地存档版本不支持，原内容已保留。');
  if (!exact(state, ['schemaVersion', 'revision', 'tiles']) || !integer(state.revision)
      || !Array.isArray(state.tiles) || state.tiles.length > 1000
      || !state.tiles.every(validTile) || new Set(state.tiles).size !== state.tiles.length) {
    fail('CORRUPT_SAVE', '土地存档格式异常，原内容已保留。');
  }
  return state;
}
export function createFarmTerrainStore({storage} = {}) {
  if (storage === undefined) {
    try { storage = globalThis.localStorage; }
    catch (cause) { throw new FarmTerrainError('STORAGE_UNAVAILABLE', '本机土地存档不可用。', cause); }
  }
  if (!storage || typeof storage.getItem !== 'function' || typeof storage.setItem !== 'function') {
    fail('STORAGE_UNAVAILABLE', '本机土地存档不可用。');
  }
  const read = () => {
    try { return storage.getItem(FARM_TERRAIN_SAVE_KEY); }
    catch (cause) { throw new FarmTerrainError('STORAGE_READ', '读取土地存档失败。', cause); }
  };
  const decode = raw => {
    if (raw === null) return initial();
    let state;
    try { state = JSON.parse(raw); }
    catch (cause) { throw new FarmTerrainError('CORRUPT_SAVE', '土地存档无法解析，原内容已保留。', cause); }
    return validate(state);
  };
  return Object.freeze({
    load() { return copy(decode(read())); },
    till(tileId, {expectedRevision} = {}) {
      if (!validTile(tileId)) fail('INVALID_TILE', '这块土地的位置无效。');
      const raw = read(), state = decode(raw);
      if (expectedRevision !== undefined && (!integer(expectedRevision) || expectedRevision !== state.revision)) {
        fail('REVISION_CONFLICT', '土地存档已更新，请重新读取。');
      }
      if (state.tiles.includes(tileId)) fail('ALREADY_TILLED', '这块土地已经开垦。');
      if (state.tiles.length >= 1000) fail('TILE_LIMIT', '可开垦地块已达到上限。');
      if (state.revision === Number.MAX_SAFE_INTEGER) fail('REVISION_LIMIT', '土地存档已达到版本上限，原内容已保留。');
      state.tiles.push(tileId);
      state.revision++;
      validate(state);
      if (read() !== raw) fail('REVISION_CONFLICT', '土地存档已更新，请重试。');
      try { storage.setItem(FARM_TERRAIN_SAVE_KEY, JSON.stringify(state)); }
      catch (cause) { throw new FarmTerrainError('STORAGE_WRITE', '保存土地失败，操作未保存。', cause); }
      return copy(state);
    }
  });
}
