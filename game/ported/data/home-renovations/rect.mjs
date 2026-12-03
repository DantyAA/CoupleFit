import {shape} from '../machines/schema-helpers.mjs';
export function normalizeRenovationRect(input={}){return shape(input,{X:0,Y:0,Width:0,Height:0},{X:'int',Y:'int',Width:'int',Height:'int'});}
