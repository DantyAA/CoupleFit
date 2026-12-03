import {FARM_CALENDAR_SAVE_KEY,LEGACY_FARM_CALENDAR_SAVE_KEY} from './farm-calendar-store.mjs';
import {FARM_TERRAIN_SAVE_KEY} from './farm-terrain.mjs';
import {LEGACY_SOIL_SAVE_KEY} from './legacy-soil.mjs';
import {BUILDING_SAVE_KEY} from './building-store.mjs';
import {FISHING_SAVE_KEY,FISHING_SAVE_V2_KEY} from './fishing-store.mjs';
import {OVERWORLD_SAVE_KEY} from './overworld-systems.mjs';
import {CALENDAR_SAVE_KEY} from './calendar.mjs';
import {ISLAND_MEMORIES_KEY,ISLAND_MEMORY_EVENTS_KEY} from './island-memories.mjs';
import {WORLD_SAVE_KEY} from './save-store.mjs';
import {DAY_CLOCK_KEY} from './day-clock.mjs';
import {PLAYER_PATHS_SAVE_KEY} from './player-paths.mjs';

// Keep raw strings, including older versions and damaged content, for later
// inspection. Health records, body profiles and credentials are deliberately
// outside this list. This is an export, not a transactional snapshot or importer.
export const FARM_EXPORT_KEYS=Object.freeze([FARM_CALENDAR_SAVE_KEY,LEGACY_FARM_CALENDAR_SAVE_KEY,FARM_TERRAIN_SAVE_KEY,LEGACY_SOIL_SAVE_KEY,BUILDING_SAVE_KEY,PLAYER_PATHS_SAVE_KEY,FISHING_SAVE_KEY,FISHING_SAVE_V2_KEY,OVERWORLD_SAVE_KEY,CALENDAR_SAVE_KEY,DAY_CLOCK_KEY,ISLAND_MEMORIES_KEY,ISLAND_MEMORY_EVENTS_KEY,WORLD_SAVE_KEY]);
export function exportLocalFarm({storage=globalThis.localStorage,now=()=>new Date()}={}){
 if(!storage||typeof storage.getItem!=='function')throw Error('无法读取本机存档。');
 const read=()=>Object.fromEntries(FARM_EXPORT_KEYS.map(key=>[key,storage.getItem(key)]));
 let first,second;try{first=read();second=read()}catch{throw Error('读取本机存档失败，未生成文件。')}
 if(FARM_EXPORT_KEYS.some(key=>first[key]!==second[key]))throw Error('农场正在变化，请稍后重试导出。');
 if(Object.values(first).every(value=>value===null))throw Error('本机还没有可导出的农场存档。');
 const date=now();if(!(date instanceof Date)||!Number.isFinite(date.getTime()))throw Error('导出时间无效。');
 return {format:'couplefit-local-farm-export',schemaVersion:1,exportedAt:date.toISOString(),records:first};
}
