import {KITCHEN_STATIONS} from './interior-kitchen-stations.mjs';
/** Names for the existing room kinds, shared by registry and editor. */
export const INTERIOR_ITEM_NAMES=Object.freeze({fish_tank:'家庭展示缸',bench:'木长椅',chair:'木椅',table:'餐桌',bed:'双人床',planter:'花箱',lantern:'小台灯',rug:'编织地毯',...Object.fromEntries(Object.entries(KITCHEN_STATIONS).map(([kind,spec])=>[kind,spec.name]))});
