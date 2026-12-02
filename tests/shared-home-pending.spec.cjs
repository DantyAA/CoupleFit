const { test, expect } = require('@playwright/test');

const origin = 'http://127.0.0.1:5173';
const user = '00000000-0000-4000-8000-000000000001';
const other = '00000000-0000-4000-8000-000000000004';
const couple = '00000000-0000-4000-8000-000000000005';
const command = { requestId:'00000000-0000-4000-8000-000000000003', expectedVersion:2, action:'place', itemId:'00000000-0000-4000-8000-000000000002', x:10, y:15 };

async function setup(page, account = user, mode = 'success') {
  await page.evaluate(async ({ account, mode, origin }) => {
    const { createSharedHomePending } = await import(`${origin}/game/shared-home-pending.mjs`);
    window.testAccount = account;
    window.testCouple = '00000000-0000-4000-8000-000000000005';
    window.calls = [];
    window.started = false;
    window.pending = createSharedHomePending({
      storage: localStorage,
      locks: navigator.locks,
      client: { auth: { getUser: async () => ({ data: { user: { id: window.testAccount } } }) } },
      home: { applyBound: async (value, options) => {
        window.calls.push({ value, options });
        window.started = true;
        if (mode === 'hold') return new Promise((resolve, reject) => { window.release = () => reject(Object.assign(new Error('offline'), { code:'OUTCOME_UNKNOWN' })); });
        return { version: 3 };
      } }
    });
    window.outcome = fn => fn().then(value => ({ ok:true, value }), error => ({ ok:false, code:error.code }));
  }, { account, mode, origin });
}

test('Web Locks serialize cross-tab submissions and preserve account-bound uncertain operations after reload', async ({ context }) => {
  // Serve a blank same-origin harness, and block all external requests and real accounts.
  await context.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) return route.abort();
    if (url.pathname === '/pending-test') return route.fulfill({ contentType:'text/html', body:'<!doctype html><title>Pending test</title>' });
    return route.continue();
  });
  const first = await context.newPage();
  const second = await context.newPage();
  await Promise.all([first.goto(`${origin}/pending-test`), second.goto(`${origin}/pending-test`)]);
  expect(await first.evaluate(() => typeof navigator.locks?.request)).toBe('function');
  expect(await second.evaluate(() => typeof navigator.locks?.request)).toBe('function');
  await setup(first, user, 'hold');
  await setup(second, user);
  await first.evaluate(c => { window.attempt = window.outcome(() => window.pending.submit(c,{coupleId:window.testCouple})); }, command);
  await expect.poll(() => first.evaluate(() => window.started)).toBe(true);
  // The first writer holds the real browser lock while its result is unknown.
  await second.evaluate(c => { window.attempt = window.outcome(() => window.pending.submit({...c, x:11},{coupleId:window.testCouple})); }, command);
  await expect.poll(() => second.evaluate(async () => (await navigator.locks.query()).pending.length)).toBeGreaterThan(0);
  await first.evaluate(() => window.release());
  expect(await first.evaluate(() => window.attempt)).toEqual({ ok:false, code:'OUTCOME_UNKNOWN' });
  expect(await second.evaluate(() => window.attempt)).toEqual({ ok:false, code:'PENDING_EXISTS' });
  expect(await first.evaluate(() => window.calls)).toEqual([{ value:command, options:{ expectedUserId:user, expectedCoupleId:couple } }]);
  expect(await second.evaluate(() => window.calls)).toEqual([]);

  await first.reload();
  await setup(first, user);
  expect(await first.evaluate(() => window.pending.read())).toEqual(command);
  await second.evaluate(id => { window.testAccount = id; }, other);
  expect(await second.evaluate(() => window.outcome(() => window.pending.read()))).toEqual({ ok:false, code:'ACCOUNT_MISMATCH' });
  expect(await second.evaluate(() => window.outcome(() => window.pending.retry()))).toEqual({ ok:false, code:'ACCOUNT_MISMATCH' });
  expect(await second.evaluate(c => window.outcome(() => window.pending.submit(c,{coupleId:window.testCouple})), command)).toEqual({ ok:false, code:'ACCOUNT_MISMATCH' });
  expect(await second.evaluate(() => window.calls)).toEqual([]);
  expect(await first.evaluate(() => window.pending.retry())).toEqual({ result:{ version:3 }, pendingCleared:true });
  expect(await first.evaluate(() => window.calls)).toEqual([{ value:command, options:{ expectedUserId:user, expectedCoupleId:couple } }]);
  expect(await first.evaluate(() => window.pending.read())).toBeNull();
});
