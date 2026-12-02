const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const sql = fs.readFileSync(path.join(__dirname, '../supabase/migrations/202612020001_resource_ledger.sql'), 'utf8');

test('embedded PostgreSQL enforces ledger and permissions', async t => {
  const {PGlite} = require('@electric-sql/pglite');
  const db = new PGlite();
  const alice = '00000000-0000-0000-0000-000000000001';
  const bob = '00000000-0000-0000-0000-000000000002';
  const apply = (key, delta, reason = 'synthetic verified task', metadata = {}) => db.query(
    'select * from public.cf_apply_resource_event($1, $2, $3, $4, $5, $6)',
    [alice, 'stars', key, delta, reason, JSON.stringify(metadata)]
  );
  try {
    await db.exec(`
      create role anon; create role authenticated; create role service_role;
      create schema auth;
      create table auth.users(id uuid primary key);
      create function auth.uid() returns uuid language sql stable as
        $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
      grant usage on schema auth to authenticated;
      grant execute on function auth.uid() to authenticated;
      insert into auth.users values ('${alice}'), ('${bob}');
    `);
    await db.exec(sql);
    await db.exec('set role service_role');
    await t.test('credits and retries produce exactly one immutable entry', async () => {
      const first = (await apply('task:synthetic:1', 10)).rows[0];
      const retry = (await apply('task:synthetic:1', 10)).rows[0];
      assert.equal(first.id, retry.id);
      assert.equal(Number(retry.balance_after), 10);
      await assert.rejects(apply('task:synthetic:1', 11), /different content/);
      await assert.rejects(apply('task:synthetic:1', 10, 'changed'), /different content/);
      await assert.rejects(apply('task:synthetic:1', 10, undefined, {changed: true}), /different content/);
    });
    await t.test('debits cannot overdraw and failed events can be retried', async () => {
      await assert.rejects(apply('spend:synthetic:1', -11), /Insufficient/);
      assert.equal(Number((await apply('spend:synthetic:1', -4)).rows[0].balance_after), 6);
      await assert.rejects(apply('invalid:zero', 0), /Invalid resource/);
      await assert.rejects(apply('', 1), /Invalid resource/);
      await assert.rejects(apply('overflow', '9223372036854775807'), /out of range/);
    });
    await t.test('authenticated reads are owner scoped and mutations are denied', async () => {
      await db.exec('reset role; set role authenticated');
      await db.query("select set_config('request.jwt.claim.sub', $1, false)", [bob]);
      assert.equal((await db.query('select * from public.cf_resource_accounts')).rows.length, 0);
      assert.equal((await db.query('select * from public.cf_resource_ledger')).rows.length, 0);
      await db.query("select set_config('request.jwt.claim.sub', $1, false)", [alice]);
      assert.equal(Number((await db.query('select balance from public.cf_resource_accounts')).rows[0].balance), 6);
      assert.equal((await db.query('select * from public.cf_resource_ledger')).rows.length, 2);
      await assert.rejects(apply('forged', 999), /permission denied/);
      await assert.rejects(db.exec('update public.cf_resource_accounts set balance = 999'), /permission denied/);
      await assert.rejects(db.exec('delete from public.cf_resource_ledger'), /permission denied/);
      await assert.rejects(db.query('insert into public.cf_resource_accounts(user_id, resource) values ($1, $2)', [alice, 'care_tokens']), /permission denied/);
    });
    await t.test('anonymous callers cannot read or invoke awards', async () => {
      await db.exec('reset role; set role anon');
      await assert.rejects(db.query('select * from public.cf_resource_ledger'), /permission denied/);
      await assert.rejects(apply('anon-forged', 999), /permission denied/);
    });
  } finally {
    await db.close();
  }
});
