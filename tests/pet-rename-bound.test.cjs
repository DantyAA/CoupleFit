const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');

test('pet rename binds the account and preserves concurrent edits',async()=>{
 const {PGlite}=await import('@electric-sql/pglite');const db=new PGlite();
 const a='00000000-0000-4000-8000-000000000001',b='00000000-0000-4000-8000-000000000002';
 try{
  for(const file of ['tests/sql/fixture.sql','supabase/migrations/20261202123300_daily_credits.sql','supabase/migrations/20261202130000_pet_economy.sql','supabase/migrations/20261202141000_care_milestones.sql','supabase/migrations/20261202150000_stage_reviews.sql','supabase/migrations/20261202162000_pet_profiles.sql','supabase/migrations/20261203120000_pet_rename_bound.sql'])await db.exec(readFileSync(file,'utf8'));
  await db.exec(`set role authenticated; select set_config('request.jwt.claim.sub','${a}',false); select public.cf_adopt_game_pet('1f431')`);
  await assert.rejects(db.query('select public.cf_rename_game_pet_bound($1,$2,$3,$4)',[b,'1f431','误写',0]),e=>e.code==='42501');
  const query='select public.cf_rename_game_pet_bound($1,$2,$3,$4) as result';
  const changed=(await db.query(query,[a,'1f431','团团',0])).rows[0].result;
  assert.equal(changed.actor_id,a);assert.deepEqual(changed.pet,{species:'1f431',display_name:'团团',profile_revision:1});
  await assert.rejects(db.query(query,[a,'1f431','旧设备',0]),e=>e.code==='40001');
  const replay=(await db.query(query,[a,'1f431','团团',0])).rows[0].result;
  assert.equal(replay.pet.profile_revision,1);
  await db.exec(`select set_config('request.jwt.claim.sub','${b}',false); select public.cf_adopt_game_pet('1f431')`);
  await assert.rejects(db.query(query,[a,'1f431','跨账号',1]),e=>e.code==='42501');
  const other=(await db.query(query,[b,'1f431','另一只',0])).rows[0].result;
  assert.equal(other.pet.display_name,'另一只');
  await db.exec(`select set_config('request.jwt.claim.sub','${a}',false)`);
  const rows=await db.query('select display_name,profile_revision from public.cf_game_pets');
  assert.deepEqual(rows.rows,[{display_name:'团团',profile_revision:1}]);
  await db.exec("select set_config('request.jwt.claim.sub','',false); set role anon");
  await assert.rejects(db.query(query,[a,'1f431','匿名',1]),e=>e.code==='42501');
 }finally{await db.close()}
});
