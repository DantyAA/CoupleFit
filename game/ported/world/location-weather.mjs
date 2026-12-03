import {advanceGameDate} from '../world-date.mjs';
import {normalizeWeatherCondition} from '../data/location-contexts/weather-condition.mjs';
const copy=v=>structuredClone(v),fail=code=>{const e=new Error(code);e.code=code;throw e;};
export const LOCATION_WEATHER_NET_FIELDS=Object.freeze(['weatherForTomorrow','weather','isRaining','isSnowing','isLightning','isDebrisWeather','isGreenRain','monthlyNonRainyDayCount']);
const properties=Object.freeze({WeatherForTomorrow:'weatherForTomorrow',Weather:'weather',IsRaining:'isRaining',IsSnowing:'isSnowing',IsLightning:'isLightning',IsDebrisWeather:'isDebrisWeather',IsGreenRain:'isGreenRain'});
const bools=['isRaining','isSnowing','isLightning','isDebrisWeather','isGreenRain'];
function validate(state){for(const key of ['weather','weatherForTomorrow'])if(state[key]!==null&&typeof state[key]!=='string')fail('LOCATION_WEATHER_STRING_REQUIRED');for(const key of bools)if(typeof state[key]!=='boolean')fail('LOCATION_WEATHER_BOOLEAN_REQUIRED');if(!Number.isInteger(state.monthlyNonRainyDayCount)||state.monthlyNonRainyDayCount<-2147483648||state.monthlyNonRainyDayCount>2147483647)fail('LOCATION_WEATHER_COUNT_REQUIRED');return state;}
export function createLocationWeather(fields={}){if(!fields||typeof fields!=='object'||Array.isArray(fields)||Object.keys(fields).some(k=>!LOCATION_WEATHER_NET_FIELDS.includes(k)))fail('LOCATION_WEATHER_FIELDS_INVALID');return validate({weatherForTomorrow:null,weather:null,isRaining:false,isSnowing:false,isLightning:false,isDebrisWeather:false,isGreenRain:false,monthlyNonRainyDayCount:0,...copy(fields)});}
function property(name){const field=properties[name]??name;if(!Object.values(properties).includes(field))fail('LOCATION_WEATHER_PROPERTY_REQUIRED');return field;}
export const getLocationWeatherProperty=(state,name)=>validate(state)[property(name)];
/** Setting GreenRain true also sets Rain; setting false does NOT clear Rain. */
export function setLocationWeatherProperty(state,name,value){const s=copy(validate(state)),field=property(name);s[field]=value;if(field==='isGreenRain'&&value===true)s.isRaining=true;return validate(s);}
export function initializeDayWeather(state){const s=copy(validate(state));s.weather=s.weatherForTomorrow;for(const key of bools)s[key]=false;return s;}
const fn=(p,key)=>typeof p[key]==='function'?p[key]:(()=>fail('LOCATION_WEATHER_PROVIDER_REQUIRED:'+key));
const checkedBool=(value,key)=>{if(typeof value!=='boolean')fail('LOCATION_WEATHER_PROVIDER_BOOLEAN_REQUIRED:'+key);return value;};
/** checkConditions receives the actual injected Random plus the four source null context arguments. */
export function updateDailyLocationWeather(state,locationContextId,data,p={}){
 let s=initializeDayWeather(state);switch(s.weatherForTomorrow){case'Rain':s.isRaining=true;break;case'GreenRain':s=setLocationWeatherProperty(s,'IsGreenRain',true);break;case'Storm':s.isRaining=true;s.isLightning=true;break;case'Wind':s.isDebrisWeather=true;break;case'Snow':s.isSnowing=true;break;}
 s.weatherForTomorrow='Sun';const tomorrow=advanceGameDate(p.date);
 if(checkedBool(fn(p,'isFestivalDay')(tomorrow.day,tomorrow.season,locationContextId),'isFestivalDay')){s.weatherForTomorrow='Festival';return{state:s,intents:[]};}
 if(checkedBool(fn(p,'isPassiveFestivalDay')(tomorrow.day,tomorrow.season,locationContextId),'isPassiveFestivalDay'))return{state:s,intents:[]};
 if(!Array.isArray(data?.WeatherConditions))fail('LOCATION_WEATHER_CONDITIONS_REQUIRED');
 for(const raw of data.WeatherConditions){const condition=normalizeWeatherCondition(raw);if(checkedBool(fn(p,'checkConditions')(condition.Condition,{location:null,player:null,targetItem:null,inputItem:null,random:p.random}),'checkConditions')){s.weatherForTomorrow=condition.Weather;break;}}
 return{state:validate(s),intents:[]};
}
/** CopyFrom's field/setter order matters for an inconsistent legacy GreenRain flag. */
export function copyLocationWeather(other){validate(other);let s=createLocationWeather();s.weather=other.weather;s.isRaining=other.isRaining;s.isSnowing=other.isSnowing;s.isLightning=other.isLightning;s.isDebrisWeather=other.isDebrisWeather;s=setLocationWeatherProperty(s,'IsGreenRain',other.isGreenRain);s.weatherForTomorrow=other.weatherForTomorrow;s.monthlyNonRainyDayCount=other.monthlyNonRainyDayCount;if(s.weather===null)s.weather=s.isLightning?'Storm':s.isRaining?'Rain':s.isSnowing?'Snow':s.isDebrisWeather?'Wind':'Sun';return s;}
export function getLocationWeatherNetFields(){return{owner:'LocationWeather',fields:[...LOCATION_WEATHER_NET_FIELDS],isNetworked:false};}
