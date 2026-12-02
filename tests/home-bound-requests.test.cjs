const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {PGlite}=require('@electric-sql/pglite');
const id=n=>`00000000-0000-4000-8000-${String(n).padStart(12,'0')}`;
const sql=name=>fs.readFileSync(path.join(__dirname,'../supabase/migrations',name),'utf8');
const as=async(db,user)=>{await db.exec('reset role; set role authenticated');await db.query("select set_config('request.jwt.claim.sub',$1,false)",[user]);};
const rpc=async(db,name,args=[]) => (await db.query(`select public.${name}(${args.map((_,i)=>'$'+(i+1)).join(',')}) result`,args)).rows[0].result;
const apply=(db,request,version,action,item,x,y,actor,couple)=>rpc(db,'cf_home_apply_bound',[request,version,action,item,x,y,actor,couple]);
async function setup(db){
 await db.exec(`create role anon; create role authenticated; create role service_role;
 create schema auth; create table auth.users(id uuid primary key);
 create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
 grant usage on schema auth to authenticated; grant execute on function auth.uid() to authenticated;`);
 for(const name of ['202612020002_couple_membership.sql','202612020003_shared_home.sql','202612020004_home_grants.sql','202612020005_home_static_terrain.sql','202612020006_home_footprints.sql','202612020007_home_bound_requests.sql']) await db.exec(sql(name));
}

test('bound requests enforce actor and current relationship, preserve idempotency and rollback',async()=>{
 const db=new PGlite();try{
  await setup(db);
  for(const n of [1,2,3]) await db.query('insert into auth.users values($1)',[id(n)]);
  await as(db,id(1));const couple=await rpc(db,'cf_create_couple');
  await as(db,id(2));const other=await rpc(db,'cf_create_couple');
  await db.exec('reset role');
  await db.query("insert into public.cf_home_furniture(id,couple_id,kind) values($1,$2,'bench'),($3,$4,'bench')",[id(11),couple,id(12),other]);
  await as(db,id(1));
  await assert.rejects(apply(db,id(20),0,'place',id(11),7,15,id(2),couple),/identity mismatch/);
  await assert.rejects(apply(db,id(20),0,'place',id(11),7,15,id(1),other),/relationship mismatch/);
  await assert.rejects(apply(db,id(20),0,'place',id(12),7,15,id(1),couple),/Furniture unavailable/);
  assert.equal((await rpc(db,'cf_home_snapshot')).version,0);
  const placed=await apply(db,id(20),0,'place',id(11),7,15,id(1),couple);
  assert.equal(placed.version,1);assert.equal(placed.actorId,id(1));assert.equal(placed.coupleId,couple);
  assert.deepEqual(await apply(db,id(20),0,'place',id(11),7,15,id(1),couple),placed);
  await assert.rejects(apply(db,id(20),0,'place',id(11),8,15,id(1),couple),/Request ID already used/);
  await assert.rejects(rpc(db,'cf_home_apply',[id(21),1,'move',id(11),9,15]),/permission denied/);
  await as(db,id(2));
  await assert.rejects(apply(db,id(20),0,'place',id(11),7,15,id(1),couple),/identity mismatch/);
  await assert.rejects(apply(db,id(22),0,'place',id(11),7,15,id(2),other),/Furniture unavailable/);
  assert.equal((await rpc(db,'cf_home_snapshot')).version,0);
  await db.exec('reset role');await db.query('delete from public.cf_couple_members where user_id=$1',[id(1)]);
  await as(db,id(1));await assert.rejects(apply(db,id(20),0,'place',id(11),7,15,id(1),couple),/relationship mismatch/);
  await db.exec('reset role');await db.query('insert into public.cf_couple_members(user_id,couple_id,slot) values($1,$2,2)',[id(1),other]);
  await as(db,id(1));await assert.rejects(apply(db,id(20),0,'place',id(11),7,15,id(1),couple),/relationship mismatch/);
  await assert.rejects(apply(db,id(23),0,'place',id(11),7,15,id(1),other),/Furniture unavailable/);
  assert.equal((await rpc(db,'cf_home_snapshot')).version,0);
  await db.exec('reset role');
  const state=(await db.query('select version from public.cf_home_versions where couple_id=$1',[couple])).rows[0];
  assert.equal(Number(state.version),1);
  assert.equal((await db.query('select count(*)::int count from public.cf_home_requests where couple_id=$1',[couple])).rows[0].count,1);
  await db.exec('set role anon');
  await assert.rejects(apply(db,id(24),0,'place',id(11),7,15,id(1),couple),/permission denied/);
 }finally{await db.close()}
});

test('bound pending client retries a committed operation after a lost response',async()=>{
 const db=new PGlite();try{
  await setup(db);await db.query('insert into auth.users values($1)',[id(1)]);await as(db,id(1));const couple=await rpc(db,'cf_create_couple');
  await db.exec('reset role');await db.query("insert into public.cf_home_furniture(id,couple_id,kind) values($1,$2,'bench')",[id(11),couple]);await as(db,id(1));
  let first=true;const client={auth:{async getUser(){return {data:{user:{id:id(1)}}}}},async rpc(name,args){
   assert.equal(name,'cf_home_apply_bound');const result=await apply(db,args.p_request_id,args.p_expected_version,args.p_action,args.p_item_id,args.p_x,args.p_y,args.p_expected_actor,args.p_expected_couple);
   if(first){first=false;return {error:{code:'PGRST000'}}}return {data:result};
  }};
  const {createSharedHomeClient}=await import('../game/shared-home-client.mjs');const {createSharedHomePending}=await import('../game/shared-home-pending.mjs');
  const map=new Map(),storage={getItem:key=>map.get(key)??null,setItem:(key,value)=>map.set(key,value),removeItem:key=>map.delete(key)};
  const locks={request:(_key,_options,fn)=>fn()},pending=createSharedHomePending({client,home:createSharedHomeClient({client}),storage,locks});
  const command={requestId:id(20),expectedVersion:0,action:'place',itemId:id(11),x:7,y:15};
  await assert.rejects(pending.submit(command,{coupleId:couple}),e=>e.code==='OUTCOME_UNKNOWN');assert.deepEqual(await pending.read(),command);
  const result=await pending.retry();assert.equal(result.result.version,1);assert.equal(result.pendingCleared,true);assert.equal(await pending.read(),null);
  assert.equal((await rpc(db,'cf_home_snapshot')).version,1);
  await db.exec('reset role');assert.equal((await db.query('select count(*)::int count from public.cf_home_requests')).rows[0].count,1);
 }finally{await db.close()}
});
