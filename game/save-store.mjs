/** Local-only prototype saves. This is not an authoritative reward ledger or cloud sync.
 * expectedRevision detects stale snapshots; localStorage has no atomic cross-tab CAS.
 * Other CoupleFit storage keys and IndexedDB stores are never read or changed.
 */
export const WORLD_SAVE_KEY = 'couplefit-world-v1';
export const WORLD_RULES = Object.freeze({schemaVersion: 1, growthMs: 60_000, dailyPatGains: 3, feedIntimacy: 2, maxMemories: 30});

export class SaveStoreError extends Error {
  constructor(code, message, cause) { super(message, {cause}); this.name = 'SaveStoreError'; this.code = code; }
}

const copy = value => JSON.parse(JSON.stringify(value));
const fail = (code, message) => { throw new SaveStoreError(code, message); };
const integer = value => Number.isSafeInteger(value) && value >= 0;
const exact = (value, keys) => value && typeof value === 'object' && !Array.isArray(value)
  && Object.keys(value).sort().join(',') === [...keys].sort().join(',');

function initial(at) {
  return {
    schemaVersion: 1, revision: 0, createdAt: at, updatedAt: at,
    player: {id: 'local-player', name: '岛主'},
    pet: {id: 'momo', name: '团团', species: 'cat', intimacy: 0, interactions: 0,
      lastInteractionAt: null, patDay: null, patGains: 0, memories: []},
    inventory: {seed: 3, berry: 0},
    plots: [1, 2, 3].map(n => ({id: `plot-${n}`, crop: null}))
  };
}

function validate(state) {
  if (state?.schemaVersion !== 1) fail('UNSUPPORTED_SCHEMA', '存档版本暂不支持，已保留原始存档。');
  const pet = state.pet;
  const valid = exact(state, ['schemaVersion', 'revision', 'createdAt', 'updatedAt', 'player', 'pet', 'inventory', 'plots'])
    && integer(state.revision) && integer(state.createdAt) && integer(state.updatedAt)
    && exact(state.player, ['id', 'name']) && state.player.id === 'local-player' && state.player.name === '岛主'
    && exact(pet, ['id', 'name', 'species', 'intimacy', 'interactions', 'lastInteractionAt', 'patDay', 'patGains', 'memories'])
    && pet.id === 'momo' && pet.name === '团团' && ['cat', 'dog', 'fox'].includes(pet.species)
    && integer(pet.intimacy) && pet.intimacy <= 100 && integer(pet.interactions)
    && (pet.lastInteractionAt === null || integer(pet.lastInteractionAt))
    && (pet.patDay === null || (typeof pet.patDay === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(pet.patDay)))
    && integer(pet.patGains) && pet.patGains <= WORLD_RULES.dailyPatGains
    && Array.isArray(pet.memories) && pet.memories.length <= WORLD_RULES.maxMemories
    && pet.memories.every(m => exact(m, ['id', 'kind', 'at', 'gain']) && typeof m.id === 'string'
      && ['pet', 'feed'].includes(m.kind) && integer(m.at) && integer(m.gain) && m.gain <= WORLD_RULES.feedIntimacy)
    && exact(state.inventory, ['seed', 'berry']) && integer(state.inventory.seed) && integer(state.inventory.berry)
    && Array.isArray(state.plots) && state.plots.length === 3
    && state.plots.every((p, i) => exact(p, ['id', 'crop']) && p.id === `plot-${i + 1}`
      && (p.crop === null || (exact(p.crop, ['kind', 'plantedAt', 'readyAt']) && p.crop.kind === 'moonberry'
        && integer(p.crop.plantedAt) && integer(p.crop.readyAt) && p.crop.readyAt - p.crop.plantedAt === WORLD_RULES.growthMs)));
  if (!valid) fail('CORRUPT_SAVE', '存档格式异常，已保留原始存档。');
  return state;
}

