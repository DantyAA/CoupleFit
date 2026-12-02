const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {PGlite} = require('@electric-sql/pglite');

test('shared furniture enforces identity, versioning, inventory and idempotency', async t => {
 const db = new PGlite();
 const id = n => `00000000-0000-0000-0000-${String(n).padStart(12,'0')}`;
 const users=[id(1),id(2),id(3),id(4)];
 const as=async user=>{await db.exec('reset role; set role authenticated');await db.query("select set_config('request.jwt.claim.sub',$1,false)",[user||'']);};
 const rpc=async(name,args=[]) => (await db.query(`select public.${name}(${args.map((_,i)=>'$'+(i+1)).join(',')}) result`,args)).rows[0].result;
 const apply=(request,version,action,item,x=null,y=null)=>rpc('cf_home_apply',[request,version,action,item,x,y]);
 let couple,other, bench=id(101),lamp=id(102),foreign=id(103);
 try {
  await db.exec(`create role anon; create role authenticated; create role service_role;
   create schema auth; create table auth.users(id uuid primary key);
   create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
   grant usage on schema auth to authenticated; grant execute on function auth.uid() to authenticated;`);
  for(const user of users) await db.query('insert into auth.users values($1)',[user]);
  for(const migration of ['202612020001_resource_ledger.sql','202612020002_couple_membership.sql','202612020003_shared_home.sql'])
    await db.exec(fs.readFileSync(path.join(__dirname,'../supabase/migrations',migration),'utf8'));
  await as(users[0]); couple=await rpc('cf_create_couple'); const token=await rpc('cf_create_couple_invite');
  await as(users[1]); await rpc('cf_join_couple',[token]);
  await as(users[2]); other=await rpc('cf_create_couple');
  await db.exec('reset role');
  await db.query('insert into public.cf_home_furniture(id,couple_id,kind) values($1,$2,$3),($4,$2,$5),($6,$7,$3)',[bench,couple,'bench',lamp,'lantern',foreign,other]);
  await t.test('members see only their own trusted inventory',async()=>{
   for(const user of users.slice(0,2)){
    await as(user); const s=await rpc('cf_home_snapshot');
    assert.equal(s.version,0); assert.deepEqual(s.items.map(x=>x.id),[bench,lamp]);
    assert(s.items.every(x=>x.x===null&&x.y===null));
    assert.equal((await db.query('select * from public.cf_home_furniture')).rows.length,2);
   }
   await as(users[2]);assert.deepEqual((await rpc('cf_home_snapshot')).items.map(x=>x.id),[foreign]);
   await as(users[3]);await assert.rejects(rpc('cf_home_snapshot'),/Couple membership required/);
  });
  await t.test('place, retry, conflict, move, remove',async()=>{
   await as(users[0]);const first=await apply(id(201),0,'place',bench,5,20);
   assert.equal(first.version,1);assert.equal(first.item.x,5);
   assert.deepEqual(await apply(id(201),0,'place',bench,5,20),first);
   await assert.rejects(apply(id(201),0,'place',bench,6,20),/Request ID already used/);
   await as(users[1]);await assert.rejects(apply(id(201),0,'place',bench,5,20),/Request ID already used/);
   await assert.rejects(apply(id(202),0,'place',lamp,6,20),e=>e.code==='40001');
   await assert.rejects(apply(id(203),1,'place',lamp,5,20),/Tile occupied/);
   assert.equal((await apply(id(204),1,'move',bench,6,20)).version,2);
   assert.equal((await apply(id(205),2,'place',lamp,5,20)).version,3);
   const removed=await apply(id(206),3,'remove',bench);assert.equal(removed.version,4);assert.equal(removed.item.x,null);
   assert.equal((await rpc('cf_home_snapshot')).items.find(x=>x.id===bench).y,null);
   assert.deepEqual(await apply(id(206),3,'remove',bench),removed);
  });
  await t.test('invalid and foreign requests cannot affect state',async()=>{
   await as(users[0]);const before=await rpc('cf_home_snapshot');
   for(const p of [[id(210),4,'place',foreign,1,1],[id(211),4,'place',id(999),1,1],
    [id(212),4,'place',bench,-1,1],[id(213),4,'place',bench,50,1],[id(214),4,'place',bench,1,37],
    [id(215),4,'place',bench,null,1],[id(216),4,'remove',bench,1,1],
    [id(217),4,'move',bench,1,1],[id(218),4,'create',bench,1,1],[null,4,'place',bench,1,1]])
     await assert.rejects(apply(...p));
   assert.deepEqual(await rpc('cf_home_snapshot'),before);
   await assert.rejects(db.exec("insert into public.cf_home_furniture(couple_id,kind) select id,'bench' from public.cf_couples"),/permission denied/);
   await assert.rejects(db.exec('update public.cf_home_furniture set x=0,y=0'),/permission denied/);
   await assert.rejects(db.exec('delete from public.cf_home_furniture'),/permission denied/);
   await assert.rejects(db.exec('select * from public.cf_home_requests'),/permission denied/);
   await assert.rejects(db.exec('update public.cf_home_versions set version=0'),/permission denied/);
  });
  await t.test('client adapter and SQL agree on snapshot and retry contract',async()=>{
   await as(users[0]);const {createSharedHomeClient}=await import('../game/shared-home-client.mjs');
   const client={auth:{async getUser(){return {data:{user:{id:users[0]}}}}},async rpc(name,p){
    try{const args=name==='cf_home_apply'?[p.p_request_id,p.p_expected_version,p.p_action,p.p_item_id,p.p_x,p.p_y]:[];return {data:await rpc(name,args),error:null}}
    catch(error){return {data:null,error:{code:error.code}}}
   }};const home=createSharedHomeClient({client});const before=await home.read();assert.equal(before.version,4);
   const command={requestId:id(250),expectedVersion:4,action:'place',itemId:bench,x:9,y:20};
   const result=await home.apply(command);assert.equal(result.version,5);assert.deepEqual(await home.apply(command),result);
   const after=await home.read();assert.equal(after.version,5);assert.equal(after.items.find(x=>x.id===bench).x,9);
  });
  await t.test('database constraints and version ceiling',async()=>{
   await db.exec('reset role');
   await assert.rejects(db.query('insert into public.cf_home_furniture(couple_id,kind) values($1,$2)',[couple,'unapproved']),/check constraint/);
   await assert.rejects(db.query('insert into public.cf_home_furniture(couple_id,kind,x,y) values($1,$2,1,null)',[couple,'bench']),/check constraint/);
   await db.query('update public.cf_home_versions set version=9007199254740991 where couple_id=$1',[couple]);
   await as(users[0]);assert.equal((await rpc('cf_home_snapshot')).version,Number.MAX_SAFE_INTEGER);
   await assert.rejects(apply(id(220),Number.MAX_SAFE_INTEGER,'place',bench,1,1),/Version limit/);
   await assert.rejects(apply(id(221),'9007199254740992','place',bench,1,1),/Invalid request/);
  });
  await t.test('service role cannot provision furniture without an administrator',async()=>{
   await db.exec('reset role; set role service_role');
   await assert.rejects(db.query('insert into public.cf_home_furniture(couple_id,kind) values($1,$2)',[couple,'bench']),/permission denied/);
  });
  await t.test('anonymous and empty identities are rejected',async()=>{
   await as(null);await assert.rejects(rpc('cf_home_snapshot'),/Authentication required/);
   await assert.rejects(apply(id(222),0,'place',bench,1,1),/Authentication required/);
   await db.exec('reset role; set role anon');await assert.rejects(rpc('cf_home_snapshot'),/permission denied/);
   await assert.rejects(apply(id(223),0,'place',bench,1,1),/permission denied/);
  });
 }finally{await db.close();}
});
