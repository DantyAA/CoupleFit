const {test} = require('node:test');
const assert = require('node:assert/strict');

const USER = '00000000-0000-4000-8000-000000000001';
const OTHER_USER = '00000000-0000-4000-8000-000000000002';

function pet(species, name) {
  return {
    species, display_name: name, xp: 32, level: 2, life_stage: 'growing',
    skills: ['basic_care', 'travel'], profile_revision: 0,
    adopted_at: '2026-12-02T00:00:00Z', trip_day: null, scarf: true, keepsake: false,
  };
}

function response(pets) {
  return {
    data: {
      actor_id: USER,
      snapshot: {
        schema_version: 1, server_day: '2026-12-03', coins: 10, food: 4, pets,
        care: {care_days: 0, tokens: 0, earned: 0, spent: 0, keepsakes: []},
      },
    },
  };
}

function accountProvider(initial) {
  let snapshot = initial;
  const listeners = new Set();
  return {
    current: () => snapshot,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    change(next) {
      snapshot = next;
      for (const listener of listeners) listener();
    },
  };
}

function clientUsing(rpc) {
  return {auth: {getUser: async () => ({data: {user: {id: USER}}})}, rpc};
}

test('account pet source reads only the bound snapshot and projects the cat', async () => {
  const {createAccountPetSource} = await import('../game/account-pet-source.mjs');
  const calls = [];
  const account = accountProvider({userId: USER, generation: 1});
  const source = createAccountPetSource({
    account,
    client: clientUsing(async (name, args) => {
      calls.push({name, args});
      return response([pet('1f430', '兔兔'), pet('1f431', '团团')]);
    }),
  });
  assert.deepEqual(await source.read(), {
    status: 'ready',
    profile: {name: '团团', level: 2, xp: 32, stage: 'growing', scarf: true, keepsake: false},
  });
  assert.deepEqual(calls, [{name: 'cf_game_snapshot_bound', args: {p_expected_actor: USER}}]);
});

test('signed-out reads avoid network and other species yield an empty view', async () => {
  const {createAccountPetSource} = await import('../game/account-pet-source.mjs');
  const account = accountProvider(null);
  let authCalls = 0;
  const source = createAccountPetSource({
    account,
    client: {
      auth: {getUser: async () => {
        authCalls++;
        return {data: {user: {id: USER}}};
      }},
      rpc: async () => response([pet('1f430', '兔兔')]),
    },
  });
  const notifications = [];
  const unsubscribe = source.subscribe(() => notifications.push(account.current()));
  assert.deepEqual(await source.read(), {status: 'signed-out'});
  assert.equal(authCalls, 0);

  const signedIn = {userId: USER, generation: 1};
  account.change(signedIn);
  assert.deepEqual(await source.read(), {status: 'empty'});
  unsubscribe();
  account.change(null);
  assert.deepEqual(notifications, [signedIn]);
});

test('bound reads discard stale responses after a same-ID relogin or actor switch', async () => {
  const {createAccountPetSource} = await import('../game/account-pet-source.mjs');
  const deferred = () => {
    let resolve;
    const promise = new Promise(done => { resolve = done; });
    return {promise, resolve};
  };
  for (const next of [{userId: USER, generation: 3}, {userId: OTHER_USER, generation: 3}]) {
    const account = accountProvider({userId: USER, generation: 1});
    const dispatched = deferred();
    const reply = deferred();
    const source = createAccountPetSource({
      account,
      client: clientUsing(() => {
        dispatched.resolve();
        return reply.promise;
      }),
    });
    const rejected = assert.rejects(source.read(), {code: 'ACCOUNT_CHANGED'});
    await dispatched.promise;
    account.change(null);
    account.change(next);
    reply.resolve(response([pet('1f431', '旧会话里的团团')]));
    await rejected;
  }
});
