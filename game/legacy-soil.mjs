/** Local preservation of soil inferred from historical crop plots.
 * This is a separate localStorage record from crops and terrain. Its revision
 * checks detect observed changes but localStorage has no cross-tab atomic CAS.
 * Callers must preserve before deleting a crop, and re-read occupancy immediately
 * before reclaiming soil; these operations are not a cross-record transaction.
 */
import {tileFromId} from './farm-geometry.mjs';

export const LEGACY_SOIL_SAVE_KEY = 'couplefit-legacy-soil-v1';
export class LegacySoilError extends Error {
  constructor(code, message, cause) { super(message, {cause}); this.name = 'LegacySoilError'; this.code = code; }
}
const fail = (code, message) => { throw new LegacySoilError(code, message); };
const integer = value => Number.isSafeInteger(value) && value >= 0;
const exact = (value, keys) => value && typeof value === 'object' && !Array.isArray(value)
  && Object.keys(value).sort().join(',') === [...keys].sort().join(',');
// Historical planted tiles can be on land the current map would not allow tilling.
// Preserve their soil regardless, but reject noncanonical or out-of-map IDs.
export const isLegacySoilPlotId = id => typeof id === 'string'
  && (/^field-(?:[1-9]|1[0-2])$/.test(id) || Boolean(tileFromId(id)?.id === id));
const copy = state => ({schemaVersion:1, revision:state.revision, plots:[...state.plots]});
function validate(state) {
  if (state && Number.isSafeInteger(state.schemaVersion) && state.schemaVersion !== 1)
    fail('UNSUPPORTED_SCHEMA', '旧耕地存档版本不支持，原内容已保留。');
  if (!exact(state,['schemaVersion','revision','plots']) || state.schemaVersion !== 1
      || !integer(state.revision) || !Array.isArray(state.plots) || state.plots.length > 1000
      || !state.plots.every(isLegacySoilPlotId) || new Set(state.plots).size !== state.plots.length)
    fail('CORRUPT_SAVE', '旧耕地存档格式异常，原内容已保留。');
  return state;
}
export function createLegacySoilStore({storage} = {}) {
  if (storage === undefined) {
    try { storage = globalThis.localStorage; }
    catch (cause) { throw new LegacySoilError('STORAGE_UNAVAILABLE','本机旧耕地存档不可用。',cause); }
  }
  if (!storage || typeof storage.getItem !== 'function' || typeof storage.setItem !== 'function')
    fail('STORAGE_UNAVAILABLE','本机旧耕地存档不可用。');
  const read = () => {
    try { return storage.getItem(LEGACY_SOIL_SAVE_KEY); }
    catch (cause) { throw new LegacySoilError('STORAGE_READ','读取旧耕地失败。',cause); }
  };
  const decode = raw => {
    if (raw === null) return {schemaVersion:1,revision:0,plots:[]};
    let state;
    try { state=JSON.parse(raw); }
    catch (cause) { throw new LegacySoilError('CORRUPT_SAVE','旧耕地存档无法解析，原内容已保留。',cause); }
    return validate(state);
  };
  const checkRevision = (state, revision) => {
    if (revision !== undefined && (!integer(revision) || revision !== state.revision))
      fail('REVISION_CONFLICT','旧耕地存档已更新，请重新读取。');
  };
  const save = (raw, state) => {
    if (state.revision === Number.MAX_SAFE_INTEGER) fail('REVISION_LIMIT','旧耕地存档已达到版本上限。');
    state.revision++; validate(state);
    if (read() !== raw) fail('REVISION_CONFLICT','旧耕地存档已更新，请重新读取。');
    try { storage.setItem(LEGACY_SOIL_SAVE_KEY,JSON.stringify(state)); }
    catch (cause) { throw new LegacySoilError('STORAGE_WRITE','保存旧耕地失败，操作未保存。',cause); }
    return copy(state);
  };
  return Object.freeze({
    load() { return copy(decode(read())); },
    preserve(plotId, {expectedRevision} = {}) {
      if (!isLegacySoilPlotId(plotId)) fail('INVALID_PLOT','旧耕地的位置无效。');
      const raw=read(), state=decode(raw); checkRevision(state, expectedRevision);
      if (state.plots.includes(plotId)) return copy(state);
      if (state.plots.length >= 1000) fail('PLOT_LIMIT','旧耕地数量已达到上限。');
      state.plots.push(plotId); return save(raw,state);
    },
    reclaim(plotId, options) {
      if (!isLegacySoilPlotId(plotId)) fail('INVALID_PLOT','旧耕地的位置无效。');
      if (!options || typeof options !== 'object' || Array.isArray(options)
          || !Array.isArray(options.occupiedPlotIds) || options.occupiedPlotIds.length > 1000
          || !Array.from(options.occupiedPlotIds).every(id => typeof id === 'string' && /^[a-zA-Z0-9_-]{1,40}$/.test(id)
            && !['__proto__','constructor','prototype'].includes(id))
          || new Set(options.occupiedPlotIds).size !== options.occupiedPlotIds.length)
        fail('INVALID_OCCUPANCY','无法确认土地上是否有作物，请重新读取。');
      const raw=read(), state=decode(raw); checkRevision(state,options.expectedRevision);
      if (options.occupiedPlotIds.includes(plotId)) fail('PLOT_OCCUPIED','这块土地还有作物，请先收获。');
      const index=state.plots.indexOf(plotId);
      if (index < 0) fail('NOT_TILLED','这块土地尚未保留。');
      state.plots.splice(index,1); return save(raw,state);
    }
  });
}
