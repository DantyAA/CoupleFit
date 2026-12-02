const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {PGlite}=require('@electric-sql/pglite');
const id=n=>`00000000-0000-4000-8000-${String(n).padStart(12,'0')}`;
const as=async(db,user)=>{await db.exec('reset role; set role authenticated');await db.query("select set_config('request.jwt.claim.sub',$1,false)",[user]);};
const rpc=async(db,name,args=[]) => (await db.query(`select public.${name}(${args.map((_,i)=>'$'+(i+1)).join(',')}) result`,args)).rows[0].result;
async function setup(db){
 await db.exec(`create role anon; create role authenticated; create role service_role;
 create schema auth; create table auth.users(id uuid primary key);
 create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
 grant usage on schema auth to authenticated; grant execute on function auth.uid() to authenticated;`);
 for(const name of ['202612020002_couple_membership.sql','202612020003_shared_home.sql','202612020004_home_grants.sql','202612020005_home_static_terrain.sql','202612020006_home_footprints.sql','202612020007_home_bound_requests.sql','202612020008_home_bound_snapshot.sql'])
  await db.exec(fs.readFileSync(path.join(__dirname,'../supabase/migrations',name),'utf8'));
}

test('bound snapshot uses authenticated identity and current relationship without writes',async()=>{
 const db=new PGlite();try{
  await setup(db);
  for(const n of [1,2,3]) await db.query('insert into auth.users values($1)',[id(n)]);
  await as(db,id(1));const first=await rpc(db,'cf_create_couple');
  await as(db,id(2));const second=await rpc(db,'cf_create_couple');
  await db.exec('reset role');
  await db.query("insert into public.cf_home_furniture(id,couple_id,kind,x,y) values($1,$2,'bench',7,15),($3,$4,'lantern',null,null)",[id(11),first,id(12),second]);
  await db.query('insert into public.cf_home_versions(couple_id,version) values($1,5)',[first]);
  await as(db,id(1));
  assert.deepEqual(await rpc(db,'cf_home_snapshot_bound',[id(1),null]),{actorId:id(1),coupleId:first,version:5,items:[{id:id(11),kind:'bench',x:7,y:15}]});
  const {createSharedHomeClient}=await import('../game/shared-home-client.mjs');
  const client={auth:{async getUser(){return {data:{user:{id:id(1)}}}}},async rpc(name,args){return {data:await rpc(db,name,[args.p_expected_actor,args.p_expected_couple])}}};
  assert.deepEqual(await createSharedHomeClient({client}).readBound({expectedUserId:id(1)}),{actorId:id(1),coupleId:first,version:5,items:[{id:id(11),kind:'bench',x:7,y:15}]});
  await assert.rejects(rpc(db,'cf_home_snapshot_bound',[id(2),null]),/identity mismatch/);
  await assert.rejects(rpc(db,'cf_home_snapshot_bound',[null,null]),/identity mismatch/);
  await assert.rejects(rpc(db,'cf_home_snapshot'),/permission denied/);
  await as(db,id(2));
  assert.deepEqual(await rpc(db,'cf_home_snapshot_bound',[id(2),null]),{actorId:id(2),coupleId:second,version:0,items:[{id:id(12),kind:'lantern',x:null,y:null}]});
  await db.exec('reset role');await db.query('delete from public.cf_couple_members where user_id=$1',[id(1)]);
  await as(db,id(1));await assert.rejects(rpc(db,'cf_home_snapshot_bound',[id(1),null]),/membership required/);
  await db.exec('reset role');await db.query('insert into public.cf_couple_members(user_id,couple_id,slot) values($1,$2,2)',[id(1),second]);
  await as(db,id(1));
  await assert.rejects(rpc(db,'cf_home_snapshot_bound',[id(1),first]),/relationship mismatch/);
  assert.deepEqual(await rpc(db,'cf_home_snapshot_bound',[id(1),second]),{actorId:id(1),coupleId:second,version:0,items:[{id:id(12),kind:'lantern',x:null,y:null}]});
  await as(db,'');await assert.rejects(rpc(db,'cf_home_snapshot_bound',[id(1),null]),/identity mismatch/);
  await db.exec('reset role');
  assert.equal((await db.query('select count(*)::int count from public.cf_home_versions')).rows[0].count,1);
  assert.equal((await db.query('select count(*)::int count from public.cf_home_requests')).rows[0].count,0);
  assert.equal((await db.query('select count(*)::int count from public.cf_home_furniture')).rows[0].count,2);
  await db.exec('set role anon');await assert.rejects(rpc(db,'cf_home_snapshot_bound',[id(1),null]),/permission denied/);
 }finally{await db.close()}
});
