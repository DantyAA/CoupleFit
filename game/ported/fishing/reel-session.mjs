import {fishFightProfile} from './fish-fight-profile.mjs';

const biteWindow = 1150;
const fightLimit = 24000;
const interruptionLimit = 600;
const maxStep = 100;
const ready = Object.freeze({phase:'ready', tension:0, progress:0, reeling:false});
const terminal = new Set(['caught', 'escaped', 'cancelled']);
const commands = new Set(['cast', 'tick', 'hook', 'reel-start', 'reel-stop', 'cancel', 'reset']);
const unit = value => Math.min(1, Math.max(0, value));

/** A local fishing attempt. Dispatch commands using one monotonic clock in milliseconds.
 * A caught result remains readable until reset. The host owns committing that result.
 * An optional registered fish ID adjusts reeling only; it does not change selection or bite timing.
 */
export function createFishingSession({random = Math.random, biteDelayMs = null, fish} = {}) {
  if (typeof random !== 'function' || biteDelayMs !== null && (!Number.isFinite(biteDelayMs) || biteDelayMs < 0)) throw new TypeError('Invalid fishing random source or bite delay');
  const profile = fishFightProfile(fish);
  const defaultBiteDelayMs = biteDelayMs;
  let snapshot = ready;
  let lastNow = 0;
  let biteAt = 0;
  let hookedAt = 0;

  function set(fields) {
    snapshot = Object.freeze({...snapshot, ...fields});
  }

  function finish(phase, reason) {
    set(phase === 'caught'
      ? {phase, reeling:false, result:Object.freeze({kind:'caught'})}
      : {phase, reeling:false, reason});
  }

  function advance(now, elapsed) {
    const {phase, progress, tension, reeling} = snapshot;
    if (phase === 'waiting' || phase === 'bite') {
      if (now >= biteAt + biteWindow) finish('escaped', 'missed-bite');
      else if (phase === 'waiting' && now >= biteAt) set({phase:'bite'});
      return;
    }
    if (phase !== 'reeling' || elapsed === 0) return;
    if (elapsed > interruptionLimit) { finish('escaped', 'interrupted'); return; }
    if (now - hookedAt >= fightLimit) { finish('escaped', 'fight-timeout'); return; }

    const step = Math.min(elapsed, maxStep);
    const dt = step / 1000;
    const end = (now - hookedAt) / 1000;
    // Integrate the fish's pull over this frame so extra samples cannot change a pull.
    const {frequency,phase:pulsePhase} = profile;
    const surge = profile.surge * (Math.cos((end - dt) * frequency + pulsePhase) - Math.cos(end * frequency + pulsePhase)) / frequency;
    const nextTension = unit(tension + surge + dt * (profile.pull + (reeling ? 0.38 : -0.54)));
    if (nextTension >= 1) {
      set({tension:1});
      finish('escaped', 'line-snapped');
      return;
    }
    const nextProgress = unit(progress + dt * (reeling ? profile.retrieve : -0.045));
    set({tension:nextTension, progress:nextProgress});
    if (nextProgress >= 1) finish('caught');
  }

  function dispatch({type, now, biteDelayMs} = {}) {
    if (!commands.has(type) || !Number.isFinite(now) || now < lastNow)
      throw new TypeError('Invalid fishing command or time');
    if (biteDelayMs !== undefined && (type !== 'cast' || !Number.isFinite(biteDelayMs) || biteDelayMs < 0 || biteDelayMs > 60000))
      throw new TypeError('Invalid fishing bite delay');
    const elapsed = now - lastNow;
    lastNow = now;

    // Cancellation always wins over any progress that an elapsed frame might award.
    if (type === 'cancel' && !terminal.has(snapshot.phase)) {
      finish('cancelled', 'cancelled');
      return snapshot;
    }
    if (terminal.has(snapshot.phase)) {
      if (type === 'reset') snapshot = ready;
      return snapshot;
    }

    advance(now, elapsed);
    switch (type) {
      case 'cast':
        if (snapshot.phase === 'ready') {
          const delay = biteDelayMs ?? defaultBiteDelayMs;
          const roll = delay === null ? random() : 0;
          if (!Number.isFinite(roll) || roll < 0 || roll >= 1) throw new TypeError('Fishing random source must return [0, 1)');
          biteAt = now + (delay ?? (1400 + roll * 2200));
          set({phase:'waiting'});
        }
        break;
      case 'hook':
        if (snapshot.phase === 'bite') {
          hookedAt = now;
          set({phase:'reeling', tension:0.24});
        }
        break;
      case 'reel-start':
      case 'reel-stop':
        if (snapshot.phase === 'reeling') {
          const reeling = type === 'reel-start';
          if (reeling !== snapshot.reeling) set({reeling});
        }
        break;
    }
    return snapshot;
  }

  return Object.freeze({state:() => snapshot, dispatch});
}
