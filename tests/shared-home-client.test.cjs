const {test}=require('node:test');const assert=require('node:assert/strict');
const load=import('../game/shared-home-client.mjs');
const user='00000000-0000-4000-8000-000000000001',id='00000000-0000-4000-8000-000000000002',request='00000000-0000-4000-8000-000000000003';
const code=c=>e=>e.code===c;
function fake(handler){let active=user;return {auth:{async getUser(){return {data:{user:active?{id:active}:null}}}},rpc:handler,setUser(value){active=value}}}
const command={requestId:request,expectedVersion:2,action:'place',itemId:id,x:10,y:15};
test('reads snapshots and sends exact mutation parameters without local resource data',async()=>{
 const {createSharedHomeClient}=await load;const calls=[];const client=fake(async(name,args)=>{calls.push({name,args});return {data:name==='cf_home_snapshot'?{version:2,items:[{id,kind:'bench',x:null,y:null,other:'discard'}]}:{version:3,item:{id,kind:'bench',x:10,y:15}}}});const home=createSharedHomeClient({client});
 assert.deepEqual(await home.read(),{version:2,items:[{id,kind:'bench',x:null,y:null}]});assert.equal((await home.apply(command)).version,3);
 assert.deepEqual(calls[1],{name:'cf_home_apply',args:{p_request_id:request,p_expected_version:2,p_action:'place',p_item_id:id,p_x:10,p_y:15}});
});
test('rejects malformed commands before any RPC',async()=>{
 const {createSharedHomeClient}=await load;let calls=0;const home=createSharedHomeClient({client:fake(async()=>{calls++;return {}})});
 for(const change of [{requestId:'bad'},{expectedVersion:-1},{action:'grant'},{x:-1},{x:null},{action:'remove'},{other:'injected'}]) await assert.rejects(home.apply({...command,...change}),code('INVALID_COMMAND'));
 assert.equal(calls,0);
});
test('reports conflict and uncertain network outcomes without generating a new request',async()=>{
 const {createSharedHomeClient}=await load;let args;let home=createSharedHomeClient({client:fake(async(_name,p)=>{args=p;return {error:{code:'40001'}}})});await assert.rejects(home.apply(command),code('VERSION_CONFLICT'));assert.equal(args.p_request_id,request);
 home=createSharedHomeClient({client:fake(async()=>{throw Error('offline')})});await assert.rejects(home.apply(command),code('OUTCOME_UNKNOWN'));
});
test('rejects account changes and malformed server responses',async()=>{
 const {createSharedHomeClient}=await load;let client;client=fake(async()=>{client.setUser('00000000-0000-4000-8000-000000000004');return {data:{version:0,items:[]}}});await assert.rejects(createSharedHomeClient({client}).read(),code('ACCOUNT_CHANGED'));
 client=fake(async()=>({data:{version:0,items:[{id:'bad',kind:'bench',x:1,y:2}]}}));await assert.rejects(createSharedHomeClient({client}).read(),code('INVALID_RESPONSE'));
 client.setUser(null);await assert.rejects(createSharedHomeClient({client}).read(),code('NOT_AUTHENTICATED'));
});
test('retry retains the original identity and parameters after an uncertain outcome',async()=>{
 const {createSharedHomeClient}=await load;const seen=[];const client=fake(async(_name,args)=>{seen.push(args);return seen.length===1?{error:{code:'PGRST000'}}:{data:{version:3,item:{id,kind:'bench',x:10,y:15}}}});const home=createSharedHomeClient({client});
 await assert.rejects(home.apply(command),code('OUTCOME_UNKNOWN'));assert.equal((await home.apply(command)).version,3);assert.deepEqual(seen[0],seen[1]);
});
test('malformed write response is uncertain and exact retry returns the committed receipt',async()=>{
 const {createSharedHomeClient}=await load;const seen=[];let commits=0;let receipt;
 const client=fake(async(_name,args)=>{seen.push({...args});if(!receipt){commits++;receipt={version:3,item:{id,kind:'bench',x:10,y:15}};return {data:{version:3,item:{id:'invalid'}}}}return {data:receipt}});
 const home=createSharedHomeClient({client});
 await assert.rejects(home.apply(command),e=>e.code==='OUTCOME_UNKNOWN'&&e.cause?.code==='INVALID_RESPONSE');
 assert.deepEqual(await home.apply(command),receipt);assert.equal(commits,1);assert.deepEqual(seen[0],seen[1]);
});
test('missing mutation response is uncertain while invalid snapshots stay read errors',async()=>{
 const {createSharedHomeClient}=await load;const home=createSharedHomeClient({client:fake(async()=>undefined)});
 await assert.rejects(home.apply(command),code('OUTCOME_UNKNOWN'));
 await assert.rejects(home.read(),code('INVALID_RESPONSE'));
});
test('mismatched but well-formed receipts remain uncertain',async()=>{
 const {createSharedHomeClient}=await load;
 for(const result of [
  {version:3,item:{id:'00000000-0000-4000-8000-000000000004',kind:'bench',x:10,y:15}},
  {version:4,item:{id,kind:'bench',x:10,y:15}},
  {version:3,item:{id,kind:'bench',x:11,y:15}}
 ])await assert.rejects(createSharedHomeClient({client:fake(async()=>({data:result}))}).apply(command),code('OUTCOME_UNKNOWN'));
});
test('a pending request cannot be sent when its expected account differs',async()=>{
 const {createSharedHomeClient}=await load;let calls=0;const home=createSharedHomeClient({client:fake(async()=>{calls++;return {}})});
 await assert.rejects(home.apply(command,{expectedUserId:'00000000-0000-4000-8000-000000000004'}),code('ACCOUNT_CHANGED'));
 await assert.rejects(home.apply(command,{expectedUserId:'invalid'}),code('INVALID_COMMAND'));
 await assert.rejects(home.apply({...command,expectedVersion:Number.MAX_SAFE_INTEGER}),code('INVALID_COMMAND'));
 assert.equal(calls,0);
});
test('receipt validation uses the transmitted command even if caller later mutates its object',async()=>{
 const {createSharedHomeClient}=await load;let release;const wait=new Promise(resolve=>{release=resolve});
 const client=fake(async()=>{await wait;return {data:{version:3,item:{id,kind:'bench',x:10,y:15}}}});
 const original={...command},promise=createSharedHomeClient({client}).apply(original);original.x=11;release();
 assert.equal((await promise).item.x,10);
});
test('bound writes send actor and couple and reject a mismatched receipt',async()=>{
 const {createSharedHomeClient}=await load;const couple='00000000-0000-4000-8000-000000000005';let sent;
 const home=createSharedHomeClient({client:fake(async(name,args)=>{sent={name,args};return {data:{version:3,item:{id,kind:'bench',x:10,y:15},actorId:user,coupleId:couple}}})});
 assert.equal((await home.applyBound(command,{expectedUserId:user,expectedCoupleId:couple})).version,3);
 assert.equal(sent.name,'cf_home_apply_bound');assert.equal(sent.args.p_expected_actor,user);assert.equal(sent.args.p_expected_couple,couple);
 const wrong=createSharedHomeClient({client:fake(async()=>({data:{version:3,item:{id,kind:'bench',x:10,y:15},actorId:user,coupleId:id}}))});
 await assert.rejects(wrong.applyBound(command,{expectedUserId:user,expectedCoupleId:couple}),code('OUTCOME_UNKNOWN'));
 await assert.rejects(home.applyBound(command,{expectedUserId:user}),code('INVALID_COMMAND'));
});
test('bound snapshot verifies the actor and exposes the confirmed couple',async()=>{
 const {createSharedHomeClient}=await load;const couple='00000000-0000-4000-8000-000000000005';let sent;
 const home=createSharedHomeClient({client:fake(async(name,args)=>{sent={name,args};return {data:{actorId:user,coupleId:couple,version:2,items:[{id,kind:'bench',x:10,y:15}]}}})});
 assert.deepEqual(await home.readBound({expectedUserId:user}),{version:2,items:[{id,kind:'bench',x:10,y:15}],actorId:user,coupleId:couple});
 assert.deepEqual(sent,{name:'cf_home_snapshot_bound',args:{p_expected_actor:user,p_expected_couple:null}});
 await home.readBound({expectedUserId:user,expectedCoupleId:couple});assert.equal(sent.args.p_expected_couple,couple);
 await assert.rejects(home.readBound({expectedUserId:user,expectedCoupleId:id}),code('INVALID_RESPONSE'));
 const wrong=createSharedHomeClient({client:fake(async()=>({data:{actorId:id,coupleId:couple,version:2,items:[]}}))});
 await assert.rejects(wrong.readBound({expectedUserId:user}),code('INVALID_RESPONSE'));
 const duplicate=createSharedHomeClient({client:fake(async()=>({data:{actorId:user,coupleId:couple,version:2,items:[{id,kind:'bench',x:10,y:15},{id,kind:'bench',x:11,y:15}]}}))});
 await assert.rejects(duplicate.readBound({expectedUserId:user}),code('INVALID_RESPONSE'));
 await assert.rejects(home.readBound({expectedUserId:'invalid'}),code('INVALID_COMMAND'));
});
test('logout during an in-flight write reports an uncertain outcome',async()=>{
 const {createSharedHomeClient}=await load;let client;client=fake(async()=>{client.setUser(null);return {data:{version:3,item:{id,kind:'bench',x:10,y:15}}}});
 await assert.rejects(createSharedHomeClient({client}).apply(command),code('OUTCOME_UNKNOWN'));
});
test('resolution validates bound cancellation and committed receipts',async()=>{
 const {createSharedHomeClient}=await load;const couple='00000000-0000-4000-8000-000000000005';let response={status:'cancelled',actorId:user,coupleId:couple};let sent;
 const home=createSharedHomeClient({client:fake(async(name,args)=>{sent={name,args};return {data:response}})});
 assert.deepEqual(await home.resolveBound(command,{expectedUserId:user,expectedCoupleId:couple}),{status:'cancelled'});assert.equal(sent.name,'cf_home_resolve_bound');assert.equal(sent.args.p_request_id,request);
 response={status:'committed',actorId:user,coupleId:couple,result:{version:3,item:{id,kind:'bench',x:10,y:15}}};assert.equal((await home.resolveBound(command,{expectedUserId:user,expectedCoupleId:couple})).result.version,3);
 response.result.item.x=11;await assert.rejects(home.resolveBound(command,{expectedUserId:user,expectedCoupleId:couple}),code('OUTCOME_UNKNOWN'));
 response={status:'cancelled',actorId:user,coupleId:id};await assert.rejects(home.resolveBound(command,{expectedUserId:user,expectedCoupleId:couple}),code('OUTCOME_UNKNOWN'));
});
