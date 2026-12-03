import {shape,list,normalizeTemporaryAnimatedSpriteDefinition} from './schema-helpers.mjs';
import {normalizeMachineSoundData} from './machine-sound-data.mjs';
export function normalizeMachineEffects(v={}){const d=shape(v,{Id:null,Condition:null,Sounds:null,Interval:100,Frames:null,ShakeDuration:-1,TemporarySprites:null},{Id:'string',Condition:'string',Interval:'int',Frames:'ints',ShakeDuration:'int'});d.Sounds=list(d.Sounds,normalizeMachineSoundData,'Sounds');d.TemporarySprites=list(d.TemporarySprites,normalizeTemporaryAnimatedSpriteDefinition,'TemporarySprites');return d;}
