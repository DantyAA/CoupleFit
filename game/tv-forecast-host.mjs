/** TV forecast flow consumed by the existing farm calendar; no TV furniture or
 * source programme text/catalog claimed. Current game weather is authoritative. */
import {nextWeather,weatherForDay} from './weather.mjs';
import {tvTomorrowForecast} from './ported/objects/tv.mjs';
const messages=Object.freeze({'13182':'晴朗，作物需要自行浇水','13183':'晴朗，作物需要自行浇水','13184':'小雨，未成熟作物会自动浇水'});
export function farmBroadcastForecast(calendar){const tomorrow=nextWeather(calendar);if(tomorrow===null)return null;const text=tvTomorrowForecast({date:calendar,isMasterGame:true,weatherForTomorrow:tomorrow.weather==='rain'?'Rain':'Sun',getWeatherModificationsForDate:date=>weatherForDay(date)==='rain'?'Rain':'Sun',randomInt:(min,max)=>min,loadString:key=>{const message=messages[key.split('.').at(-1)];if(message===undefined)throw Error('PROJECT_WEATHER_TEXT_UNAVAILABLE');return message;}});return{...tomorrow,text};}
