/** Local, explicitly advanced game calendar. It does not track real time or affect crops.
 * localStorage cannot provide atomic cross-tab compare-and-swap; revision checks are
 * optimistic only. A shared authoritative calendar will need a server transaction.
 */
export const CALENDAR_SAVE_KEY = 'couplefit-game-calendar-v1';
import {SEASON_NAMES} from './ported/farming/season.mjs';
export const SEASONS = SEASON_NAMES;
export const DAYS_PER_SEASON = 28;

export class CalendarError extends Error {
  constructor(code, message, cause) {
    super(message, {cause});
    this.name = 'CalendarError';
    this.code = code;
  }
}
const fail = (code, message) => { throw new CalendarError(code, message); };
const isInteger = value => Number.isSafeInteger(value) && value >= 0;
const initial = () => ({schemaVersion: 1, revision: 0, year: 1, season: 'spring', day: 1});
const copy = state => ({...state});
function validate(state) {
  if (state && typeof state === 'object' && !Array.isArray(state)
      && Number.isSafeInteger(state.schemaVersion) && state.schemaVersion !== 1) {
    fail('UNSUPPORTED_SCHEMA', '游戏日历版本不支持，原存档已保留。');
  }
  if (!state || typeof state !== 'object' || Array.isArray(state)
      || Object.keys(state).sort().join(',') !== 'day,revision,schemaVersion,season,year'
      || state.schemaVersion !== 1 || !isInteger(state.revision)
      || !Number.isSafeInteger(state.year) || state.year < 1
      || !SEASONS.includes(state.season)
      || !Number.isSafeInteger(state.day) || state.day < 1 || state.day > DAYS_PER_SEASON) {
    fail('CORRUPT_SAVE', '游戏日历存档格式异常，原内容已保留。');
  }
  return state;
}

export function createCalendarStore({storage} = {}) {
  if (storage === undefined) {
    try { storage = globalThis.localStorage; }
    catch (cause) { throw new CalendarError('STORAGE_UNAVAILABLE', '本机游戏日历存档不可用。', cause); }
  }
  if (!storage || typeof storage.getItem !== 'function' || typeof storage.setItem !== 'function') {
    fail('STORAGE_UNAVAILABLE', '本机游戏日历存档不可用。');
  }
  const read = () => {
    try { return storage.getItem(CALENDAR_SAVE_KEY); }
    catch (cause) { throw new CalendarError('STORAGE_READ', '读取游戏日历失败。', cause); }
  };
  const decode = raw => {
    if (raw === null) return initial();
    let state;
    try { state = JSON.parse(raw); }
    catch (cause) { throw new CalendarError('CORRUPT_SAVE', '游戏日历无法解析，原内容已保留。', cause); }
    return validate(state);
  };
  return Object.freeze({
    load() { return copy(decode(read())); },
    advanceDay({expectedRevision} = {}) {
      const raw = read(), state = decode(raw);
      if (expectedRevision !== undefined && (!isInteger(expectedRevision) || expectedRevision !== state.revision)) {
        fail('REVISION_CONFLICT', '游戏日历已更新，请重新读取。');
      }
      if (state.revision === Number.MAX_SAFE_INTEGER) fail('CALENDAR_LIMIT', '游戏日历已达到存档上限。');
      if (state.day < DAYS_PER_SEASON) state.day++;
      else {
        const seasonIndex = SEASONS.indexOf(state.season);
        if (seasonIndex === SEASONS.length - 1 && state.year === Number.MAX_SAFE_INTEGER) {
          fail('CALENDAR_LIMIT', '游戏日历已达到年份上限。');
        }
        state.day = 1;
        state.season = SEASONS[(seasonIndex + 1) % SEASONS.length];
        if (seasonIndex === SEASONS.length - 1) state.year++;
      }
      state.revision++;
      validate(state);
      if (read() !== raw) fail('REVISION_CONFLICT', '游戏日历已更新，请重新读取。');
      try { storage.setItem(CALENDAR_SAVE_KEY, JSON.stringify(state)); }
      catch (cause) { throw new CalendarError('STORAGE_WRITE', '保存游戏日历失败，操作未保存。', cause); }
      return copy(state);
    }
  });
}
