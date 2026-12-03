import {shape} from '../machines/schema-helpers.mjs';
import {nullableList} from '../wild-trees/schema-utils.mjs';
import {normalizeRenovationRect} from './rect.mjs';
export function normalizeRenovationRectGroup(input={}){const d=shape(input,{Rects:null});d.Rects=nullableList(d.Rects,normalizeRenovationRect,'Rects');return d;}
