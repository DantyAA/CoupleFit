import {enumValue} from '../wild-trees/schema-utils.mjs';
export const StackSizeVisibility=Object.freeze({Hide:0,Show:1,ShowIfMultiple:2});
export const normalizeStackSizeVisibility=value=>enumValue(value,StackSizeVisibility,'StackSizeVisibility');
