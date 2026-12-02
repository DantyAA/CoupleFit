import {SEASONS,DAYS_PER_SEASON} from './calendar.mjs';
/** Deterministic game weather. No real-world weather or health data. */
export function weatherForDay(calendar){
 if(!calendar||!Number.isSafeInteger(calendar.year)||calendar.year<1||!SEASONS.includes(calendar.season)||!Number.isSafeInteger(calendar.day)||calendar.day<1||calendar.day>DAYS_PER_SEASON)throw new TypeError('Invalid game calendar');
 return calendar.season!=='winter'&&calendar.day%7===6?'rain':'clear';
}

/** Preview only; returns null at the calendar's maximum date. */
export function nextWeather(calendar){
 weatherForDay(calendar);
 let {year,season,day}=calendar;
 if(day<DAYS_PER_SEASON)day++;
 else {const index=SEASONS.indexOf(season);if(index===SEASONS.length-1&&year===Number.MAX_SAFE_INTEGER)return null;day=1;season=SEASONS[(index+1)%SEASONS.length];if(index===SEASONS.length-1)year++}
 const tomorrow={year,season,day};return {...tomorrow,weather:weatherForDay(tomorrow)};
}
