const test=require('node:test'),assert=require('node:assert/strict');
const modulePromise=import('../supabase/functions/meal-feedback/handler.mjs');
function fixture({auth=true,state='claimed',status=200,bad=false}={}){const calls=[];const client={auth:{getUser:async()=>auth?{data:{user:{id:'synthetic-owner'}}}:{error:{}}},rpc:async(name,args)=>{calls.push({name,args});return {data:name==='cf_meal_feedback_claim'?{state,lease:'synthetic-lease',source:{photos:[],notes:'合成一杯牛奶'}}:null}},storage:{from:()=>({createSignedUrl:async()=>({data:{signedUrl:'https://synthetic.invalid'}})})}};const fetcher=async(url,options)=>{calls.push({name:'fetch',url,body:JSON.parse(options.body)});return new Response(JSON.stringify({status:'completed',usage:{input_tokens:100,output_tokens:50},output:[{content:[{type:'output_text',text:bad?'{}':JSON.stringify({foods:['合成牛奶'],items:[{name:'合成牛奶',portion:'合成200ml',minKcal:100,maxKcal:160,basis:'合成标签'}],needsInfo:[],minKcal:100,maxKcal:160,assumptions:'一杯约250ml，待核对',advice:'按实际份量核对'})}]}]}),{status});};const req=()=>new Request('https://synthetic.invalid',{method:'POST',headers:{authorization:'Bearer synthetic-token'},body:JSON.stringify({day:'2026-12-07',kind:'snack'})});return {client,fetcher,req,calls};}
const env=n=>({DAILY_REPORT_PROVIDER:'deepseek',DEEPSEEK_API_KEY:'synthetic-key'})[n];
test('saved meal analysis uses bounded official API, records usage then commits validated result',async()=>{const {createMealHandler}=await modulePromise,f=fixture();const r=await createMealHandler({...f,env})(f.req());assert.equal((await r.json()).state,'ready');const fetch=f.calls.find(x=>x.name==='fetch');assert.equal(fetch.url,'https://api.deepseek.com/responses');assert.equal(fetch.body.max_output_tokens,1600);assert.equal(fetch.body.store,false);assert.ok(f.calls.findIndex(x=>x.name==='cf_ai_settle')<f.calls.findIndex(x=>x.name==='cf_meal_feedback_finish'));});
test('anonymous, cached and budget-blocked requests cannot invoke model',async()=>{const {createMealHandler}=await modulePromise;for(const options of [{auth:false},{state:'cached'},{state:'budget'}]){const f=fixture(options);await createMealHandler({...f,env})(f.req());assert.equal(f.calls.some(x=>x.name==='fetch'),false);}});
test('provider failure and invalid output never persist invented calories or remove originals',async()=>{const {createMealHandler}=await modulePromise;for(const options of [{status:429},{bad:true}]){const f=fixture(options);assert.equal((await createMealHandler({...f,env})(f.req())).status,502);assert.equal(f.calls.find(x=>x.name==='cf_meal_feedback_finish').args.p_result,null);}});
test('unknown energy remains null and invalid intervals are rejected',async()=>{const {validateMeal}=await modulePromise;const v={foods:[],items:[],needsInfo:[],minKcal:null,maxKcal:null,assumptions:'看不清',advice:'补充份量'};assert.equal(validateMeal(v).minKcal,null);for(const x of [{minKcal:-1,maxKcal:5},{minKcal:500,maxKcal:100},{minKcal:0,maxKcal:null}])assert.throws(()=>validateMeal({...v,...x}));});

test('per-food intervals determine the total rather than an invented broad meal range',async()=>{const {validateMeal}=await modulePromise;const r=validateMeal({foods:[],items:[{name:'synthetic milk',portion:'200ml',minKcal:110,maxKcal:130,basis:'label'},{name:'synthetic egg',portion:'1',minKcal:65,maxKcal:85,basis:'known quantity'}],needsInfo:[],advice:'',minKcal:300,maxKcal:450});assert.equal(r.minKcal,175);assert.equal(r.maxKcal,215);assert.throws(()=>validateMeal({...r,items:[{name:'unknown',portion:'',basis:'unreadable',minKcal:null,maxKcal:null}]}),/invalid_item/);});
test('note-only corrections reuse prior extraction without resending identical photos',async()=>{const {createMealHandler}=await modulePromise,f=fixture(),rpc=f.client.rpc;f.client.rpc=async(n,a)=>{const r=await rpc(n,a);if(n==='cf_meal_feedback_claim'){r.data.source.photos=['synthetic-owner/2026-12-07/snack/old'];r.data.previous={items:[{name:'synthetic milk',portion:'200ml',minKcal:100,maxKcal:160,basis:'synthetic'}]};}return r;};f.client.storage={from:()=>({createSignedUrl:async()=>{throw Error('unchanged photo should not be requested')}})};const result=await createMealHandler({...f,env})(f.req());assert.equal((await result.json()).state,'ready');const body=f.calls.find(c=>c.name==='fetch').body;assert.equal(body.input[0].content.some(c=>c.type==='input_image'),false);assert.match(body.input[0].content[0].text,/previous/);});

