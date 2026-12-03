import {normalizeGenericSpawnItemDataWithCondition} from './generic-spawn-item-data.mjs';
import {seasonName} from '../../farming/season.mjs';
import {sourceFloat,reject} from './schema-utils.mjs';
export function normalizeWildTreeItemData(input={},options={}){const d=normalizeGenericSpawnItemDataWithCondition({Season:null,Chance:1,...input},{...options,extraFields:[...(options.extraFields??[]),'Season','Chance']});if(d.Season!==null)d.Season=seasonName(d.Season);sourceFloat(d.Chance,'Chance');if(d.Chance<0||d.Chance>1)reject('Chance');return d;}
