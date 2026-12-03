import {normalizeWildTreeItemData} from './wild-tree-item-data.mjs';
import {normalizeWildTreeGrowthStage,isValidWildTreeChopStage} from './wild-tree-growth-stage.mjs';
import {sourceBoolean} from './schema-utils.mjs';
export function normalizeWildTreeChopItemData(input={}){const d=normalizeWildTreeItemData({MinSize:null,MaxSize:null,ForStump:false,...input},{extraFields:['MinSize','MaxSize','ForStump']});d.MinSize=normalizeWildTreeGrowthStage(d.MinSize);d.MaxSize=normalizeWildTreeGrowthStage(d.MaxSize);if(d.ForStump!==null)sourceBoolean(d.ForStump,'ForStump');return d;}
export const wildTreeChopIsValidForGrowthStage=(data,size,isStump)=>isValidWildTreeChopStage(normalizeWildTreeChopItemData(data),size,isStump);
