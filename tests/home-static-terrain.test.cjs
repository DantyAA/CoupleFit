const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const path=require('node:path');const {PGlite}=require('@electric-sql/pglite');
test('server static terrain matches its original domain and rejects local-only expanded ground',async()=>{
 const db=new PGlite();try{
  await db.exec(`create role anon;create role authenticated;create role service_role;create schema auth;create table auth.users(id uuid primary key);create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to authenticated;grant execute on function auth.uid() to authenticated;`);
  for(const name of ['202612020002_couple_membership.sql','202612020003_shared_home.sql','202612020005_home_static_terrain.sql'])await db.exec(fs.readFileSync(path.join(__dirname,'../supabase/migrations',name),'utf8'));
  const {canTill,tileAt,FARM_CELL}=await import('../game/farm-geometry.mjs');
  const {EXISTING_FARM_BOUNDS,PLANNED_FARM_BOUNDS}=await import('../game/world-expansion.mjs');
  // Shared-home authority still covers the original farm. Local expansion
  // cannot extend those permissions, including the old east/south edge margin.
  assert.deepEqual(EXISTING_FARM_BOUNDS,{x:0,y:0,width:2400,height:1800});
  const margin=FARM_CELL*Math.SQRT2/2,cols=Math.ceil(PLANNED_FARM_BOUNDS.width/FARM_CELL),rowsCount=Math.ceil(PLANNED_FARM_BOUNDS.height/FARM_CELL);
  const rows=(await db.query('select x,y,public.cf_home_static_tile_allowed(x,y) allowed from generate_series(0,$1::integer) x cross join generate_series(0,$2::integer) y',[cols-1,rowsCount-1])).rows;
  for(const {x,y,allowed} of rows){
   const tile=tileAt(x*FARM_CELL+FARM_CELL/2,y*FARM_CELL+FARM_CELL/2);
   const inOriginalGround=tile.x>=80+margin&&tile.x<=EXISTING_FARM_BOUNDS.width-80-margin&&tile.y>=680+margin&&tile.y<=EXISTING_FARM_BOUNDS.height-80-margin;
   assert.equal(allowed,inOriginalGround&&canTill(tile),`tile ${x},${y}`);
  }
  assert.equal(rows.length,cols*rowsCount);assert.equal(rows.filter(({x,y})=>x<50&&y<37).length,1850);
  for(const [x,y] of [[-1,3],[50,3],[3,37],[null,1],[48,15],[15,35],[60,20],[20,45]])assert.equal((await db.query('select public.cf_home_static_tile_allowed($1,$2) ok',[x,y])).rows[0].ok,false);
  for(const [x,y] of [[48,15],[15,35],[60,20],[20,45]])assert.equal(canTill(tileAt(x*48+24,y*48+24)),true,`local-only tile ${x},${y}`);
  const couple=(await db.query('insert into public.cf_couples default values returning id')).rows[0].id;
  const item=(await db.query("insert into public.cf_home_furniture(couple_id,kind) values($1,'bench') returning id",[couple])).rows[0].id;
  await assert.rejects(db.query('update public.cf_home_furniture set x=13,y=15 where id=$1',[item]),/available ground/);
  for(const [x,y] of [[48,15],[15,35],[60,20],[20,45]])await assert.rejects(db.query('update public.cf_home_furniture set x=$2,y=$3 where id=$1',[item,x,y]),/available ground|check constraint/);
  assert.deepEqual((await db.query('select x,y from public.cf_home_furniture where id=$1',[item])).rows[0],{x:null,y:null});
  await db.query('update public.cf_home_furniture set x=10,y=15 where id=$1',[item]);
  await db.query('update public.cf_home_furniture set x=null,y=null where id=$1',[item]);
 }finally{await db.close()}
});
test('terrain upgrade preserves old positions and idempotent requests while rejecting new invalid placements',async()=>{
 const db=new PGlite();const user='00000000-0000-4000-8000-000000000001',request='00000000-0000-4000-8000-000000000002',item='00000000-0000-4000-8000-000000000003';
 try{
  await db.exec(`create role anon;create role authenticated;create role service_role;create schema auth;create table auth.users(id uuid primary key);create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to authenticated;grant execute on function auth.uid() to authenticated;`);
  await db.query('insert into auth.users values($1)',[user]);
  for(const name of ['202612020002_couple_membership.sql','202612020003_shared_home.sql'])await db.exec(fs.readFileSync(path.join(__dirname,'../supabase/migrations',name),'utf8'));
  await db.exec('set role authenticated');await db.query("select set_config('request.jwt.claim.sub',$1,false)",[user]);const couple=(await db.query('select public.cf_create_couple() id')).rows[0].id;
  await db.exec('reset role');await db.query("insert into public.cf_home_furniture(id,couple_id,kind) values($1,$2,'bench')",[item,couple]);await db.exec('set role authenticated');
  const original=(await db.query("select public.cf_home_apply($1,0,'place',$2,13,15) result",[request,item])).rows[0].result;
  await db.exec('reset role');await db.exec(fs.readFileSync(path.join(__dirname,'../supabase/migrations/202612020005_home_static_terrain.sql'),'utf8'));await db.exec('set role authenticated');
  assert.deepEqual((await db.query("select public.cf_home_apply($1,0,'place',$2,13,15) result",[request,item])).rows[0].result,original);
  await db.query("select public.cf_home_apply('00000000-0000-4000-8000-000000000004',1,'remove',$1,null,null)",[item]);
  await assert.rejects(db.query("select public.cf_home_apply('00000000-0000-4000-8000-000000000005',2,'place',$1,13,15)",[item]),/available ground/);
  const snapshot=(await db.query('select public.cf_home_snapshot() result')).rows[0].result;assert.equal(snapshot.version,2);assert.equal(snapshot.items[0].x,null);
  assert.equal((await db.query("select public.cf_home_apply('00000000-0000-4000-8000-000000000006',2,'place',$1,10,15) result",[item])).rows[0].result.version,3);
 }finally{await db.close()}
});
test('trusted grants and static terrain work together in migration order',async()=>{
 const db=new PGlite();const user='00000000-0000-4000-8000-000000000011';try{
  await db.exec(`create role anon;create role authenticated;create role service_role;create schema auth;create table auth.users(id uuid primary key);create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to authenticated;grant execute on function auth.uid() to authenticated;`);
  await db.query('insert into auth.users values($1)',[user]);for(const name of ['202612020002_couple_membership.sql','202612020003_shared_home.sql','202612020004_home_grants.sql','202612020005_home_static_terrain.sql'])await db.exec(fs.readFileSync(path.join(__dirname,'../supabase/migrations',name),'utf8'));
  await db.exec('set role authenticated');await db.query("select set_config('request.jwt.claim.sub',$1,false)",[user]);const couple=(await db.query('select public.cf_create_couple() id')).rows[0].id;
  await db.exec('reset role; set role service_role');const grant=(await db.query("select public.cf_home_grant('00000000-0000-4000-8000-000000000012',$1,0,'bench',1) result",[couple])).rows[0].result;
  assert.equal(grant.version,1);assert.equal(grant.items.length,1);
  await db.exec('reset role; set role authenticated');const item=grant.items[0].id;
  await assert.rejects(db.query("select public.cf_home_apply('00000000-0000-4000-8000-000000000013',1,'place',$1,13,15)",[item]),/available ground/);
  assert.equal((await db.query("select public.cf_home_apply('00000000-0000-4000-8000-000000000014',1,'place',$1,10,15) result",[item])).rows[0].result.version,2);
 }finally{await db.close()}
});
