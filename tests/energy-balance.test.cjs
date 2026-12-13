const test=require('node:test'),assert=require('node:assert/strict');
const modulePromise=import('../energy-balance.mjs'),handlerPromise=import('../supabase/functions/daily-energy/handler.mjs');
const meals={breakfast:{photos:['synthetic']},lunch:{skipped:true},dinner:{skipped:true}};
const rows=[{member:'男方',kind:'breakfast',status:'ready',result:{minKcal:400,maxKcal:600}}];
const split={mode:'split',naturalMin:1700,naturalMax:1900,exerciseMin:100,exerciseMax:200,totalMin:null,totalMax:null,evidence:'合成证据',advice:'合理恢复'};
test('range deficit includes natural and extra exercise, without treating missing meals as zero',async()=>{const {energyBalance}=await modulePromise;let r=energyBalance(meals,rows,'男方',new Set(),split);assert.deepEqual(r.total,[1800,2100]);assert.deepEqual(r.balance,[1200,1700]);r=energyBalance({...meals,lunch:{}},rows,'男方',new Set(),split);assert.equal(r.balance,null);r=energyBalance(meals,rows,'男方',new Set(['breakfast']),split);assert.equal(r.balance,null);});
test('device total is not added to exercise a second time; missing expenditure stays unknown',async()=>{const {energyBalance}=await modulePromise;assert.deepEqual(energyBalance(meals,rows,'男方',new Set(),{...split,mode:'total',totalMin:2000,totalMax:2200}).total,[2000,2200]);assert.equal(energyBalance(meals,rows,'男方').balance,null);});
test('model output validates ranges and normalizes inclusive totals',async()=>{const {validateEnergy}=await handlerPromise;assert.throws(()=>validateEnergy({...split,naturalMin:-1}));assert.throws(()=>validateEnergy({...split,exerciseMax:null}));assert.equal(validateEnergy({...split,mode:'total',totalMin:2100,totalMax:2300}).exerciseMin,null);assert.equal(validateEnergy({...split,mode:'unknown'}).naturalMin,null);});
test('automatic analysis authenticates, respects cache and budget, validates provider result and settles usage',async()=>{const {createEnergyHandler}=await handlerPromise;for(const state of ['cached','budget','claimed']){const calls=[];const client={auth:{getUser:async()=>({data:{user:{id:'synthetic'}}})},rpc:async(n,a)=>{calls.push([n,a]);return {data:n==='cf_energy_claim'?{state,lease:'lease',hash:'hash',source:{weightPhotos:[]}}:null}}};const env=n=>({DAILY_REPORT_PROVIDER:'deepseek',DEEPSEEK_API_KEY:'synthetic'})[n];const fetcher=async()=>{calls.push(['fetch']);return new Response(JSON.stringify({status:'completed',usage:{input_tokens:10,output_tokens:10},output:[{content:[{type:'output_text',text:JSON.stringify(split)}]}]}));};const handler=createEnergyHandler({client,env,fetcher});const result=await handler(new Request('https://synthetic.invalid',{method:'POST',headers:{authorization:'Bearer fake'},body:JSON.stringify({day:'2026-12-07'})}));assert.equal((await result.json()).state,state==='claimed'?'ready':state);assert.equal(calls.some(c=>c[0]==='fetch'),state==='claimed');if(state==='claimed')assert.ok(calls.findIndex(c=>c[0]==='cf_ai_settle')<calls.findIndex(c=>c[0]==='cf_energy_finish'));assert.equal((await handler(new Request('https://synthetic.invalid',{method:'POST'}))).status,401);}});

test('device session estimates extra expenditure without double-counting resting energy',async()=>{
 const {reportedExercise}=await handlerPromise;
 assert.deepEqual(reportedExercise('力量训练25分钟和拉伸五分钟；手环运动记录120千卡',1440),[90,120]);
 assert.equal(reportedExercise('手环显示全天消耗1800千卡，步行25分钟',1440),null);
 assert.equal(reportedExercise('手环运动记录120千卡',1440),null);
});

test('a timed stair machine segment yields additional calories without BMR',async()=>{
 const {stairExercise}=await handlerPromise;
 assert.deepEqual(stairExercise('6分钟高强度爬楼机，举铁四组',75),{minutes:6,range:[52,72]});
 assert.equal(stairExercise('爬楼机和负重训练',75),null);
});

test('strength sets use estimated active time and exclude rest',async()=>{
 const {strengthExercise}=await handlerPromise;
 assert.deepEqual(strengthExercise('四个健身动作每个动作三组',75),{sets:12,range:[18,75]});
 assert.deepEqual(strengthExercise('力量训练共4组',75),{sets:4,range:[6,25]});
 assert.equal(strengthExercise('训练安排，组间休息四组',75),null);
});

test('replacing activity omits old calories and clearing does not retain stale output',async()=>{
 const {createEnergyHandler}=await handlerPromise;
 for(const activity of ['合成训练60分钟','']){
  let saved,input;
  const client={auth:{getUser:async()=>({data:{user:{id:'synthetic'}}})},rpc:async(name,args)=>{
   if(name==='cf_energy_finish')saved=args.p_result;
   return {data:name==='cf_energy_claim'?{state:'claimed',source:{activity,weightPhotos:[],previous:{...split,weightKg:70}}}:null};
  }};
  const fetcher=async(url,options)=>{
   input=JSON.parse(JSON.parse(options.body).input[0].content[0].text);
   return Response.json({status:'completed',usage:{input_tokens:10,output_tokens:10},output:[{content:[{type:'output_text',text:JSON.stringify({...split,exerciseMin:300,exerciseMax:400})}]}]});
  };
  const handler=createEnergyHandler({client,env:n=>({DAILY_REPORT_PROVIDER:'deepseek',DEEPSEEK_API_KEY:'synthetic'})[n],fetcher});
  await handler(new Request('https://synthetic.invalid',{method:'POST',headers:{authorization:'Bearer fake'},body:JSON.stringify({day:'2026-12-07'})}));
  assert.deepEqual(input.previous,{weightKg:70,naturalMin:1700,naturalMax:1900});
  assert.equal(saved.exerciseMin,activity?300:null);
  assert.equal(saved.activityRecorded,!!activity);
 }
});
