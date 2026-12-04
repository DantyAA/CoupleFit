/** Consume source clock projection with the actual game's existing clock.
 * This view cannot advance time, award money or write a save. */
import {projectDayTimeClock} from './ported/menus/day-time-money-box.mjs';
import {gameWeekday} from './ported/world-date.mjs';
import {formatDayClock} from './day-clock.mjs';
const weekdays=Object.freeze(['周日','周一','周二','周三','周四','周五','周六']);
export function farmClockProjection(calendar,clock){
 formatDayClock(clock); // Existing authority validates range/ended consistency.
 const minutes=Math.floor(clock.minute),timeOfDay=Math.floor(minutes/60)*100+minutes%60;
 const projection=projectDayTimeClock({calendar,timeOfDay,language:'zh',weatherIcon:null,shortDayName:weekdays[gameWeekday(calendar)]});
 // Keep this game's individual-minute precision and two-digit minutes. Source
 // uses ten-minute ticks and only explicitly pads exact hours.
 return{...projection,timeText:projection.hours+':'+String(minutes%60).padStart(2,'0')};
}
