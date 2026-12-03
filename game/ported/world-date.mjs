/** WorldDate.cs calendar arithmetic adapted to CoupleFit's existing date triples.
 * Spring 1, year 1 has ordinal 0 (the source implementation, not its comment).
 * No NetFields, engine singleton, real clock, storage, or health-data dependency.
 */
import {SEASON_NAMES} from './farming/season.mjs';
export const DAYS_PER_MONTH=28;
export const MONTHS_PER_YEAR=4;
export const DAYS_PER_YEAR=112;
const MAX_YEAR=BigInt(Number.MAX_SAFE_INTEGER);
const WEEKDAYS=Object.freeze(['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday']);
export function validateGameDate(date){
 if(!date||!Number.isSafeInteger(date.year)||date.year<1||!SEASON_NAMES.includes(date.season)||!Number.isSafeInteger(date.day)||date.day<1||date.day>DAYS_PER_MONTH)throw new TypeError('Invalid game calendar');
 return date;
}
export function totalDaysBigInt(date){
 validateGameDate(date);
 return (BigInt(date.year)-1n)*112n+BigInt(SEASON_NAMES.indexOf(date.season))*28n+BigInt(date.day-1);
}
export function totalDays(date){
 const days=totalDaysBigInt(date);
 if(days>BigInt(Number.MAX_SAFE_INTEGER))throw new RangeError('Game day exceeds safe integer range');
 return Number(days);
}
export function dateFromTotalDays(days){
 if(typeof days==='number'){
  if(!Number.isSafeInteger(days))throw new TypeError('Invalid total game days');
  days=BigInt(days);
 }
 if(typeof days!=='bigint')throw new TypeError('Invalid total game days');
 if(days<0n||days/112n+1n>MAX_YEAR)throw new RangeError('Game date exceeds supported years');
 return {year:Number(days/112n+1n),season:SEASON_NAMES[Number(days/28n%4n)],day:Number(days%28n+1n)};
}
export function advanceGameDate(date,days=1){
 if(!Number.isSafeInteger(days))throw new TypeError('Invalid day increment');
 return dateFromTotalDays(totalDaysBigInt(date)+BigInt(days));
}
export function compareGameDates(a,b){
 const left=totalDaysBigInt(a),right=totalDaysBigInt(b);
 return left===right?0:left<right?-1:1;
}
export function gameWeekday(date){validateGameDate(date);return date.day%7;}
export function gameWeeks(date){const days=totalDaysBigInt(date);return {weeks:days/7n,sundayWeeks:(days+1n)/7n};}
export function parseGameWeekday(value){
 if(typeof value!=='string')return null;
 const numeric=value.trim();
 if(/^[+-]?\d+$/.test(numeric)){
  const number=BigInt(numeric);
  if(number>=-2147483648n&&number<=2147483647n)return Number(number%7n);
 }
 const normalized=value.toLowerCase();
 const index=WEEKDAYS.findIndex(name=>name.toLowerCase()===normalized||name.slice(0,3).toLowerCase()===normalized);
 return index<0?null:index;
}
