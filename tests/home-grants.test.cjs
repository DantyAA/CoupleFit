const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {PGlite} = require('@electric-sql/pglite');

test('trusted furniture grants are isolated, idempotent and versioned', async t => {
 const db = new PGlite();
 const id=n=>`00000000-0000-0000-0000-${String(n).padStart(12,'0')}`;
 const rpc=async(name,args=[]) => (await db.query(`select public.${name}(${args.map((_,i)=>'$'+(i+1)).join(',')}) result`,args)).rows[0].result;
 const role=async name=>db.exec(`reset role; set role ${name}`);
 const user=async uid=>{await role('authenticated');await db.query("select set_config('request.jwt.claim.sub',$1,false)",[uid]);};
 const grant=(...args)=>rpc('cf_home_grant',args);
 try {
  await db.exec(`create role anon; create role authenticated; create role service_role;
   create schema auth; create table auth.users(id uuid primary key);
   create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
   grant usage on schema auth to authenticated; grant execute on function auth.uid() to authenticated;`);
  for(const n of [1,2,3]) await db.query('insert into auth.users values($1)',[id(n)]);
  for(const migration of ['202612020001_resource_ledger.sql','202612020002_couple_membership.sql','202612020003_shared_home.sql','202612020004_home_grants.sql'])
    await db.exec(fs.readFileSync(path.join(__dirname,'../supabase/migrations',migration),'utf8'));
  await user(id(1)); const couple=await rpc('cf_create_couple'); const invite=await rpc('cf_create_couple_invite');
  await user(id(2)); await rpc('cf_join_couple',[invite]);
  await user(id(3)); const other=await rpc('cf_create_couple');

  await t.test('only service role may invoke the grant',async()=>{
   for(const r of ['anon','authenticated']) {await role(r);await assert.rejects(grant(id(100),couple,0,'bench',1),/permission denied/);}
   await role('service_role');
   await assert.rejects(db.query('insert into public.cf_home_furniture(couple_id,kind) values ($1,$2)',[couple,'bench']),/permission denied/);
   await assert.rejects(db.query('select * from public.cf_home_grant_requests'),/permission denied/);
  });
  await t.test('grant and retries; conflicting payload cannot mint again',async()=>{
   await role('service_role'); const result=await grant(id(101),couple,0,'bench',2);
   assert.equal(result.version,1); assert.equal(result.items.length,2);
   assert.notEqual(result.items[0].id,result.items[1].id);
   assert(result.items.every(x=>x.kind==='bench'&&x.x===null&&x.y===null));
   assert.deepEqual(await grant(id(101),couple,0,'bench',2),result);
   for(const args of [[id(101),couple,0,'bench',1],[id(101),couple,1,'bench',2],[id(101),couple,0,'lantern',2],[id(101),other,0,'bench',2]])
    await assert.rejects(grant(...args),/Request ID already used/);
   await user(id(1)); assert.deepEqual((await rpc('cf_home_snapshot')).items,result.items);
   await user(id(2)); assert.deepEqual((await rpc('cf_home_snapshot')).items,result.items);
   await user(id(3)); assert.deepEqual(await rpc('cf_home_snapshot'),{version:0,items:[]});
  });
  await t.test('grant and placement share version and couple lock',async()=>{
   await role('service_role');
   await assert.rejects(grant(id(102),couple,0,'lantern',1),e=>e.code==='40001');
   const next=await grant(id(102),couple,1,'lantern',1);assert.equal(next.version,2);
   await user(id(2));
   await assert.rejects(rpc('cf_home_apply',[id(200),1,'place',next.items[0].id,5,5]),e=>e.code==='40001');
   assert.equal((await rpc('cf_home_apply',[id(200),2,'place',next.items[0].id,5,5])).version,3);
   await role('service_role');await assert.rejects(grant(id(103),couple,2,'planter',1),e=>e.code==='40001');
   assert.equal((await grant(id(103),couple,3,'planter',1)).version,4);
   await db.exec('reset role');
   const defs=await db.query("select pg_get_functiondef(oid) d from pg_proc where proname in ('cf_home_grant','cf_home_apply')");
   assert.equal(defs.rows.length,2);assert(defs.rows.every(({d})=>/cf_couples[\s\S]+for update/i.test(d)));
  });
  await t.test('a late receipt failure rolls back furniture and version',async()=>{
   await db.exec(`reset role;
    create function public.test_reject_receipt() returns trigger language plpgsql as $$begin raise exception 'test receipt failure'; end$$;
    create trigger test_reject_receipt before insert on public.cf_home_grant_requests for each row execute function public.test_reject_receipt();`);
   await role('service_role');
   await assert.rejects(grant(id(109),couple,4,'bench',3),/test receipt failure/);
   await db.exec('reset role; drop trigger test_reject_receipt on public.cf_home_grant_requests; drop function public.test_reject_receipt();');
   const row=(await db.query(`select (select version from public.cf_home_versions where couple_id=$1) version,
     (select count(*)::int from public.cf_home_furniture where couple_id=$1) n,
     (select count(*)::int from public.cf_home_grant_requests where request_id=$2) receipts`,[couple,id(109)])).rows[0];
   assert.equal(Number(row.version),4);assert.equal(row.n,4);assert.equal(row.receipts,0);
  });
  await t.test('invalid requests and version ceiling do not leave partial state',async()=>{
   await role('service_role');
   for(const args of [[null,couple,4,'bench',1],[id(110),null,4,'bench',1],[id(110),id(999),0,'bench',1],
    [id(110),couple,-1,'bench',1],[id(110),couple,'9007199254740992','bench',1],
    [id(110),couple,4,null,1],[id(110),couple,4,'table',1],[id(110),couple,4,'bench',0],
    [id(110),couple,4,'bench',21],[id(110),couple,4,'bench',null]]) await assert.rejects(grant(...args));
   await user(id(1)); const before=await rpc('cf_home_snapshot'); assert.equal(before.version,4); assert.equal(before.items.length,4);
   await db.exec('reset role');await db.query('update public.cf_home_versions set version=9007199254740991 where couple_id=$1',[couple]);
   await role('service_role');await assert.rejects(grant(id(111),couple,Number.MAX_SAFE_INTEGER,'bench',1),e=>e.code==='22003');
   await db.exec('reset role');
   assert.equal((await db.query('select count(*)::int n from public.cf_home_furniture where couple_id=$1',[couple])).rows[0].n,4);
   assert.equal((await db.query('select count(*)::int n from public.cf_home_grant_requests where request_id in ($1,$2)',[id(110),id(111)])).rows[0].n,0);
  });
 } finally {await db.close();}
});
