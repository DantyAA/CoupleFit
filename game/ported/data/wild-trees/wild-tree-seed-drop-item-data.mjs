import {normalizeWildTreeItemData} from './wild-tree-item-data.mjs';
import {sourceBoolean} from './schema-utils.mjs';
export function normalizeWildTreeSeedDropItemData(input={}){const d=normalizeWildTreeItemData({ContinueOnDrop:false,...input},{extraFields:['ContinueOnDrop']});sourceBoolean(d.ContinueOnDrop,'ContinueOnDrop');return d;}
