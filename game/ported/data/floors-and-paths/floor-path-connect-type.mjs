import {enumValue} from '../wild-trees/schema-utils.mjs';
export const FloorPathConnectType=Object.freeze({Default:0,Path:1,CornerDecorated:2,Random:3});
export const normalizeFloorPathConnectType=value=>enumValue(value,FloorPathConnectType,'ConnectType');
