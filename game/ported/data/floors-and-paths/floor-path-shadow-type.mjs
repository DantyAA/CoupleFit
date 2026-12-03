import {enumValue} from '../wild-trees/schema-utils.mjs';
export const FloorPathShadowType=Object.freeze({None:0,Square:1,Contoured:2});
export const normalizeFloorPathShadowType=value=>enumValue(value,FloorPathShadowType,'ShadowType');
