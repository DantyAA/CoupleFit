const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
test('reward wrappers reject wrong accounts and preserve existing idempotence',async()=>{
 const {PGlite}=await import('@electric-sql/pglite');const db=new PGlite();
 const a='00000000-0000-4000-8000-000000000001',b='00000000-0000-4000-8000-000000000002';
 const files=['tests/sql/fixture.sql','supabase/migrations/20261202123300_daily_credits.sql','supabase/migrations/20261202130000_pet_economy.sql','supabase/migrations/20261202141000_care_milestones.sql','supabase/migrations/20261202150000_stage_reviews.sql','supabase/migrations/20261202162000_pet_profiles.sql','supabase/migrations/20261202184000_daily_goal_provenance.sql','supabase/migrations/20261203130000_pet_rewards_bound.sql'];
 try{
  for(const file of files)await db.exec(readFileSync(file,'utf8'));
  await db.exec(`set role authenticated; select set_config('request.jwt.claim.sub','${a}',false); select public.cf_adopt_game_pet('1f431')`);
  const queries=[['select public.cf_claim_pet_credit_bound($1,$2,$3,(now() at time zone \'UTC\')::date) as result',[b,'meal','1f431']],['select public.cf_claim_care_milestones_bound($1) as result',[b]],['select public.cf_redeem_care_keepsake_bound($1,$2) as result',[b,'1f431']]];
  for(const [sql,args] of queries)await assert.rejects(db.query(sql,args),e=>e.code==='42501');
  const creditSql=queries[0][0],creditArgs=[a,'meal','1f431'];
  const first=(await db.query(creditSql,creditArgs)).rows[0].result;assert.equal(first.actor_id,a);assert.equal(first.result.inserted,true);
  const repeat=(await db.query(creditSql,creditArgs)).rows[0].result;assert.equal(repeat.result.inserted,false);
  const milestones=(await db.query(queries[1][0],[a])).rows[0].result;assert.equal(milestones.actor_id,a);assert.equal(milestones.result.new_tokens,0);
  await assert.rejects(db.query(queries[2][0],[a,'1f431']),e=>e.code==='22023');
  await db.exec(`reset role; insert into public.cf_daily_credits(user_id,day,kind) select '${a}'::uuid,(now() at time zone 'UTC')::date-i,'rest' from generate_series(1,7) i; set role authenticated`);
  const award=(await db.query(queries[1][0],[a])).rows[0].result;assert.equal(award.result.new_tokens,1);
  const redeemed=(await db.query(queries[2][0],[a,'1f431'])).rows[0].result;assert.equal(redeemed.actor_id,a);assert.equal(redeemed.result.inserted,true);
  const again=(await db.query(queries[2][0],[a,'1f431'])).rows[0].result;assert.equal(again.result.inserted,false);
  await db.exec(`select set_config('request.jwt.claim.sub','${b}',false)`);
  for(const [sql,args] of [[queries[0][0],[a,'meal','1f431']],[queries[1][0],[a]],[queries[2][0],[a,'1f431']]])await assert.rejects(db.query(sql,args),e=>e.code==='42501');
  await db.exec("select set_config('request.jwt.claim.sub','',false); set role anon");
  for(const [sql,args] of queries)await assert.rejects(db.query(sql,args),e=>e.code==='42501');
 }finally{await db.close()}
});
