import {SEASONS,DAYS_PER_SEASON} from './calendar.mjs';
/** Deterministic game weather. No real-world weather or health data. */
export function weatherForDay(calendar){
 if(!calendar||!Number.isSafeInteger(calendar.year)||calendar.year<1||!SEASONS.includes(calendar.season)||!Number.isSafeInteger(calendar.day)||calendar.day<1||calendar.day>DAYS_PER_SEASON)throw new TypeError('Invalid game calendar');
 return calendar.season!=='winter'&&calendar.day%7===6?'rain':'clear';
}
