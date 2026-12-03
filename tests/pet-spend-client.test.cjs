const {test}=require('node:test');
const assert=require('node:assert/strict');
const A='11111111-1111-4111-8111-111111111111',B='22222222-2222-4222-8222-222222222222',R='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',day='2026-12-03';
const input={expectedUserId:A,requestId:R,pet:'1f431',item:'scarf',day};
const receipt=(item='scarf')=>({inserted:true,spend:{user_id:A,request_id:R,species:'1f431',item,day,coins:item==='scarf'?3:2,food:0}});
async function setup({data,users=[A,A],error,throws=false}={}){
 const {createPetRewardClient}=await import('../game/pet-reward-client.mjs');const calls=[];
 const client={auth:{getUser:async()=>({data:{user:{id:users.shift()}}})},rpc:async(name,args)=>{calls.push({name,args});if(throws)throw Error('offline');return {data,error}}};
 return {api:createPetRewardClient({client}),calls};
}
const code=value=>e=>{assert.equal(e.code,value);return true};
test('bound purchases validate receipts and allow idempotent replay',async()=>{
 for(const item of ['scarf','trip'])for(const inserted of [true,false]){
  const result={...receipt(item),inserted};const {api,calls}=await setup({data:{actor_id:A,result}});
  assert.deepEqual(await api.spendItem({...input,item}),{inserted,requestId:R,pet:'1f431',item,day,coins:item==='scarf'?3:2,food:0});
  assert.deepEqual(calls,[{name:'cf_spend_game_resource_bound',args:{p_expected_actor:A,p_request:R,p_species:'1f431',p_item:item,p_day:day}}]);
 }
});
test('rejects unsupported repeatable purchases and malformed requests before dispatch',async()=>{
 const {api,calls}=await setup();
 for(const change of [{item:'treat'},{requestId:'bad'},{pet:'cat'},{day:'2026-02-30'}])assert.throws(()=>api.spendItem({...input,...change}),code('INVALID_REQUEST'));
 await assert.rejects(api.spendItem({...input,expectedUserId:'bad'}),code('INVALID_REQUEST'));
 assert.equal(calls.length,0);
});
test('account changes before or after dispatch do not confirm a purchase',async()=>{
 let t=await setup({users:[B]});await assert.rejects(t.api.spendItem(input),code('ACCOUNT_CHANGED'));assert.equal(t.calls.length,0);
 t=await setup({users:[A,B],data:{actor_id:A,result:receipt()}});await assert.rejects(t.api.spendItem(input),code('ACCOUNT_CHANGED'));assert.equal(t.calls.length,1);
});
test('rejects inconsistent actor, request, pet, item, date and cost',async()=>{
 const changes=[{user_id:B},{request_id:B},{species:'1f430'},{item:'trip'},{day:'2026-12-04'},{coins:2},{food:1}];
 for(const change of changes){const r=receipt();Object.assign(r.spend,change);const {api}=await setup({data:{actor_id:A,result:r}});await assert.rejects(api.spendItem(input),code('INVALID_RESPONSE'))}
 for(const data of [{actor_id:B,result:receipt()},{actor_id:A,result:{...receipt(),inserted:'true'}}]){const {api}=await setup({data});await assert.rejects(api.spendItem(input),code('INVALID_RESPONSE'))}
});
test('lost response and RPC errors do not imply that nothing was spent',async()=>{
 for(const opts of [{throws:true},{error:{code:'42501'}}]){const {api}=await setup(opts);await assert.rejects(api.spendItem(input),code('OUTCOME_UNKNOWN'))}
});
