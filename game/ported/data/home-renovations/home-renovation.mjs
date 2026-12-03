import {shape} from '../machines/schema-helpers.mjs';
import {nullableList} from '../wild-trees/schema-utils.mjs';
import {normalizeRenovationValue} from './renovation-value.mjs';
import {normalizeRenovationRectGroup} from './rect-group.mjs';
export const HOME_RENOVATION_DEFAULTS=Object.freeze({TextStrings:null,AnimationType:null,CheckForObstructions:false,Price:0,RoomId:null,Requirements:null,RenovateActions:null,RectGroups:null,SpecialRect:null,CustomFields:null});
export function normalizeHomeRenovation(input={}){const d=shape(input,HOME_RENOVATION_DEFAULTS,{TextStrings:'string',AnimationType:'string',CheckForObstructions:'bool',Price:'int',RoomId:'string',SpecialRect:'string',CustomFields:'map'});d.Requirements=nullableList(d.Requirements,normalizeRenovationValue,'Requirements');d.RenovateActions=nullableList(d.RenovateActions,normalizeRenovationValue,'RenovateActions');d.RectGroups=nullableList(d.RectGroups,normalizeRenovationRectGroup,'RectGroups');return d;}
