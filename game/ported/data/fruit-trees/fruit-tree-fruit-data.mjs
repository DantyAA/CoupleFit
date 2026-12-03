/** User-supplied FruitTreeFruitData.cs data semantics, not an upstream license.
 * Generic spawn inheritance is shared with WildTrees, including quantities,
 * quality modifiers, mod data, conditions and computed entry-ID handling. */
import {normalizeGenericSpawnItemDataWithCondition} from '../wild-trees/generic-spawn-item-data.mjs';
import {sourceFloat,reject} from '../wild-trees/schema-utils.mjs';
import {seasonName} from '../../farming/season.mjs';
export const FRUIT_TREE_FRUIT_DEFAULTS=Object.freeze({Season:null,Chance:1});
export function normalizeFruitTreeFruitData(input={},options={}){
 const d=normalizeGenericSpawnItemDataWithCondition({...FRUIT_TREE_FRUIT_DEFAULTS,...input},{...options,extraFields:[...(options.extraFields??[]),'Season','Chance']});
 if(d.Season!==null)d.Season=seasonName(d.Season);
 sourceFloat(d.Chance,'Chance');if(d.Chance<0||d.Chance>1)reject('Chance');return d;
}
