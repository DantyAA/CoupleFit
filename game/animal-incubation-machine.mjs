/** Thin actual-machine adapter for animal incubation. All minutes are supplied
 * by the explicit game-time host; there is no additional timer or inventory. */
import {normalizeMachineData} from './ported/data/machines/machine-data.mjs';
import {createMachineState,applyMachineCommand} from './machine-runtime.mjs';
import {outputIncubator} from './ported/animals/animal-breeding.mjs';
export {createMachineState as createAnimalIncubator};
export function animalIncubatorData(){return normalizeMachineData({IsIncubator:true,OutputRules:[{Id:'CoupleFit.IncubateEgg',UseFirstValidOutput:true,Triggers:[{RequiredItemId:'egg',RequiredCount:1}],OutputItem:[{OutputMethod:'CoupleFit.OutputIncubator'}],DaysUntilReady:-1,MinutesUntilReady:9000}]});}
export function applyAnimalIncubator(state,inventory,command,{catalog,homeType,eggQuality=0}={}){const data=animalIncubatorData();return applyMachineCommand(state,inventory,{},command,{data,createItem:id=>id==='egg'?{itemId:'egg',count:1,quality:eggQuality,objectType:true,typeIdentifier:'(O)',maxStack:999}:null,outputMethods:{'CoupleFit.OutputIncubator':({inputItem})=>outputIncubator(inputItem,catalog,{buildingData:{ValidOccupantTypes:[homeType]}})}});}
