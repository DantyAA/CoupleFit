import {shape,list} from './schema-helpers.mjs';
import {normalizeMachineOutputTriggerRule} from './machine-output-trigger-rule.mjs';
import {normalizeMachineItemOutput} from './machine-item-output.mjs';
export function normalizeMachineOutputRule(v={}){const d=shape(v,{Id:null,Triggers:null,UseFirstValidOutput:false,OutputItem:null,MinutesUntilReady:-1,DaysUntilReady:-1,InvalidCountMessage:null,RecalculateOnCollect:false},{Id:'string',UseFirstValidOutput:'bool',MinutesUntilReady:'int',DaysUntilReady:'int',InvalidCountMessage:'string',RecalculateOnCollect:'bool'});d.Triggers=list(d.Triggers,normalizeMachineOutputTriggerRule,'Triggers');d.OutputItem=list(d.OutputItem,normalizeMachineItemOutput,'OutputItem');return d;}
