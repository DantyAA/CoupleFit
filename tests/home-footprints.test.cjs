const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {PGlite}=require('@electric-sql/pglite');
const id=n=>`00000000-0000-4000-8000-${String(n).padStart(12,'0')}`;
const sql=name=>fs.readFileSync(path.join(__dirname,'../supabase/migrations',name),'utf8');
async function setup(db){
 await db.exec(`create role anon; create role authenticated; create role service_role;
 create schema auth; create table auth.users(id uuid primary key);
 create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
 grant usage on schema auth to authenticated; grant execute on function auth.uid() to authenticated;`);
 for(const name of ['202612020002_couple_membership.sql','202612020003_shared_home.sql','202612020004_home_grants.sql','202612020005_home_static_terrain.sql']) await db.exec(sql(name));
}
const as=async(db,user)=>{await db.exec('reset role; set role authenticated');await db.query("select set_config('request.jwt.claim.sub',$1,false)",[user]);};
const rpc=async(db,name,args=[]) => (await db.query(`select public.${name}(${args.map((_,i)=>'$'+(i+1)).join(',')}) result`,args)).rows[0].result;
const apply=(db,req,version,action,item,x=null,y=null)=>rpc(db,'cf_home_apply',[req,version,action,item,x,y]);

test('SQL footprint rectangles agree with local geometry for all furniture combinations',async()=>{
 const db=new PGlite();try{
  await setup(db);await db.exec(sql('202612020006_home_footprints.sql'));
  const {FURNITURE_FOOTPRINTS}=await import('../game/furniture-collision.mjs');
  for(const [a,fa] of Object.entries(FURNITURE_FOOTPRINTS)) for(const [b,fb] of Object.entries(FURNITURE_FOOTPRINTS)){
   for(let dx=-2;dx<=2;dx++) for(let dy=-2;dy<=2;dy++){
    const expected=Math.abs(dx*48)*2<=fa.width+fb.width && Math.abs(dy*48)*2<=fa.height+fb.height;
    const actual=(await db.query('select public.cf_home_footprints_overlap($1,10,15,$2,$3,$4) overlap',[a,b,10+dx,15+dy])).rows[0].overlap;
    assert.equal(actual,expected,`${a}/${b} ${dx},${dy}`);
   }
   // No current catalog pair can touch exactly at the 48px grid spacing.
   assert.notEqual((fa.width+fb.width)%96,0);
   assert.notEqual((fa.height+fb.height)%96,0);
  }
  assert.equal((await db.query("select public.cf_home_footprints_overlap('bench',null,null,'bench',10,15) overlap")).rows[0].overlap,false);
 }finally{await db.close()}
});

test('upgrade preserves legacy overlaps; new placement is isolated, versioned and retryable',async()=>{
 const db=new PGlite();try{
  await setup(db);for(const n of [1,2,3])await db.query('insert into auth.users values($1)',[id(n)]);
  await as(db,id(1));const couple=await rpc(db,'cf_create_couple');
  await as(db,id(2));const other=await rpc(db,'cf_create_couple');
  await db.exec('reset role');
  await db.query("insert into public.cf_home_furniture(id,couple_id,kind) values($1,$2,'bench'),($3,$2,'bench'),($4,$2,'lantern'),($5,$6,'bench')",[id(11),couple,id(12),id(13),id(14),other]);
  await as(db,id(1));const old=await apply(db,id(21),0,'place',id(11),7,15);
  await apply(db,id(22),1,'place',id(12),8,15); // old distinct-tile overlap
  await db.exec('reset role');await db.exec(sql('202612020006_home_footprints.sql'));
  await as(db,id(1));let s=await rpc(db,'cf_home_snapshot');assert.equal(s.version,2);assert.equal(s.items.filter(i=>i.x!==null).length,2);
  assert.deepEqual(await apply(db,id(21),0,'place',id(11),7,15),old);
  await assert.rejects(apply(db,id(23),2,'place',id(13),7,15),/Tile occupied/);
  await assert.rejects(apply(db,id(24),2,'move',id(11),9,15),/footprint overlaps/);
  assert.equal((await rpc(db,'cf_home_snapshot')).version,2);
  assert.equal((await apply(db,id(25),2,'move',id(12),11,15)).version,3);
  // A narrow lantern may occupy an adjacent tile; two benches cannot.
  assert.equal((await apply(db,id(26),3,'place',id(13),8,15)).version,4);
  await assert.rejects(apply(db,id(27),4,'move',id(12),7,15),/Tile occupied/);
  assert.equal((await apply(db,id(28),4,'remove',id(11))).version,5);
  await as(db,id(2));assert.equal((await apply(db,id(29),0,'place',id(14),11,15)).version,1);
  await as(db,id(3));await assert.rejects(apply(db,id(30),0,'move',id(14),12,15),/Couple membership required/);
  await as(db,id(1));s=await rpc(db,'cf_home_snapshot');assert.equal(s.version,5);assert.equal(s.items.length,3);
  await assert.rejects(db.query("select public.cf_home_footprints_overlap('bench',1,1,'bench',1,1)"),/permission denied/);
 }finally{await db.close()}
});
