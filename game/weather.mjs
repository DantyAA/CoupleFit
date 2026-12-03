import {existingFarmWeather} from './location-context-data-host.mjs';
import {advanceGameDate} from './ported/world-date.mjs';
import {SEASONS,DAYS_PER_SEASON} from './calendar.mjs';
import {createLocationWeather,copyLocationWeather,updateDailyLocationWeather} from './ported/world/location-weather.mjs';
import {existingFarmLocationContext} from './location-context-data-host.mjs';
/** Deterministic game weather. No real-world weather or health data. */
export function weatherForDay(calendar){
 if(!calendar||!Number.isSafeInteger(calendar.year)||calendar.year<1||!SEASONS.includes(calendar.season)||!Number.isSafeInteger(calendar.day)||calendar.day<1||calendar.day>DAYS_PER_SEASON)throw new TypeError('Invalid game calendar');
 return farmLocationWeather(calendar).isRaining?'rain':'clear';
}

/** Preview only; returns null at the calendar's maximum date. */
export function nextWeather(calendar){
 weatherForDay(calendar);
 let tomorrow;
 try {tomorrow=advanceGameDate(calendar);}catch(error){if(error instanceof RangeError)return null;throw error;}
 return {...tomorrow,weather:weatherForDay(tomorrow)};
}

/** Read-only source weather projection. The existing farm rule is the authority;
 * no random new weather, festival, network ownership or save field is invented. */
export function farmLocationWeather(calendar){
 const raining=existingFarmWeather(calendar)==='rain';
 let tomorrow;try{tomorrow=advanceGameDate(calendar);}catch(error){if(!(error instanceof RangeError))throw error;return copyLocationWeather(createLocationWeather({weather:raining?'Rain':'Sun',isRaining:raining}));}
 const data=existingFarmLocationContext();
 const mapped={...data,WeatherConditions:data.WeatherConditions.map(rule=>({...rule,Weather:rule.Weather==='rain'?'Rain':'Sun'}))};
 return updateDailyLocationWeather(createLocationWeather({weatherForTomorrow:raining?'Rain':'Sun'}),'couplefit.farm',mapped,{date:calendar,random:null,isFestivalDay:()=>false,isPassiveFestivalDay:()=>false,checkConditions:query=>{if(query===null)return true;if(query!=='couplefit.calendar.rain')throw new TypeError('Unknown own farm weather condition');return existingFarmWeather(tomorrow)==='rain';}}).state;
}
