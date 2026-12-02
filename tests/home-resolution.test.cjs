const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const path=require('node:path');const {PGlite}=require('@electric-sql/pglite');
const id=n=>`00000000-0000-4000-8000-${String(n).padStart(12,'0')}`;
test('bound resolution prevents delayed writes and returns committed receipts',async()=>{
 const db=new PGlite();try{
 await db.exec(`create role anon;create role authenticated;create role service_role;create schema auth;create table auth.users(id uuid primary key);create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to authenticated;grant execute on function auth.uid() to authenticated;`);
 for(const f of ['202612020002_couple_membership.sql','202612020003_shared_home.sql','202612020004_home_grants.sql','202612020005_home_static_terrain.sql','202612020006_home_footprints.sql','202612020007_home_bound_requests.sql','202612020008_home_bound_snapshot.sql','202612020009_home_request_resolution.sql'])await db.exec(fs.readFileSync(path.join(__dirname,'../supabase/migrations',f),'utf8'));
 for(const n of [1,2])await db.query('insert into auth.users values($1)',[id(n)]);
 const as=async user=>{await db.exec('reset role;set role authenticated');await db.query("select set_config('request.jwt.claim.sub',$1,false)",[user])};
 const rpc=async(name,args=[])=>(await db.query(`select public.${name}(${args.map((_,i)=>'$'+(i+1)).join(',')}) as result`,args)).rows[0].result;
 await as(id(1));const couple=await rpc('cf_create_couple');const invite=await rpc('cf_create_couple_invite');await as(id(2));await rpc('cf_join_couple',[invite]);
 await db.exec('reset role');await db.query("insert into public.cf_home_furniture(id,couple_id,kind) values($1,$2,'bench')",[id(11),couple]);await as(id(1));
 await db.exec('begin isolation level repeatable read');
 await assert.rejects(rpc('cf_home_resolve_bound',[id(19),0,'place',id(11),7,15,id(1),couple]),/Unsupported transaction isolation/);await db.exec('rollback');
 const cancel=[id(20),0,'place',id(11),7,15,id(1),couple];
 assert.equal((await rpc('cf_home_resolve_bound',cancel)).status,'cancelled');assert.equal((await rpc('cf_home_resolve_bound',cancel)).status,'cancelled');
 await assert.rejects(rpc('cf_home_apply_bound',cancel),/Request cancelled/);
 await assert.rejects(rpc('cf_home_resolve_bound',[...cancel.slice(0,4),8,...cancel.slice(5)]),/Request ID already used/);
 const command=[id(21),0,'place',id(11),7,15,id(1),couple];const receipt=await rpc('cf_home_apply_bound',command);
 const resolved=await rpc('cf_home_resolve_bound',command);assert.equal(resolved.status,'committed');assert.equal(resolved.result.version,receipt.version);assert.deepEqual(resolved.result.item,receipt.item);
 await as(id(1));
 const {createSharedHomeClient}=await import('../game/shared-home-client.mjs');const {createSharedHomePending}=await import('../game/shared-home-pending.mjs');
 const store=new Map(),storage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)};
 const client={auth:{async getUser(){return {data:{user:{id:id(1)}}}}},async rpc(name,p){try{const result=await rpc(name,[p.p_request_id,p.p_expected_version,p.p_action,p.p_item_id,p.p_x,p.p_y,p.p_expected_actor,p.p_expected_couple]);if(name==='cf_home_apply_bound')return {error:{code:'PGRST000'}};return {data:result}}catch(e){return {error:{code:e.code}}}}};
 const home=createSharedHomeClient({client});const pending=createSharedHomePending({storage,client,home,locks:{request:(_n,_o,fn)=>fn()}});
 const move={requestId:id(22),expectedVersion:1,action:'move',itemId:id(11),x:8,y:15};
 await assert.rejects(pending.submit(move,{coupleId:couple}),e=>e.code==='OUTCOME_UNKNOWN');
 const final=await pending.resolve();assert.equal(final.result.status,'committed');assert.equal(final.result.result.version,2);assert.equal(final.pendingCleared,true);assert.equal(await pending.read(),null);
 await as(id(2));await assert.rejects(rpc('cf_home_resolve_bound',command),/identity mismatch/);
 await assert.rejects(rpc('cf_home_resolve_bound',[...command.slice(0,6),id(2),couple]),/Request ID already used/);
 await assert.rejects(db.query('select * from public.cf_home_request_cancellations'),/permission denied/);
 await db.exec('reset role;set role anon');await assert.rejects(rpc('cf_home_resolve_bound',command),/permission denied/);
 }finally{await db.close()}
});
