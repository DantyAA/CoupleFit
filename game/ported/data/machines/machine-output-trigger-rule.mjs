import {shape} from './schema-helpers.mjs';
import {normalizeMachineOutputTrigger,machineOutputTriggerName} from './machine-output-trigger.mjs';
export function normalizeMachineOutputTriggerRule(v={}){const d=shape(v,{Id:null,Trigger:1,RequiredItemId:null,RequiredTags:null,RequiredCount:1,Condition:null},{Id:'string',RequiredItemId:'string',RequiredTags:'strings',RequiredCount:'int',Condition:'string'});d.Trigger=normalizeMachineOutputTrigger(d.Trigger);return d;}
export const machineOutputTriggerRuleId=d=>d.Id??machineOutputTriggerName(d.Trigger);
