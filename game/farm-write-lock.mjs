/** Coordinates cooperating local farm writers within one browser origin.
 * Older clients and other devices do not use this lock. It does not make
 * several localStorage writes atomic or recover them after a crash. */
export const FARM_WRITE_LOCK_NAME = 'couplefit.local-farm.write.v1';

export class FarmWriteLockError extends Error {
  constructor(code, message, cause) {
    super(message, {cause});
    this.name = 'FarmWriteLockError';
    this.code = code;
  }
}

/** The operation must reload and validate its state inside the callback.
 * Do not hold the lock while waiting for user input or animation. */
export async function withFarmWriteLock(operation, options = {}) {
  if (typeof operation !== 'function') throw new TypeError('Farm write operation must be a function');
  let locks;
  try {
    locks = Object.hasOwn(options, 'locks') ? options.locks : globalThis.navigator?.locks;
    if (typeof locks?.request !== 'function') throw new Error('Web Locks unavailable');
  } catch (cause) {
    throw new FarmWriteLockError('LOCK_UNAVAILABLE', '当前环境无法安全协调农场写入，请在支持 Web Locks 的浏览器中重试。', cause);
  }
  return locks.request(FARM_WRITE_LOCK_NAME, {mode: 'exclusive'}, lock => {
    if (!lock) throw new FarmWriteLockError('LOCK_UNAVAILABLE', '未能获得农场写入锁，操作未执行。');
    return operation();
  });
}
