import {shape} from '../machines/schema-helpers.mjs';
export function normalizeShopDialogueData(input={}){return shape(input,{Id:null,Condition:null,Dialogue:null,RandomDialogue:null},{Id:'string',Condition:'string',Dialogue:'string',RandomDialogue:'strings'});}
