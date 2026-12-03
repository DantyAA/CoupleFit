/** User-supplied Season.cs enum mapped to existing saved season names.
 * Fall is deliberately serialized as autumn for CoupleFit save compatibility. */
export const Season=Object.freeze({Spring:0,Summer:1,Fall:2,Winter:3});
export const SEASON_NAMES=Object.freeze(['spring','summer','autumn','winter']);
export function seasonName(value){
 if(Number.isInteger(value)&&value>=0&&value<SEASON_NAMES.length)return SEASON_NAMES[value];
 if(SEASON_NAMES.includes(value))return value;
 if(typeof value==='string'&&Object.hasOwn(Season,value))return SEASON_NAMES[Season[value]];
 throw new TypeError('Unknown season');
}
