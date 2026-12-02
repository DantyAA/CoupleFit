const {test}=require('node:test');const assert=require('node:assert/strict');const {readFileSync}=require('node:fs');
test('bound couple requests reject switched accounts and retain invitation isolation',async()=>{
 const {PGlite}=await import('@electric-sql/pglite');const db=new PGlite();const a='00000000-0000-4000-8000-000000000001',b='00000000-0000-4000-8000-000000000002',c='00000000-0000-4000-8000-000000000003';
 const as=async id=>{await db.exec('reset role; set role authenticated');await db.query("select set_config('request.jwt.claim.sub',$1,false)",[id||''])};
 try{
  await db.exec(`create role anon;create role authenticated;create role service_role;create schema auth;create table auth.users(id uuid primary key);create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to authenticated;grant execute on function auth.uid() to authenticated;`);
  for(const id of [a,b,c])await db.query('insert into auth.users values($1)',[id]);
  for(const name of ['202612020001_resource_ledger.sql','202612020002_couple_membership.sql','20261203110000_couple_bound_requests.sql'])await db.exec(readFileSync('supabase/migrations/'+name,'utf8'));
  await as(a);assert.deepEqual((await db.query('select public.cf_couple_status_bound($1) as result',[a])).rows[0].result,{actorId:a,coupleId:null,slot:null,paired:false});await assert.rejects(db.query('select public.cf_create_couple_bound($1)',[b]),e=>e.code==='42501');assert.equal((await db.query('select * from public.cf_couples')).rows.length,0);
  const made=(await db.query('select public.cf_create_couple_bound($1) as result',[a])).rows[0].result;assert.equal(made.actorId,a);
  await assert.rejects(db.query('select public.cf_create_couple_invite_bound($1,$2)',[a,c]),e=>e.code==='42501');
  const invite=(await db.query('select public.cf_create_couple_invite_bound($1,$2) as result',[a,made.coupleId])).rows[0].result;assert.match(invite.invite,/^[0-9a-f]{64}$/);
  await as(b);await assert.rejects(db.query('select public.cf_join_couple_bound($1,$2)',[a,invite.invite]),e=>e.code==='42501');
  const joined=(await db.query('select public.cf_join_couple_bound($1,$2) as result',[b,invite.invite])).rows[0].result;assert.deepEqual(joined,{actorId:b,coupleId:made.coupleId});
  assert.deepEqual((await db.query('select public.cf_couple_status_bound($1) as result',[b])).rows[0].result,{actorId:b,coupleId:made.coupleId,slot:2,paired:true});
  await as(c);await assert.rejects(db.query('select public.cf_couple_status_bound($1)',[a]),e=>e.code==='42501');await assert.rejects(db.query('select public.cf_join_couple_bound($1,$2)',[c,invite.invite]),e=>e.code==='22023');assert.equal((await db.query('select * from public.cf_couple_members')).rows.length,0);
  await as(null);await assert.rejects(db.query('select public.cf_create_couple_bound($1)',[a]),e=>e.code==='42501');
  await db.exec('reset role; set role anon');await assert.rejects(db.query('select public.cf_create_couple_bound($1)',[a]),e=>e.code==='42501');
 }finally{await db.close()}
});
