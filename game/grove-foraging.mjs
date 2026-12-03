import {EXPLORATION_ITEMS, EXPLORATION_NODES, validateExploration} from './exploration-rules.mjs';

/**
 * Candidate interaction positions in the woodland preview, in scene pixels.
 * These are not map decorations or evidence that a resource is visible.
 * Keep the node IDs stable: cooldowns live in the existing exploration save.
 */
export const GROVE_FORAGE_SPOTS = Object.freeze({
  grove_wood: Object.freeze({x: 490, y: 870}),
  grove_fiber: Object.freeze({x: 1110, y: 865}),
  grove_mushroom: Object.freeze({x: 480, y: 585}),
  grove_pinecone: Object.freeze({x: 1100, y: 585})
});

/**
 * Adapter for an eventual physical grove scene. It never mutates or persists
 * state. The host must provide a fresh farm save snapshot, current scene and
 * position, and an atomic farm-store commit callback. `commit` receives the
 * existing explorationGather command plus an expected revision and proximity
 * guard; the guard must be called immediately before persistence (including
 * after any asynchronous wait). It must not replace the farm store's area,
 * inventory, cooldown or revision checks. This does not authorize multiplayer.
 *
 * Previewing the grove without first completing an authorized travel command
 * keeps save.exploration.state.area at meadow, so gathering is unavailable.
 */
export function createGroveForaging({getSave, getScene, getPosition, commit, radius = 105}) {
  if ([getSave, getScene, getPosition, commit].some(fn => typeof fn !== 'function'))
    throw new TypeError('林间采集需要场景、位置、存档和提交回调。');
  if (!Number.isFinite(radius) || radius <= 0) throw new RangeError('采集距离无效。');
  let busy = false;
  const fail = (code, message) => { const error = new Error(message); error.code = code; throw error; };
  function snapshot() {
    const save = getSave();
    if (!save || !Number.isSafeInteger(save.revision) || save.revision < 0 || !save.exploration)
      fail('SAVE_UNAVAILABLE', '农场存档暂不可用。');
    validateExploration(save.exploration.state);
    return save;
  }
  function guard(id) {
    const point = GROVE_FORAGE_SPOTS[id];
    if (!point || EXPLORATION_NODES[id]?.area !== 'grove') fail('INVALID_NODE', '采集地点无效。');
    if (getScene() !== 'grove') fail('WRONG_SCENE', '请先进入林间小径。');
    const save = snapshot();
    if (save.exploration.state.area !== 'grove') fail('WRONG_AREA', '这片林地尚未正式开放。');
    const position = getPosition();
    if (!position || !Number.isFinite(position.x) || !Number.isFinite(position.y) || Math.hypot(position.x-point.x, position.y-point.y)>radius)
      fail('TOO_FAR', '请先走近采集地点。');
    const state = save.exploration.state;
    if (state.day < (state.readyDays[id] ?? 0)) fail('NOT_READY', '这里的资源还在恢复。');
    return save;
  }
  return Object.freeze({
    /** Return labels/status only; rendering and movement belong to the scene. */
    describe() {
      const save = snapshot(), state = save.exploration.state;
      return Object.entries(GROVE_FORAGE_SPOTS).map(([id, point]) => {
        const node = EXPLORATION_NODES[id];
        return {id, ...point, name: EXPLORATION_ITEMS[node.item].name, quantity: node.quantity,
          remainingDays: Math.max(0, (state.readyDays[id] ?? 0)-state.day),
          available: getScene() === 'grove' && state.area === 'grove'};
      });
    },
    async gather(id) {
      if (busy) fail('BUSY', '正在保存上一次采集。');
      const save = guard(id);
      busy = true;
      try {
        return await commit({type:'explorationGather', node:id}, {
          expectedRevision:save.revision,
          guard:() => { const current=guard(id); if (current.revision!==save.revision) fail('STALE_SAVE', '存档已变化，请重试。'); }
        });
      } finally { busy = false; }
    }
  });
}
