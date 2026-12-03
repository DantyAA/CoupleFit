import {enumValue} from '../wild-trees/schema-utils.mjs';
export const LimitedStockMode=Object.freeze({Global:0,Player:1,None:2});
export const normalizeLimitedStockMode=value=>enumValue(value,LimitedStockMode,'LimitedStockMode');
