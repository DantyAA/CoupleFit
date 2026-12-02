const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {PGlite} = require('@electric-sql/pglite');

test('couple membership SQL protects invitation, capacity and relationship access', async t => {
  const db = new PGlite();
  const ids = [1, 2, 3, 4].map(n => `00000000-0000-0000-0000-${String(n).padStart(12, '0')}`);
  const as = async id => {
    await db.exec('reset role; set role authenticated');
    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [id || '']);
  };
  const rpc = async (name, params = []) => (await db.query(
    `select public.${name}(${params.map((_, i) => '$' + (i + 1)).join(',')}) as result`, params
  )).rows[0].result;
  let couple, token, otherCouple;
  try {
    await db.exec(`
      create role anon; create role authenticated; create role service_role;
      create schema auth; create table auth.users(id uuid primary key);
      create function auth.uid() returns uuid language sql stable as
        $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
      grant usage on schema auth to authenticated;
      grant execute on function auth.uid() to authenticated;
    `);
    for (const id of ids) await db.query('insert into auth.users values ($1)', [id]);
    for (const migration of ['202612020001_resource_ledger.sql', '202612020002_couple_membership.sql']) {
      await db.exec(fs.readFileSync(path.join(__dirname, '../supabase/migrations', migration), 'utf8'));
    }
    await t.test('creator has one relationship and can rotate a secret invitation', async () => {
      await as(ids[0]);
      couple = await rpc('cf_create_couple');
      await assert.rejects(rpc('cf_create_couple'), /Already in a couple/);
      const old = await rpc('cf_create_couple_invite');
      token = await rpc('cf_create_couple_invite');
      assert.match(token, /^[0-9a-f]{64}$/);
      assert.notEqual(old, token);
      assert.equal((await db.query('select * from public.cf_couple_members')).rows.length, 1);
      await assert.rejects(db.query('select * from public.cf_couple_invites'), /permission denied/);
      await as(ids[1]);
      await assert.rejects(rpc('cf_join_couple', [old]), /Invitation unavailable/);
      await assert.rejects(rpc('cf_join_couple', ['bad']), /Invitation unavailable/);
      await assert.rejects(rpc('cf_join_couple', ['a'.repeat(64)]), /Invitation unavailable/);
      assert.equal((await db.query('select * from public.cf_couples')).rows.length, 0);
      assert.equal(await rpc('cf_is_couple_member', [couple]), false);
    });
    await t.test('partner joins once and both see exactly their two members', async () => {
      assert.equal(await rpc('cf_join_couple', [token]), couple);
      await assert.rejects(rpc('cf_create_couple_invite'), /Invitation unavailable/);
      for (const id of ids.slice(0, 2)) {
        await as(id);
        const members = (await db.query('select user_id from public.cf_couple_members')).rows.map(row => row.user_id).sort();
        assert.deepEqual(members, ids.slice(0, 2));
        assert.equal((await db.query('select id from public.cf_couples')).rows[0].id, couple);
        await assert.rejects(rpc('cf_join_couple', [token]), /Invitation unavailable/);
      }
      await assert.rejects(rpc('cf_create_couple_invite'), /Invitation unavailable/);
    });
    await t.test('third user cannot reuse invitation or see another couple', async () => {
      await as(ids[2]);
      await assert.rejects(rpc('cf_join_couple', [token]), /Invitation unavailable/);
      assert.equal((await db.query('select * from public.cf_couple_members')).rows.length, 0);
      otherCouple = await rpc('cf_create_couple');
      assert.notEqual(otherCouple, couple);
      const rows = (await db.query('select id from public.cf_couples')).rows;
      assert.deepEqual(rows.map(r => r.id), [otherCouple]);
      await as(ids[0]);
      assert.equal((await db.query('select * from public.cf_couples where id = $1', [otherCouple])).rows.length, 0);
    });
    await t.test('expired invites reject and rotation restores a fresh single use', async () => {
      await as(ids[2]);
      const expired = await rpc('cf_create_couple_invite');
      await db.exec('reset role');
      await db.query("update public.cf_couple_invites set expires_at = now() - interval '1 minute' where couple_id = $1", [otherCouple]);
      await as(ids[3]);
      await assert.rejects(rpc('cf_join_couple', [expired]), /Invitation unavailable/);
      await as(ids[2]);
      const fresh = await rpc('cf_create_couple_invite');
      await as(ids[3]);
      assert.equal(await rpc('cf_join_couple', [fresh]), otherCouple);
      await assert.rejects(rpc('cf_join_couple', [fresh]), /Invitation unavailable/);
      await db.exec('reset role');
      const stored = (await db.query('select token_hash from public.cf_couple_invites where couple_id = $1', [otherCouple])).rows[0].token_hash;
      assert.notEqual(stored, fresh);
      assert.match(stored, /^[0-9a-f]{64}$/);
    });
    await t.test('clients cannot forge memberships, edit relationships or inspect secrets', async () => {
      await as(ids[0]);
      await assert.rejects(db.query('insert into public.cf_couple_members(user_id, couple_id, slot) values ($1,$2,2)', [ids[2], couple]), /permission denied/);
      await assert.rejects(db.exec('update public.cf_couple_members set slot = 2'), /permission denied/);
      await assert.rejects(db.exec('delete from public.cf_couples'), /permission denied/);
      await assert.rejects(db.exec('select * from public.cf_couple_invites'), /permission denied/);
      // Physical constraints also enforce at most two users, independently of RPC.
      await db.exec('reset role');
      await assert.rejects(db.query('insert into public.cf_couple_members(user_id, couple_id, slot) values ($1,$2,3)', [ids[3], couple]), /check constraint/);
      await as(null);
      await assert.rejects(rpc('cf_create_couple'), /Authentication required/);
      await assert.rejects(rpc('cf_join_couple', [token]), /Authentication required/);
      await db.exec('reset role; set role anon');
      await assert.rejects(rpc('cf_create_couple'), /permission denied/);
      await assert.rejects(rpc('cf_join_couple', [token]), /permission denied/);
      await assert.rejects(db.exec('select * from public.cf_couples'), /permission denied/);
    });
  } finally {
    await db.close();
  }
});
