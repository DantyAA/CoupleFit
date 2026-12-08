const test=require('node:test'),assert=require('node:assert/strict');
const mod=import('../supabase/functions/daily-health-report/worker.mjs');
function setup({quota=false,invalid=false,cleanupFailure=false}={}){
 const events=[],user='00000000-0000-4000-8000-000000000001',day='2026-12-06',path=user+'/'+day+'/weight/synthetic';let queue=[];
 const analysis={summary:'合成报告',meals:[],measurement:{weight:140,unit:'jin',bodyFat:25,skeletalMuscle:28,water:52,confidence:.95},answers:{nutrition:'met',activity:'met',sleep:'partial',adaptation:'met'},reasons:{nutrition:'合成',activity:'合成',sleep:'合成',adaptation:'合成'},uncertainties:[],nextDay:{meals:['breakfast','lunch','dinner'].map(meal=>({meal,name:'合成饭',ingredients:[{name:'胡萝卜',gramsForFour:400}],steps:'煮熟'})),activity:'按情况休息',sleep:'合理睡眠',adaptation:'核对过敏'}};
 const job={user_id:user,day,lease:'00000000-0000-4000-8000-000000000099',tasks:{sleep:7,activity:'合成散步',weight_photos:[path],meal_entries:{breakfast:{skipped:true},lunch:{skipped:true},dinner:{skipped:true}}},history:[]};
 const client={rpc:async(name,args)=>{
  events.push({name,args});if(name==='cf_ai_reserve')return {data:true};if(name==='cf_daily_worker_authorized')return {data:args.p_token==='synthetic-token'};
  if(name==='cf_daily_report_claim')return {data:job};
  if(name==='cf_daily_report_finish'){queue=[{path}];return {data:null}};
  if(name==='cf_daily_photo_referenced')return {data:false};return {data:null};
 },from:()=>({select:()=>({order:()=>({limit:async()=>({data:queue})})}),delete:()=>({eq:async()=>{events.push({name:'cleanup-done'});queue=[];return {}}})}),storage:{from:()=>({download:async()=>({data:new Blob([new Uint8Array([1,2,3])],{type:'image/png'})}),remove:async paths=>{events.push({name:'storage-remove',paths});return cleanupFailure?{error:{message:'synthetic-storage-outage'}}:{}}})}};
 const fetcher=async(url,options)=>{events.push({name:'model',url,authorization:options.headers.Authorization,body:JSON.parse(options.body)});if(quota)return new Response(JSON.stringify({error:{code:'credit_balance_exhausted'}}),{status:429});return new Response(JSON.stringify({id:'synthetic-response',status:'completed',usage:{input_tokens:20,output_tokens:100},output:[{content:[{type:'output_text',text:invalid?'{}':JSON.stringify(analysis)}]}]}));};
 return {client,fetcher,events,request:()=>new Request('https://synthetic.invalid',{method:'POST',headers:{'x-report-worker-key':'synthetic-token','Content-Type':'application/json'},body:'{"mode":"work"}'})};
}
test('Pro creates a reviewable report without submitting original images',async()=>{const {createReportHandler}=await mod,f=setup();const response=await createReportHandler({client:f.client,env:()=> 'synthetic-key',fetcher:f.fetcher})(f.request());
 // The dedicated model name is fixed; other models are rejected before spend.
 assert.equal(response.status,503);
 const handler=createReportHandler({client:f.client,env:name=>({DAILY_REPORT_PROVIDER:'deepseek',DEEPSEEK_API_KEY:'synthetic-key'})[name],fetcher:f.fetcher}),result=await handler(f.request());assert.equal((await result.json()).state,'needs_review');const names=f.events.map(e=>e.name);assert.ok(names.indexOf('cf_daily_report_finish')<names.indexOf('storage-remove'));const body=f.events.find(e=>e.name==='model').body;assert.equal(body.store,false);assert.equal(body.max_output_tokens,3500);assert.equal(body.model,'deepseek-v4-pro');assert.equal(body.input[0].content.some(i=>i.type==='input_image'),false);});
