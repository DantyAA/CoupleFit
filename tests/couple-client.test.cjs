const {test}=require('node:test');const assert=require('node:assert/strict');
const a='00000000-0000-4000-8000-000000000001',b='00000000-0000-4000-8000-000000000002';
test('couple client binds every request to the actor and refuses changed accounts',async()=>{
 const {createCoupleClient}=await import('../game/couple-client.mjs');let calls=[];let current=a;
 const client={auth:{getUser:async()=>({data:{user:{id:current}}})},rpc:async(name,args)=>{calls.push({name,args});return {data:{actorId:a,coupleId:null,slot:null,paired:false}}}};
 const api=createCoupleClient({client});assert.equal((await api.status(a)).actorId,a);assert.deepEqual(calls,[{name:'cf_couple_status_bound',args:{p_expected_actor:a}}]);
 current=b;await assert.rejects(api.status(a),/账号已变化/);assert.equal(calls.length,1);
 current=a;client.rpc=async()=>{current=b;return {data:{actorId:a,coupleId:b}}};await assert.rejects(api.create(a),/账号已变化/);
});
test('couple client rejects malformed status, replies and invite before use',async()=>{
 const {createCoupleClient}=await import('../game/couple-client.mjs');let calls=0;const client={auth:{getUser:async()=>({data:{user:{id:a}}})},rpc:async()=>{calls++;return {data:{actorId:b,coupleId:null,slot:null,paired:false}}}};
 const api=createCoupleClient({client});await assert.rejects(api.status(a),/服务返回异常/);assert.throws(()=>api.join(a,'not-a-token'),/邀请码格式无效/);assert.equal(calls,1);
 client.rpc=async()=>({error:{code:'network'}});await assert.rejects(api.create(a),/未确认/);
});