test('new saved photos are sent to vision with visual portion estimation even without grams',async()=>{const {createMealHandler}=await modulePromise,f=fixture(),rpc=f.client.rpc;f.client.rpc=async(n,a)=>{const r=await rpc(n,a);if(n==='cf_meal_feedback_claim'){r.data.source.photos=['synthetic-owner/2026-12-07/snack/new'];r.data.source.notes='';r.data.sourceSnapshot={photos:r.data.source.photos};}return r;};assert.equal((await createMealHandler({...f,env})(f.req())).status,200);const body=f.calls.find(c=>c.name==='fetch').body;assert.equal(body.input[0].content.filter(c=>c.type==='input_image').length,1);assert.equal(body.input[0].content.find(c=>c.type==='input_image').detail,'high');assert.match(body.instructions,/未注明克数/);assert.equal(f.calls.find(c=>c.name==='cf_meal_feedback_finish').args.p_result.visionVersion,2);});

test('visually ambiguous edible categories still have numeric estimates and a complete total',async()=>{const {validateMeal,mealSchema}=await modulePromise;const result=validateMeal({items:[{name:'synthetic vegetable',portion:'estimated small portion',minKcal:20,maxKcal:55,basis:'common cooked vegetable portion'},{name:'synthetic protein',portion:'estimated small portion',minKcal:40,maxKcal:75,basis:'common cooked protein portion'}],needsInfo:[],minKcal:60,maxKcal:130,advice:''});assert.equal(result.minKcal,60);assert.equal(result.maxKcal,130);assert.equal(mealSchema.properties.items.items.properties.minKcal.type,'integer');assert.equal(mealSchema.properties.needsInfo.maxItems,0);});

test('meal output does not turn uncertainty into a request for more information',async()=>{const {validateMeal}=await modulePromise;const r=validateMeal({items:[{name:'synthetic vegetable',portion:'small portion',minKcal:20,maxKcal:60,basis:'estimated'}],needsInfo:[],minKcal:20,maxKcal:60,advice:'无法判断具体品种，请补充照片。下一餐搭配蛋白质。'});assert.equal(r.advice,'下一餐搭配蛋白质。');});

test('numeric meal macros survive validation, invalid grams cannot spoil calories',async()=>{
 const {validateMeal,mealSchema}=await modulePromise;
 assert.ok(mealSchema.required.includes('macros'));
 const base={items:[{name:'合成食物',portion:'1份',basis:'合成数据',minKcal:120,maxKcal:160}],needsInfo:[],advice:'',minKcal:120,maxKcal:160};
 assert.equal(validateMeal({...base,macros:{carbs:12,fat:5,protein:10}}).macros.protein,10);
 assert.equal(validateMeal({...base,macros:{carbs:-1,fat:5,protein:10}}).macros,undefined);
});

test('edited text without photos replaces the previous meal',async()=>{
 const {createMealHandler}=await modulePromise,f=fixture(),rpc=f.client.rpc;
 f.client.rpc=async(n,a)=>{
  const r=await rpc(n,a);
  if(n==='cf_meal_feedback_claim'){
   r.data.sourceSnapshot=r.data.source;
   r.data.previous={items:[{name:'旧食物'}]};
  }
  return r;
 };
 const result=await createMealHandler({...f,env})(f.req());
 assert.equal((await result.json()).state,'ready');
 const content=f.calls.find(c=>c.name==='fetch').body.input[0].content;
 assert.equal(content.length,1);
 assert.equal(JSON.parse(content[0].text).notes,'合成一杯牛奶');
 assert.equal(JSON.parse(content[0].text).previous,null);
});