test('quota errors and malformed AI output retain sources and never invoke finish or delete',async()=>{const {createReportHandler}=await mod;for(const options of [{quota:true},{invalid:true}]){const f=setup(options),handler=createReportHandler({client:f.client,env:n=>({DAILY_REPORT_PROVIDER:'deepseek',DEEPSEEK_API_KEY:'synthetic'})[n],fetcher:f.fetcher});const result=await handler(f.request());assert.equal(result.status,202);assert.equal(f.events.some(e=>['cf_daily_report_finish','storage-remove'].includes(e.name)),false);const failure=f.events.find(e=>e.name==='cf_daily_report_fail');assert.equal(failure.args.p_retry,!options.quota);if(options.quota)assert.equal(failure.args.p_code,'provider_quota');}});
test('failed Storage deletion stays queued after report commit; anonymous callers cannot spend',async()=>{const {createReportHandler}=await mod,f=setup({cleanupFailure:true}),handler=createReportHandler({client:f.client,env:n=>({DAILY_REPORT_PROVIDER:'deepseek',DEEPSEEK_API_KEY:'synthetic'})[n],fetcher:f.fetcher});assert.equal((await (await handler(f.request())).json()).state,'needs_review');assert.equal(f.events.some(e=>e.name==='cleanup-done'),false);const before=f.events.filter(e=>e.name==='model').length;assert.equal((await handler(new Request('https://synthetic.invalid',{method:'POST'}))).status,401);assert.equal(f.events.filter(e=>e.name==='model').length,before);});
test('DeepSeek uses its own key, official Responses endpoint and the same report validation',async()=>{
 const {createReportHandler}=await mod;
 for(const provider of ['deepseek']){
  const f=setup(),settings={DAILY_REPORT_PROVIDER:provider,OPENAI_API_KEY:'synthetic-openai',DEEPSEEK_API_KEY:'synthetic-deepseek'};
  const handler=createReportHandler({client:f.client,env:n=>settings[n],fetcher:f.fetcher});
  assert.equal((await (await handler(f.request())).json()).state,'needs_review');
  const call=f.events.find(e=>e.name==='model');
  assert.equal(call.url,provider==='deepseek'?'https://api.deepseek.com/responses':'https://api.openai.com/v1/responses');
  assert.equal(call.authorization,'Bearer synthetic-'+provider);
  assert.equal(call.body.model,provider==='deepseek'?'deepseek-v4-pro':'gpt-4.1-mini');
  assert.equal(call.body.input[0].content.some(p=>p.type==='input_image'),false);
  assert.equal(call.body.text.format.strict,true);
 }
});
test('missing DeepSeek credentials never fall back to paid OpenAI calls',async()=>{
 const {createReportHandler}=await mod,f=setup(),settings={DAILY_REPORT_PROVIDER:'deepseek',OPENAI_API_KEY:'synthetic-openai'};
 const result=await createReportHandler({client:f.client,env:n=>settings[n],fetcher:f.fetcher})(f.request());
 assert.equal((await result.json()).state,'missing_api_key');assert.equal(f.events.some(e=>e.name==='model'),false);
 const {providerFailure}=await import('../supabase/functions/daily-health-report/report-rules.mjs');
 assert.equal(providerFailure(402,{}).retry,false);assert.equal(providerFailure(402,{}).jobCode,'provider_quota');
});
test('readiness never reflects accidentally pasted secret values or prototype names',async()=>{
 const {createReportHandler}=await mod;
 for(const settings of [{DAILY_REPORT_PROVIDER:'synthetic-secret-wrong-field'},{DAILY_REPORT_PROVIDER:'__proto__'},{DAILY_REPORT_PROVIDER:'openai',DAILY_REPORT_MODEL:'synthetic-secret-wrong-model'}]){
  const f=setup(),handler=createReportHandler({client:f.client,env:n=>settings[n],fetcher:f.fetcher});
  const text=await (await handler(new Request('https://synthetic.invalid'))).text();
  assert.equal(text.includes('synthetic-secret'),false);assert.equal(text.includes('__proto__'),false);
 }
});
test('vision diagnostic verifies the unseen card number without reading or cleaning user records',async()=>{
 const {createReportHandler}=await mod;
 for(const number of [42,17]){
  const f=setup(),originalRpc=f.client.rpc,originalFrom=f.client.from;
  f.client.rpc=async(name,args)=>name==='cf_daily_report_diagnostic_claim'?{data:'synthetic-diagnostic-lease'}:originalRpc(name,args);
  f.client.from=name=>name==='cf_daily_ai_attempts'?{update:()=>({eq:async()=>({})})}:originalFrom(name);
  let requestBody;
  const fetcher=async(url,options)=>{requestBody=JSON.parse(options.body);return new Response(JSON.stringify({status:'completed',id:'synthetic-diagnostic',output:[{content:[{type:'output_text',text:JSON.stringify({number})}]}]}));};
  const result=await createReportHandler({client:f.client,env:n=>({DAILY_REPORT_PROVIDER:'deepseek',DEEPSEEK_API_KEY:'synthetic-key'})[n],fetcher})(new Request('https://synthetic.invalid',{method:'POST',headers:{'x-report-worker-key':'synthetic-token'},body:'{"mode":"diagnostic"}'}));
  assert.equal((await result.json()).state,number===42?'synthetic_vision_verified':'invalid_response');
  assert.equal(requestBody.input[0].content[0].text.includes('42'),false);assert.ok(requestBody.input[0].content[1].image_url.startsWith('data:image/png;base64,'));
  assert.equal(f.events.some(e=>['cf_daily_report_claim','cf_daily_report_finish','storage-remove'].includes(e.name)),false);
 }
});
test('OpenAI uses a separate key and endpoint',async()=>{const {createReportHandler}=await mod,f=setup();const result=await createReportHandler({client:f.client,env:n=>n==='OPENAI_API_KEY'?'synthetic-openai':undefined,fetcher:f.fetcher})(f.request());assert.equal((await result.json()).state,'needs_review');assert.equal(f.events.find(e=>e.name==='model').url,'https://api.openai.com/v1/responses');});

