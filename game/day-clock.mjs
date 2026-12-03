/** Island time-of-day rules; no real-world timestamps or persistence.
 * One game day starts at 06:00 and ends at 02:00 the next morning. A day ends
 * only once; the caller must save and explicitly start the next day.
 */
export const DAY_START_MINUTE=6*60;
export const DAY_CLOCK_KEY='couplefit-island-day-clock-v1';
export const DAY_END_MINUTE=26*60;
export const REAL_MS_PER_GAME_MINUTE=1200;

const validMinutes=value=>Number.isFinite(value)&&value>=DAY_START_MINUTE&&value<=DAY_END_MINUTE;

export function createDayClock() {
  return Object.freeze({minute:DAY_START_MINUTE,ended:false});
}

/** A backgrounded, paused or modal game must pass active:false. Frame deltas
 * are capped to prevent losing a day after a device or browser sleeps.
 */
export function advanceDayClock(state,{deltaMs,active=true}={}) {
  if(!state||!validMinutes(state.minute)||typeof state.ended!=='boolean'||state.ended!==(state.minute===DAY_END_MINUTE))
    throw new TypeError('Invalid day clock');
  if(!Number.isFinite(deltaMs)||deltaMs<0||typeof active!=='boolean')throw new TypeError('Invalid clock update');
  if(!active||state.ended)return {...state};
  const minute=Math.min(DAY_END_MINUTE,state.minute+Math.min(deltaMs,100)/REAL_MS_PER_GAME_MINUTE);
  return {minute,ended:minute===DAY_END_MINUTE};
}

/** Display uses the island's 24-hour clock, including post-midnight hours. */
export function formatDayClock(state) {
  if(!state||!validMinutes(state.minute)||typeof state.ended!=='boolean'||state.ended!==(state.minute===DAY_END_MINUTE))throw new TypeError('Invalid day clock');
  const minutes=Math.floor(state.minute)%1440;
  return `${String(Math.floor(minutes/60)).padStart(2,'0')}:${String(minutes%60).padStart(2,'0')}`;
}
