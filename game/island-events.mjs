/** Pure calendar rules for optional island gatherings. No wall clock, storage,
 * item grants, check-in streaks or missed-event penalties are involved.
 * Participation is optional and recorded independently for each island year.
 */
import {DAYS_PER_SEASON, SEASONS} from './calendar.mjs';

const definitions = [
  {id: 'spring-garden', season: 'spring', startDay: 10, endDay: 12,
    title: '花园分享日', description: '和伙伴一起欣赏花园，分享种植心得。', category: 'garden'},
  {id: 'spring-pet', season: 'spring', startDay: 23, endDay: 25,
    title: '毛球游园会', description: '邀请宠物到花园里散步和玩耍。', category: 'pet'},
  {id: 'summer-waterside', season: 'summer', startDay: 9, endDay: 11,
    title: '溪边悠游', description: '在水边放松、钓鱼，享受夏日时光。', category: 'fishing'},
  {id: 'summer-night', season: 'summer', startDay: 22, endDay: 24,
    title: '星光野餐', description: '准备一顿野餐，一起欣赏夜空。', category: 'couple'},
  {id: 'autumn-harvest', season: 'autumn', startDay: 10, endDay: 12,
    title: '丰收分享会', description: '带上喜欢的收获，和伙伴庆祝秋天。', category: 'harvest'},
  {id: 'autumn-walk', season: 'autumn', startDay: 23, endDay: 25,
    title: '落叶漫步', description: '和宠物一起探索秋日小径。', category: 'exploration'},
  {id: 'winter-workshop', season: 'winter', startDay: 9, endDay: 11,
    title: '冬日手作会', description: '一起做些温暖的小物件。', category: 'crafting'},
  {id: 'winter-lights', season: 'winter', startDay: 22, endDay: 24,
    title: '暖灯夜', description: '点亮家园，为彼此留下一段冬日回忆。', category: 'couple'}
];

/** Immutable recurring definitions. Dates are island dates, not real dates. */
export const ISLAND_EVENTS = Object.freeze(definitions.map(item => Object.freeze(item)));

function validateDate(calendar) {
  if (!calendar || typeof calendar !== 'object' || Array.isArray(calendar)
      || !Number.isSafeInteger(calendar.year) || calendar.year < 1
      || !SEASONS.includes(calendar.season)
      || !Number.isSafeInteger(calendar.day) || calendar.day < 1
      || calendar.day > DAYS_PER_SEASON) {
    throw new TypeError('Invalid island calendar date');
  }
}

/** Return active and future gatherings in calendar order. Each event repeats
 * every island year; missed events have no effects. The bounded search never
 * loops over elapsed time and works independently of how long the app was away.
 * Occurrence keys are stable display identifiers, not reward or claim tokens.
 */
export function getIslandEvents(calendar, {upcomingLimit = 3} = {}) {
  validateDate(calendar);
  if (!Number.isSafeInteger(upcomingLimit) || upcomingLimit < 0 || upcomingLimit > ISLAND_EVENTS.length) {
    throw new RangeError('Invalid upcoming event limit');
  }
  const currentSeason = SEASONS.indexOf(calendar.season);
  const active = ISLAND_EVENTS.filter(event => event.season === calendar.season
    && event.startDay <= calendar.day && calendar.day <= event.endDay)
    .map(event => ({...event, year: calendar.year, occurrenceId: `${calendar.year}:${event.id}`}));
  const upcoming = [];
  for (let offset = 0; offset <= SEASONS.length && upcoming.length < upcomingLimit; offset++) {
    const seasonIndex = (currentSeason + offset) % SEASONS.length;
    const wraps = currentSeason + offset >= SEASONS.length;
    if (wraps && calendar.year === Number.MAX_SAFE_INTEGER) break;
    const year = calendar.year + (wraps ? 1 : 0);
    for (const event of ISLAND_EVENTS) {
      if (event.season !== SEASONS[seasonIndex] || (offset === 0 && event.startDay <= calendar.day)) continue;
      upcoming.push({...event, year, occurrenceId: `${year}:${event.id}`});
      if (upcoming.length === upcomingLimit) break;
    }
  }
  return {active, upcoming};
}

// Choices are small, self-contained moments; they do not consume resources or
// claim that multiplayer, fishing or a separate event scene is implemented.
export const EVENT_CHOICES = Object.freeze({
  garden: Object.freeze(['欣赏花园', '分享种植心得', '记下想种的花', '想象猫咪在花间打盹']),
  pet: Object.freeze(['陪宠物散步', '和宠物玩耍', '记下猫咪的趣事', '想象为猫咪布置花园']),
  fishing: Object.freeze(['在水边休息', '欣赏水面', '记下想钓的鱼', '想象猫咪在岸边打盹']),
  couple: Object.freeze(['分享心愿', '静静欣赏风景', '记下共同种植的愿望', '想象和猫咪共度的时光']),
  harvest: Object.freeze(['欣赏收获', '分享丰收故事', '记下喜欢的作物', '构思用收获准备的料理']),
  exploration: Object.freeze(['观察落叶', '记录秋日景色', '记下想探索的小路', '想象猫咪发现新事物']),
  crafting: Object.freeze(['构思手作', '分享创作灵感', '构思猫咪的小窝', '记下农场装饰的想法'])
});

export function validateEventMemories(memories) {
  if (!Array.isArray(memories) || memories.length > 1000) throw new TypeError('Invalid event memories');
  const seen = new Set();
  for (const memory of memories) {
    if (!memory || typeof memory !== 'object' || Array.isArray(memory)
        || Object.keys(memory).sort().join(',') !== 'choice,day,eventId,year'
        || !Number.isSafeInteger(memory.year) || memory.year < 1
        || !Number.isSafeInteger(memory.day)) throw new TypeError('Invalid event memory');
    const event = ISLAND_EVENTS.find(item => item.id === memory.eventId);
    if (!event || memory.day < event.startDay || memory.day > event.endDay
        || !EVENT_CHOICES[event.category].includes(memory.choice)) throw new TypeError('Invalid event memory');
    const id = `${memory.year}:${memory.eventId}`;
    if (seen.has(id)) throw new TypeError('Duplicate event memory');
    seen.add(id);
  }
  return memories;
}

export function participateInIslandEvent(memories, calendar, eventId, choice) {
  validateEventMemories(memories);
  const event = getIslandEvents(calendar).active.find(item => item.id === eventId);
  if (!event || !EVENT_CHOICES[event.category].includes(choice)) throw new Error('活动已结束或参与方式无效。');
  if (memories.some(item => item.year === calendar.year && item.eventId === eventId)) throw new Error('这次活动已经留下纪念。');
  if (memories.length >= 1000) throw new Error('纪念记录已达到上限。');
  return [...memories, {year:calendar.year, eventId, day:calendar.day, choice}];
}
