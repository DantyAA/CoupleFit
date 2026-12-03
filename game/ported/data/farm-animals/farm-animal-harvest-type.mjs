import {enumeration} from './schema-utils.mjs';
export const FarmAnimalHarvestType=Object.freeze({DropOvernight:0,HarvestWithTool:1,DigUp:2});
export const normalizeFarmAnimalHarvestType=x=>enumeration(x,FarmAnimalHarvestType,'HarvestType');
