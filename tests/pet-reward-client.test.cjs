const {test}=require('node:test');
const assert=require('node:assert/strict');
const A='11111111-1111-4111-8111-111111111111',B='22222222-2222-4222-8222-222222222222';
const day='2026-12-03';
const credit=(overrides={})=>({inserted:true,event:{user_id:A,day,kind:'meal',slot:'meal',coins:1,food:1,xp:2},assignment:{user_id:A,day,slot:'meal',species:'1f431'},...overrides});
async function setup({data,error,users=[A,A],throwRpc=false}={}){
 const {createPetRewardClient}=await import('../game/pet-reward-client.mjs');let calls=[];
 const client={auth:{getUser:async()=>({data:{user:{id:users.shift()}}})},rpc:async(name,args)=>{calls.push({name,args});if(throwRpc)throw Error('network');return {data,error}}};
 return {api:createPetRewardClient({client}),calls};
}
const request={expectedUserId:A,kind:'meal',pet:'1f431',day};
const code=(value)=>error=>{assert.equal(error.code,value);return true};
test('bound credit validates and preserves actual assignment on replay',async()=>{
 const {api,calls}=await setup({data:{actor_id:A,result:credit()}});
 assert.deepEqual(await api.claimCredit(request),{inserted:true,kind:'meal',day,slot:'meal',pet:'1f431',coins:1,food:1,xp:2,requestedPet:'1f431'});
 assert.deepEqual(calls,[{name:'cf_claim_pet_credit_bound',args:{p_expected_actor:A,p_kind:'meal',p_species:'1f431',p_day:day}}]);
 const second=await setup({data:{actor_id:A,result:credit({inserted:false,assignment:{user_id:A,day,slot:'meal',species:'1f430'}})}});
 assert.equal((await second.api.claimCredit(request)).pet,'1f430');
});
test('movement and rest share one replay slot',async()=>{
 const result=credit({inserted:false,event:{user_id:A,day,kind:'rest',slot:'activity',coins:1,food:0,xp:2},assignment:{user_id:A,day,slot:'activity',species:'1f430'}});
 const {api}=await setup({data:{actor_id:A,result}});
 assert.equal((await api.claimCredit({...request,kind:'movement'})).kind,'rest');
});
test('milestones and keepsake use bound calls and verify semantics',async()=>{
 let {api,calls}=await setup({data:{actor_id:A,result:{care_days:15,new_tokens:1,earned_tiers:2}}});
 assert.deepEqual(await api.claimMilestones({expectedUserId:A}),{careDays:15,newTokens:1,earnedTiers:2});assert.equal(calls[0].name,'cf_claim_care_milestones_bound');
 ({api,calls}=await setup({data:{actor_id:A,result:{inserted:false,species:'1f431',keepsake:true}}}));
 assert.deepEqual(await api.redeemKeepsake({expectedUserId:A,pet:'1f431'}),{inserted:false,pet:'1f431',keepsake:true});
 assert.deepEqual(calls[0].args,{p_expected_actor:A,p_species:'1f431'});
});
test('rejects invalid requests before network calls',async()=>{
 const {api,calls}=await setup();
 for(const bad of [{...request,day:'2026-02-30'},{...request,kind:'starve'},{...request,pet:'cat'}])assert.throws(()=>api.claimCredit(bad),code('INVALID_REQUEST'));
 await assert.rejects(api.claimMilestones({expectedUserId:'bad'}),code('INVALID_REQUEST'));assert.equal(calls.length,0);
});
test('account changes before or after dispatch are rejected',async()=>{
 let t=await setup({users:[B]});await assert.rejects(t.api.claimCredit(request),code('ACCOUNT_CHANGED'));assert.equal(t.calls.length,0);
 t=await setup({users:[A,B],data:{actor_id:A,result:credit()}});await assert.rejects(t.api.claimCredit(request),code('ACCOUNT_CHANGED'));assert.equal(t.calls.length,1);
});
test('rejects forged or inconsistent response fields',async()=>{
 const invalid=[{actor_id:B,result:credit()},{actor_id:A,result:credit({event:{...credit().event,user_id:B}})},{actor_id:A,result:credit({event:{...credit().event,coins:99}})},{actor_id:A,result:credit({assignment:{...credit().assignment,day:'2026-12-04'}})},{actor_id:A,result:credit({event:{...credit().event,kind:'sleep'}})}];
 for(const data of invalid){const {api}=await setup({data});await assert.rejects(api.claimCredit(request),code('INVALID_RESPONSE'))}
 for(const result of [{care_days:15,new_tokens:3,earned_tiers:2},{care_days:15,new_tokens:0,earned_tiers:3}]){const {api}=await setup({data:{actor_id:A,result}});await assert.rejects(api.claimMilestones({expectedUserId:A}),code('INVALID_RESPONSE'))}
 const {api}=await setup({data:{actor_id:A,result:{inserted:true,species:'1f430',keepsake:true}}});await assert.rejects(api.redeemKeepsake({expectedUserId:A,pet:'1f431'}),code('INVALID_RESPONSE'));
});
test('network failure or server error after dispatch is an unknown outcome',async()=>{
 for(const opts of [{throwRpc:true},{error:{code:'42501'}}]){const {api}=await setup(opts);await assert.rejects(api.claimCredit(request),code('OUTCOME_UNKNOWN'))}
});
