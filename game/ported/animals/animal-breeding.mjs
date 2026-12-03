/** Source egg matching, Object.OutputIncubator and QuestionEvent barnBirth.
 * No player pregnancy/child events, pet branch, persistence or wall clock. */
import {normalizeFarmAnimalData} from '../data/farm-animals/farm-animal-data.mjs';
import {farmAnimalIsAdult} from './farm-animal.mjs';
const fail=code=>{const e=new Error(code);e.code=code;throw e;};
function roll(rng){if(typeof rng!=='function')fail('ANIMAL_BIRTH_RANDOM_REQUIRED');const r=rng();if(!Number.isFinite(r)||r<0||r>=1)fail('INVALID_ANIMAL_BIRTH_RANDOM');return r;}
/** FarmAnimal.TryGetAnimalDataFromEgg: catalog order matters; null building
 * occupant types skips that filter, but never skips actual EggItemIds lookup. */
export function animalDataFromEgg(egg,catalog,{validOccupantTypes=null}={}){if(!egg||(egg.objectType!==true&&egg.typeIdentifier!=='(O)')||egg.typeIdentifier&&egg.typeIdentifier!=='(O)')return null;const id=egg.itemId?.replace(/^\(O\)/,'');for(const [species,raw]of Object.entries(catalog)){const data=normalizeFarmAnimalData(raw);if(data.EggItemIds?.length&&(validOccupantTypes===null||validOccupantTypes.includes(data.House))&&data.EggItemIds.includes(id))return{species,data};}return null;}
export const getFarmAnimalDataFromEgg=(egg,catalog,options)=>animalDataFromEgg(egg,catalog,options)?.data??null;
/** Object.OutputIncubator returns one actual input egg with authoritative time. */
export function outputIncubator(inputItem,catalog,{buildingData}={}){if(!buildingData)return{item:null,minutesUntilReady:null};const match=animalDataFromEgg(inputItem,catalog,{validOccupantTypes:buildingData.ValidOccupantTypes??null});if(!match||!buildingData.ValidOccupantTypes?.includes(match.data.House))return{item:null,minutesUntilReady:null};return{item:{...structuredClone(inputItem),count:1},minutesUntilReady:match.data.IncubationTime>0?match.data.IncubationTime:9000};}
/** AnimalHouse.resetSharedState/addNewHatchedAnimal: full homes leave the job
 * ready and untouched; unknown eggs never become fabricated White Chicken. */
export function readyAnimalHatch(machineState,machineData,catalog,{homeId,homeType,occupants,capacity}={}){if(!machineData.IsIncubator||!machineState.job?.ready)return null;if(occupants>=capacity)return{ready:true,blocked:'HOME_FULL',homeId};const match=animalDataFromEgg(machineState.job.item,catalog,{validOccupantTypes:[homeType]});if(!match)fail('ANIMAL_INCUBATOR_EGG_NOT_MATCHED');return{ready:true,blocked:null,homeId,species:match.species,birthText:match.data.BirthText};}
/** QuestionEvent(2). Stop at the first house whose chance matched, choose one
 * resident (not a prefiltered eligible list), then reject if it can't reproduce. */
export function selectFarmAnimalBirth(homes,animals,catalog,{rng,eventSelected,canUseHome,allowReproduction,dataForAnimal}={}){if(typeof eventSelected!=='boolean')fail('ANIMAL_BIRTH_EVENT_SELECTION_REQUIRED');if(!eventSelected)return null;for(const [homeId,home]of Object.entries(homes)){if(typeof canUseHome!=='function')fail('ANIMAL_BIRTH_HOME_POLICY_REQUIRED');if(!canUseHome(homeId,home))continue;const residents=Object.entries(animals).filter(([,a])=>a.homeId===homeId);if(residents.length>=home.capacity||roll(rng)>=residents.length*.0055)continue;const [id,animal]=residents[Math.floor(roll(rng)*residents.length)],data=normalizeFarmAnimalData(dataForAnimal?dataForAnimal(animal):catalog[animal.species]);if(farmAnimalIsAdult(animal.lifecycle,data)&&allowReproduction?.[id]===true&&data.CanGetPregnant)return{homeId,parentId:id,species:animal.species};return null;}return null;}
