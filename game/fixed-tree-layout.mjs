/**
 * Draft representation for the farm's original decorative trees.
 * This module is not wired into the scene or storage. A future integration must
 * persist this snapshot atomically with the construction state and update all
 * tree consumers together; it must not award materials in a separate write.
 * Stable IDs are independent of array positions and of player-planted trees.
 */
const spec = [
  ['original-360-510',360,510,210,null], ['original-870-540',870,540,200,null],
  ['original-250-720',250,720,200,'tree-west'], ['original-920-750',920,750,190,'tree-east'],
  ['original-185-1010',185,1010,200,null], ['original-1000-1110',1000,1110,220,null],
  ['original-1810-570',1810,570,190,null], ['original-2000-1090',2000,1090,220,null],
  ['original-1700-1100',1700,1100,230,null], ['original-1350-1300',1350,1300,210,null],
  ['original-2200-1450',2200,1450,200,null], ['original-360-1450',360,1450,200,null]
];
export const ORIGINAL_FARM_TREES = Object.freeze(spec.map(([id,x,y,size,resourceNode]) =>
  Object.freeze({id,x,y,size,resourceNode})));
const ids = new Set(ORIGINAL_FARM_TREES.map(tree => tree.id));
const ownKeys = (value, keys) => value && typeof value === 'object' && !Array.isArray(value) &&
  Object.keys(value).sort().join(',') === [...keys].sort().join(',');

/** Missing field in an old valid construction save means every tree remains. */
export function readOriginalTreeState(value) {
  if (value === undefined) return {version:1, removed:[]};
  if (!ownKeys(value,['version','removed']) || value.version !== 1 || !Array.isArray(value.removed) ||
      value.removed.length > ids.size || value.removed.some(id => typeof id !== 'string' || !ids.has(id)) ||
      new Set(value.removed).size !== value.removed.length) {
    throw new TypeError('原有树木存档格式异常，原内容必须保留。');
  }
  return {version:1, removed:[...value.removed]};
}

export function visibleOriginalTrees(value) {
  const removed = new Set(readOriginalTreeState(value).removed);
  return ORIGINAL_FARM_TREES.filter(tree => !removed.has(tree.id));
}

/** Pure transition only; the caller must check proximity, actor state and
 * save revision and commit it with any material changes in one transaction. */
export function removeOriginalTree(value, id) {
  const current = readOriginalTreeState(value);
  if (typeof id !== 'string' || !ids.has(id)) throw new RangeError('未知树木。');
  if (current.removed.includes(id)) throw new RangeError('这棵树已经移除。');
  return {version:1, removed:[...current.removed,id]};
}

/** A tree's wood node must disappear with the tree, including touch targets. */
export function activeOriginalTreeResourceNodes(value) {
  return visibleOriginalTrees(value).map(tree => tree.resourceNode).filter(Boolean);
}
