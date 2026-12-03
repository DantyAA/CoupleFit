import {shape} from '../machines/schema-helpers.mjs';
export function normalizePassOutMailData(input={}){return shape(input,{Id:null,Condition:null,Mail:null,MaxPassOutCost:-1,SkipRandomSelection:false},{Id:'string',Condition:'string',Mail:'string',MaxPassOutCost:'int',SkipRandomSelection:'bool'});}
