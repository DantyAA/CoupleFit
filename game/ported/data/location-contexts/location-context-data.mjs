import {shape} from '../machines/schema-helpers.mjs';
import {nullableList,enumValue} from '../wild-trees/schema-utils.mjs';
import {normalizeLocationMusicData} from '../locations/location-music-data.mjs';
import {normalizeWeatherCondition} from './weather-condition.mjs';
import {normalizeReviveLocation} from './revive-location.mjs';
import {normalizePassOutMailData} from './pass-out-mail-data.mjs';
import {Season as LocationContextSeason} from '../../farming/season.mjs';
export {LocationContextSeason};
export const LOCATION_CONTEXT_DEFAULTS=Object.freeze({SeasonOverride:null,DefaultMusic:null,DefaultMusicCondition:null,DefaultMusicDelayOneScreen:true,Music:[],DayAmbience:null,NightAmbience:null,PlayRandomAmbientSounds:true,AllowRainTotem:true,RainTotemAffectsContext:null,WeatherConditions:[],CopyWeatherFromLocation:null,ReviveLocations:null,MaxPassOutCost:-1,PassOutMail:null,PassOutLocations:null,CustomFields:null});
export function normalizeLocationContextData(input={}){const d=shape(input,LOCATION_CONTEXT_DEFAULTS,{DefaultMusic:'string',DefaultMusicCondition:'string',DefaultMusicDelayOneScreen:'bool',DayAmbience:'string',NightAmbience:'string',PlayRandomAmbientSounds:'bool',AllowRainTotem:'bool',RainTotemAffectsContext:'string',CopyWeatherFromLocation:'string',MaxPassOutCost:'int',CustomFields:'map'});if(d.SeasonOverride!==null)d.SeasonOverride=enumValue(d.SeasonOverride,LocationContextSeason,'SeasonOverride');for(const[key,fn]of Object.entries({Music:normalizeLocationMusicData,WeatherConditions:normalizeWeatherCondition,ReviveLocations:normalizeReviveLocation,PassOutMail:normalizePassOutMailData,PassOutLocations:normalizeReviveLocation}))d[key]=nullableList(d[key],fn,key);return d;}