export function createWorldStore({storage, now = () => Date.now(), key = WORLD_SAVE_KEY} = {}) {
  if (storage === undefined) {
    try { storage = globalThis.localStorage; }
    catch (cause) { throw new SaveStoreError('STORAGE_UNAVAILABLE', '本机存档不可用，请检查浏览器存储权限。', cause); }
  }
  if (!storage || typeof storage.getItem !== 'function' || typeof storage.setItem !== 'function') {
    fail('STORAGE_UNAVAILABLE', '本机存档不可用，请检查浏览器存储权限。');
  }
  const time = () => {
    const at = now();
    if (!integer(at) || at > 8_640_000_000_000_000) fail('INVALID_CLOCK', '设备时间不可用。');
    return at;
  };
  const readRaw = () => {
    try { return storage.getItem(key); }
    catch (cause) { throw new SaveStoreError('STORAGE_READ', '无法读取本机存档。', cause); }
  };
  const decode = raw => {
    if (raw === null) return initial(time());
    let parsed;
    try { parsed = JSON.parse(raw); }
    catch (cause) { throw new SaveStoreError('CORRUPT_SAVE', '存档无法解析，已保留原始存档。', cause); }
    validate(parsed);
    // Explicit v1 compatibility: early previews used dog/fox placeholder appearances.
    // Normalize only the species in memory; do not write until a real commit.
    // Revision, inventory, memories, timestamps and all other values stay intact.
    if (['fox','dog'].includes(parsed.pet.species)) parsed.pet.species = 'cat';
    return parsed;
  };
  return Object.freeze({
    load() { return copy(decode(readRaw())); },
    commit(command, {expectedRevision} = {}) {
      const raw = readRaw();
      const state = decode(raw);
      if (expectedRevision !== undefined && (!integer(expectedRevision) || expectedRevision !== state.revision)) {
        fail('REVISION_CONFLICT', '存档已在其他页面更新，请重新读取后操作。');
      }
      if (!command || typeof command !== 'object' || Array.isArray(command)) fail('INVALID_COMMAND', '未知游戏操作。');
      const at = time();
      let gain = 0;
      switch (command.type) {
        case 'plant': {
          if (!exact(command, ['type', 'plotId'])) fail('INVALID_COMMAND', '种植操作参数无效。');
          const plot = state.plots.find(p => p.id === command.plotId);
          if (!plot) fail('INVALID_PLOT', '这块土地不存在。');
          if (plot.crop) fail('PLOT_OCCUPIED', '这块土地已经种下果实。');
          if (state.inventory.seed < 1) fail('INSUFFICIENT_SEEDS', '种子不足。');
          state.inventory.seed -= 1;
          plot.crop = {kind: 'moonberry', plantedAt: at, readyAt: at + WORLD_RULES.growthMs};
          break;
        }
        case 'harvest': {
          if (!exact(command, ['type', 'plotId'])) fail('INVALID_COMMAND', '收获操作参数无效。');
          const plot = state.plots.find(p => p.id === command.plotId);
          if (!plot) fail('INVALID_PLOT', '这块土地不存在。');
          if (!plot.crop) fail('EMPTY_PLOT', '这块土地还没有种植。');
          if (at < plot.crop.readyAt) fail('CROP_NOT_READY', '果实还在生长，可以稍后回来。');
          state.inventory.berry += 2;
          state.inventory.seed += 1;
          plot.crop = null;
          break;
        }
        case 'feed':
        case 'pet': {
          if (!exact(command, ['type'])) fail('INVALID_COMMAND', '互动操作参数无效。');
          if (command.type === 'feed') {
            if (state.inventory.berry < 1) fail('INSUFFICIENT_FOOD', '暂时没有月莓，可以先抚摸陪伴。');
            state.inventory.berry -= 1;
            gain = WORLD_RULES.feedIntimacy;
          } else {
            const day = new Date(at).toISOString().slice(0, 10); // UTC day; no missed-day penalty.
            if (state.pet.patDay !== day) { state.pet.patDay = day; state.pet.patGains = 0; }
            if (state.pet.patGains < WORLD_RULES.dailyPatGains) { state.pet.patGains += 1; gain = 1; }
          }
          gain = Math.min(gain, 100 - state.pet.intimacy);
          state.pet.intimacy += gain;
          state.pet.interactions += 1;
          state.pet.lastInteractionAt = at;
          state.pet.memories.push({id: `memory-${state.revision + 1}`, kind: command.type, at, gain});
          state.pet.memories = state.pet.memories.slice(-WORLD_RULES.maxMemories);
          break;
        }
        default: fail('INVALID_COMMAND', '未知游戏操作。');
      }
      state.revision += 1;
      state.updatedAt = at;
      validate(state);
      // Detect writes observed during command preparation. This cannot provide a
      // fully atomic cross-tab transaction; cloud saves will need server CAS.
      if (readRaw() !== raw) fail('REVISION_CONFLICT', '存档已更新，请重新读取后操作。');
      try { storage.setItem(key, JSON.stringify(state)); }
      catch (cause) { throw new SaveStoreError('STORAGE_WRITE', '保存失败，请检查设备存储空间。操作尚未保存。', cause); }
      return copy(state);
    }
  });
}