test('Pro uses scale OCR to fill a missing body fat reading and reuses a complete cached measurement',async()=>{
 const {createReportHandler}=await mod;
 for(const cached of [false,true]){
  const f=setup(),originalRpc=f.client.rpc;
  f.client.rpc=async(name,args)=>{
   const result=await originalRpc(name,args);
   if(name==='cf_daily_report_claim')result.data.energyEvidence={weightKg:70,...(cached?{bodyFat:24,skeletalMuscle:29,water:51}:{})};
   return result;
  };
  let ocrCalls=0;
  const fetcher=async(url,options)=>{
   if(url.endsWith('/ocr')){
    ocrCalls++;
    assert.equal(options.body.get('purpose'),'text_recognition');
    return Response.json({pages:[{text:'体脂率 25%'}]});
   }
   return f.fetcher(url,options);
  };
  const handler=createReportHandler({client:f.client,env:n=>({DAILY_REPORT_PROVIDER:'deepseek',DEEPSEEK_API_KEY:'synthetic'})[n],fetcher});
  assert.equal((await (await handler(f.request())).json()).state,'needs_review');
  assert.equal(ocrCalls,cached?0:1);
  const report=f.events.find(e=>e.name==='cf_daily_report_finish').args.p_report;
  assert.equal(report.measurement.weight,70);
  assert.equal(report.measurement.bodyFat,cached?24:25);
  assert.equal(report.measurement.skeletalMuscle,cached?29:28);
  assert.equal(report.weightPhotoCount,1);
  assert.equal(f.events.find(e=>e.name==='model').body.input[0].content.some(part=>part.type==='input_image'),false);
 }
});
