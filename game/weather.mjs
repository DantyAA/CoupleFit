import {existingFarmWeather} from './location-context-data-host.mjs';
import {advanceGameDate} from './ported/world-date.mjs';
import {SEASONS,DAYS_PER_SEASON} from './calendar.mjs';
/** Deterministic game weather. No real-world weather or health data. */
export function weatherForDay(calendar){
 if(!calendar||!Number.isSafeInteger(calendar.year)||calendar.year<1||!SEASONS.includes(calendar.season)||!Number.isSafeInteger(calendar.day)||calendar.day<1||calendar.day>DAYS_PER_SEASON)throw new TypeError('Invalid game calendar');
 return existingFarmWeather(calendar);
}

/** Preview only; returns null at the calendar's maximum date. */
export function nextWeather(calendar){
 weatherForDay(calendar);
 let tomorrow;
 try {tomorrow=advanceGameDate(calendar);}catch(error){if(error instanceof RangeError)return null;throw error;}
 return {...tomorrow,weather:weatherForDay(tomorrow)};
}
