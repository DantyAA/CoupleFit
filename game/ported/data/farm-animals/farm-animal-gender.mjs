import {enumeration} from './schema-utils.mjs';
export const FarmAnimalGender=Object.freeze({Female:0,Male:1,MaleOrFemale:2});
export const normalizeFarmAnimalGender=x=>enumeration(x,FarmAnimalGender,'Gender');
