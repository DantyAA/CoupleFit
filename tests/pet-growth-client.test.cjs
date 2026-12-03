const {test}=require('node:test');const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const user='00000000-0000-4000-8000-000000000001',other='00000000-0000-4000-8000-000000000002';
const good={schema_version:1,server_day:'2026-12-03',coins:1,food:0,care:{care_days:0,tokens:0,earned:0,spent:0,keepsakes:[]},pets:[{species:'1f431',xp:2,scarf:false,trip_day:null,display_name:'团团',profile_revision:1,adopted_at:'2026-12-01T00:00:00Z',level:1,life_stage:'young',skills:['basic_care'],keepsake:false}]};
const api=(data=good)=>({auth:{getUser:async()=>({data:{user:{id:user}}})},rpc:async()=>({data:{actor_id:user,snapshot:data}})});
test('validates a read-only snapshot and never accepts local balances',async()=>{
 const {createPetGrowthClient}=await import('../game/pet-growth-client.mjs');let calls=[];const client=api();client.rpc=async(name,args)=>{calls.push({name,args});return {data:{actor_id:user,snapshot:good}}};
 const result=await createPetGrowthClient({client}).read({expectedUserId:user});
 assert.equal(result.userId,user);assert.equal(result.pets[0].name,'团团');assert.equal(result.pets[0].xp,2);assert.deepEqual(calls,[{name:'cf_game_snapshot_bound',args:{p_expected_actor:user}}]);
});
test('refuses changed or unverifiable accounts and malformed snapshots',async()=>{
 const {createPetGrowthClient}=await import('../game/pet-growth-client.mjs');
 await assert.rejects(createPetGrowthClient({client:api()}).read({expectedUserId:other}),{code:'ACCOUNT_CHANGED'});
 let calls=0;const changing=api();changing.auth.getUser=async()=>({data:{user:{id:++calls===1?user:other}}});await assert.rejects(createPetGrowthClient({client:changing}).read({expectedUserId:user}),{code:'ACCOUNT_CHANGED'});
 for(const mutate of [x=>x.schema_version=2,x=>x.coins=-1,x=>x.pets[0].level=9,x=>x.care.tokens=1,x=>x.pets.push(x.pets[0]),x=>x.pets[0].skills.push('travel')]){const bad=structuredClone(good);mutate(bad);await assert.rejects(createPetGrowthClient({client:api(bad)}).read({expectedUserId:user}),{code:'INVALID_RESPONSE'})}
 const wrongActor=api();wrongActor.rpc=async()=>({data:{actor_id:other,snapshot:good}});await assert.rejects(createPetGrowthClient({client:wrongActor}).read({expectedUserId:user}),{code:'INVALID_RESPONSE'});
 const unavailable=api();unavailable.rpc=async()=>({error:{code:'PGRST202'}});await assert.rejects(createPetGrowthClient({client:unavailable}).read({expectedUserId:user}),{code:'UNAVAILABLE'});
});
test('daily status is optional and rejects inconsistent or duplicate entries without inventing results',async()=>{
 const {createPetGrowthClient}=await import('../game/pet-growth-client.mjs');
 const read=async value=>createPetGrowthClient({client:api(value)}).read({expectedUserId:user});
 const old=await read(good);assert.equal(old.dailyCredits,null);assert.equal(old.care.available,null);
 const data=structuredClone(good);data.daily_credits=[{slot:'activity',kind:'rest',species:'1f431'},{slot:'meal',kind:'meal',species:null}];data.care_available=0;
 const current=await read(data);assert.deepEqual(current.dailyCredits,data.daily_credits);assert.equal(current.care.available,0);
 data.daily_credits.push({slot:'activity',kind:'movement',species:'1f431'});data.care_available=1;
 const invalid=await read(data);assert.equal(invalid.dailyCredits,null);assert.equal(invalid.care.available,null);
});
test('stage goals remain optional and invalid metadata cannot enable stage writes',async()=>{
 const {createPetGrowthClient}=await import('../game/pet-growth-client.mjs');
 const read=value=>createPetGrowthClient({client:api(value)}).read({expectedUserId:user});
 assert.equal((await read(good)).stageGoal,null);
 const value=structuredClone(good);
 value.stage_goal={stage_start:'2026-12-02',stage_end:'2026-12-15',version:0,mode:'recover',target:5};
 assert.deepEqual((await read(value)).stageGoal,value.stage_goal);
 for(const change of [g=>g.stage_start='2026-12-03',g=>g.stage_end='2026-12-16',g=>g.mode='invalid',g=>g.target=15,g=>g.version=-1]){
  const bad=structuredClone(value);change(bad.stage_goal);
  const result=await read(bad);assert.equal(result.stageGoal,null);assert.equal(result.coins,good.coins);
 }
 value.server_day='2026-12-16';assert.equal((await read(value)).stageGoal,null);
});
test('reads real isolated SQL snapshot with member isolation',async()=>{
 const {PGlite}=await import('@electric-sql/pglite');const {createPetGrowthClient}=await import('../game/pet-growth-client.mjs');const db=new PGlite();
 try{
  for(const path of ['tests/sql/fixture.sql','supabase/migrations/20261202123300_daily_credits.sql','supabase/migrations/20261202130000_pet_economy.sql','supabase/migrations/20261202141000_care_milestones.sql','supabase/migrations/20261202150000_stage_reviews.sql','supabase/migrations/20261202162000_pet_profiles.sql','supabase/migrations/20261202170000_pet_snapshot_bound.sql','supabase/migrations/20261202184000_daily_goal_provenance.sql','supabase/migrations/20261202235000_daily_status.sql'])await db.exec(readFileSync(path,'utf8'));
  await db.exec(`set role authenticated; select set_config('request.jwt.claim.sub','${user}',false); select public.cf_adopt_game_pet('1f431'); select public.cf_claim_pet_credit('rest','1f431',(now() at time zone 'UTC')::date);`);
  let actor=user;const client={auth:{getUser:async()=>({data:{user:{id:actor}}})},rpc:async(_name,args)=>({data:(await db.query('select public.cf_game_snapshot_bound($1::uuid) as snapshot',[args.p_expected_actor])).rows[0].snapshot})};
  await assert.rejects(db.query('select public.cf_game_snapshot_bound($1::uuid)',[other]),e=>e.code==='42501');
  await assert.rejects(db.query('select public.cf_game_snapshot_bound(null::uuid)'),e=>e.code==='42501');
  const result=await createPetGrowthClient({client}).read({expectedUserId:user});assert.equal(result.coins,1);assert.equal(result.pets[0].species,'1f431');assert.equal(result.pets[0].xp,2);assert.deepEqual(result.dailyCredits,[{slot:'activity',kind:'rest',species:'1f431'}]);assert.equal(result.care.available,0);
  await db.exec(`select set_config('request.jwt.claim.sub','${other}',false)`);actor=other;
  const second=await createPetGrowthClient({client}).read({expectedUserId:other});assert.equal(second.coins,0);assert.deepEqual(second.pets,[]);assert.deepEqual(second.dailyCredits,[]);
 }finally{await db.close()}
});
