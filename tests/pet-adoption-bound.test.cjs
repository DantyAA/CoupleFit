const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');

test('adoption binds the authenticated member and rejects switched or anonymous accounts without writes',async()=>{
 const {PGlite}=await import('@electric-sql/pglite');const db=new PGlite();
 const a='00000000-0000-4000-8000-000000000001',b='00000000-0000-4000-8000-000000000002',outside='00000000-0000-4000-8000-000000000003';
 try{
  for(const file of ['tests/sql/fixture.sql','supabase/migrations/20261202123300_daily_credits.sql','supabase/migrations/20261202130000_pet_economy.sql','supabase/migrations/20261203100000_pet_adoption_bound.sql'])await db.exec(readFileSync(file,'utf8'));
  await db.exec(`set role authenticated; select set_config('request.jwt.claim.sub','${a}',false)`);
  await assert.rejects(db.query('select public.cf_adopt_game_pet_bound($1,$2)',[b,'1f431']),e=>e.code==='42501');
  await assert.rejects(db.query('select public.cf_adopt_game_pet_bound($1,$2)',[null,'1f431']),e=>e.code==='42501');
  let rows=await db.query('select count(*)::int as n from public.cf_game_pets');assert.equal(rows.rows[0].n,0);
  const adopted=(await db.query('select public.cf_adopt_game_pet_bound($1,$2) as result',[a,'1f431'])).rows[0].result;
  assert.equal(adopted.actor_id,a);assert.equal(adopted.pet.user_id,a);assert.equal(adopted.pet.species,'1f431');
  await db.query('select public.cf_adopt_game_pet_bound($1,$2)',[a,'1f431']);
  rows=await db.query('select count(*)::int as n from public.cf_game_pets');assert.equal(rows.rows[0].n,1);
  await db.exec(`select set_config('request.jwt.claim.sub','${b}',false)`);
  await assert.rejects(db.query('select public.cf_adopt_game_pet_bound($1,$2)',[a,'1f436']),e=>e.code==='42501');
  rows=await db.query('select count(*)::int as n from public.cf_game_pets');assert.equal(rows.rows[0].n,0);
  await db.exec(`select set_config('request.jwt.claim.sub','${outside}',false)`);
  await assert.rejects(db.query('select public.cf_adopt_game_pet_bound($1,$2)',[outside,'1f436']),e=>e.code==='42501');
  await db.exec("select set_config('request.jwt.claim.sub','',false); set role anon");
  await assert.rejects(db.query('select public.cf_adopt_game_pet_bound($1,$2)',[a,'1f436']),e=>e.code==='42501');
 }finally{await db.close()}
});
