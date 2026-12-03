/** Account-bound coordinator for shared-home snapshots and durable mutations.
 * It is deliberately not connected to the farm UI: the SQL migrations have not
 * been deployed and local farm state is not an authoritative shared save.
 * Realtime events may only call refresh(); their payload is never game state.
 */
const uuid = value => typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);

export class SharedHomeSessionError extends Error {
 constructor(code, message) { super(message); this.name = 'SharedHomeSessionError'; this.code = code; }
}
const fail = (code, message) => { throw new SharedHomeSessionError(code, message); };
const clone = snapshot => ({ ...snapshot, items: snapshot.items.map(item => ({ ...item })) });
const canonicalItems = items => JSON.stringify(items.map(({id, kind, x, y}) => ({id:id.toLowerCase(), kind, x, y})).sort((a,b) => a.id.localeCompare(b.id)));

/** `home` must be createSharedHomeClient and `pending` its durable companion.
 * Identity is fixed for the lifetime of a session; create a new session after
 * switching account or partner; the caller must close it on auth changes.
 * Cached snapshots do not independently recheck authentication. Storage and
 * retries remain the pending module's responsibility. onSnapshot is presentation-only and may not mutate state.
 */
export function createSharedHomeSession({home, pending, userId, coupleId, onSnapshot = () => {}} = {}) {
 if (typeof home?.readBound !== 'function' || typeof pending?.submit !== 'function' || typeof pending?.retry !== 'function' || typeof pending?.resolve !== 'function' || !uuid(userId) || !uuid(coupleId) || typeof onSnapshot !== 'function') throw new TypeError('Bound home client, pending operations, account and couple required');
 const actor = userId.toLowerCase(), couple = coupleId.toLowerCase();
 let current = null, closed = false, inflight = null;
 const assertOpen = () => { if (closed) fail('SESSION_CLOSED', '共享家园会话已关闭。'); };
 function verify(value) {
  if (!value || value.actorId !== actor || value.coupleId !== couple || !Number.isSafeInteger(value.version) || value.version < 0 || !Array.isArray(value.items)) fail('INVALID_SNAPSHOT', '共享家园身份或数据无效。');
  if (current && value.version < current.version) fail('STALE_SNAPSHOT', '共享家园返回了较旧的数据，请稍后重试。');
  if (current && value.version === current.version && canonicalItems(value.items) !== canonicalItems(current.items)) fail('INCONSISTENT_SNAPSHOT', '共享家园版本数据不一致，请稍后重试。');
  return clone(value);
 }
 async function refresh() {
  assertOpen();
  if (inflight) return inflight.then(clone);
  const request = (async () => {
   try {
    const snapshot = verify(await home.readBound({expectedUserId: actor, expectedCoupleId: couple}));
    assertOpen();
    current = snapshot;
    // A UI error must never make a successful server read appear unsuccessful.
    try { onSnapshot(clone(snapshot)); } catch { /* presentation is isolated */ }
    return clone(snapshot);
   } catch (error) {
    // Do not retain another account's cached snapshot after an auth failure.
    if (['ACCOUNT_CHANGED', 'NOT_AUTHENTICATED', 'AUTH_UNAVAILABLE', 'INVALID_RESPONSE', 'INVALID_SNAPSHOT'].includes(error?.code)) current = null;
    throw error;
   }
  })();
  inflight = request;
  try { return await request; } finally { if (inflight === request) inflight = null; }
 }
 async function afterMutation(operation) {
  assertOpen();
  let outcome;
  try { outcome = await operation(); }
  catch (error) {
   if (['ACCOUNT_CHANGED', 'ACCOUNT_MISMATCH', 'NOT_AUTHENTICATED', 'AUTH_UNAVAILABLE', 'COUPLE_MISMATCH'].includes(error?.code)) current = null;
   throw error;
  }
  // A confirmed mutation stays confirmed even if refreshing subsequently fails.
  // The caller receives both facts and can retry the read without repeating it.
  try {
   // A read begun before the commit cannot confirm its resulting version.
   if (inflight) { try { await inflight; } catch { /* do a fresh read */ } }
   return {outcome, snapshot: await refresh(), refreshError: null};
  }
  catch (refreshError) { return {outcome, snapshot: null, refreshError}; }
 }
 return Object.freeze({
  refresh,
  snapshot() { assertOpen(); return current ? clone(current) : null; },
  submit(command) { return afterMutation(() => pending.submit(command, {coupleId: couple, expectedUserId: actor})); },
  retry() { return afterMutation(() => pending.retry({expectedUserId: actor, expectedCoupleId: couple})); },
  resolve() { return afterMutation(() => pending.resolve({expectedUserId: actor, expectedCoupleId: couple})); },
  close() { closed = true; current = null; },
 });
}
