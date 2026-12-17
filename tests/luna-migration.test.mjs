import {createReportHandler} from '../supabase/functions/daily-health-report/worker.mjs';
import {createEnergyHandler} from '../supabase/functions/daily-energy/handler.mjs';
import {createMealHandler} from '../supabase/functions/meal-feedback/handler.mjs';
import {diagnosticImage} from '../supabase/functions/daily-health-report/diagnostic-fixture.mjs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
async function runSuite() {
 const owner='00000000-0000-4000-8000-000000000001', day='2027-01-01', lease='00000000-0000-4000-8000-000000000002';
 const labels=['nutrition','activity','sleep','adaptation'];
 const meal={foods:['熟米饭'],items:[{name:'熟米饭',portion:'150克',minKcal:170,maxKcal:190,basis:'按备注重量估算'}],needsInfo:[],minKcal:170,maxKcal:190,advice:'搭配蔬菜。',confidence:.9};
 const energy={mode:'split',weightKg:70,bodyFat:null,basalKcal:1500,naturalMin:1700,naturalMax:1850,exerciseMin:null,exerciseMax:null,totalMin:null,totalMax:null,evidence:'按基础代谢和低活动估算',advice:'保持日常活动'};
 const analysis={summary:'三餐安排均衡。',judgment:{nutrition:{score:80,basis:'主食适中'},activity:{score:80,basis:'散步'},context:{score:80,basis:'7小时睡眠'}},meals:[],measurement:{weight:null,unit:null,bodyFat:null,skeletalMuscle:null,water:null,confidence:0},answers:Object.fromEntries(labels.map(k=>[k,'met'])),reasons:Object.fromEntries(labels.map(k=>[k,'模拟记录'])),uncertainties:[],nextDay:{meals:['breakfast','lunch','dinner'].map(meal=>({meal,name:'米饭配青菜',ingredients:[{name:'青菜',gramsForFour:500}],steps:'煮熟'})),activity:'散步',sleep:'保持作息',adaptation:'按饥饿感调整'}};
 const plan={};
 const scenarios=[
 ['meal-text','meal',meal,null],['meal-photo','meal',meal,diagnosticImage],
 ['energy-labelled','energy',energy,diagnosticImage],['energy-ambiguous','energy',{...energy,mode:'unknown',weightKg:null,basalKcal:null,naturalMin:null,naturalMax:null},diagnosticImage],
 ['report-complete','report',analysis,null],['report-incomplete','report',analysis,null],
 ['meal-incomplete','meal',meal,null],['energy-incomplete','energy',energy,null]
 ];
 for(const [name,kind,data,img] of scenarios) {
  const calls=[], outbound=[];let error=null;
  const args={day,user:owner,kind:'dinner'};
  const imgPath=owner+'/'+day+'/'+(kind==='energy'?'weight':'dinner')+'/sample.png';
  const tasks={sleep:7,sleep_sessions:[{start:'23:00',end:'06:00'}],activity:'',meal_entries:{breakfast:{notes:'燕麦牛奶'},lunch:{skipped:true},dinner:{notes:'熟米饭150克'}}};
  const client={
   from(){return {select(){return this;},order(){return this;},limit(){return Promise.resolve({data:[],error:null});}};},
   storage:{from(){return {createSignedUrl:async()=>({data:{signedUrl:img},error:null}),download:async()=>({data:new Blob([Uint8Array.from(atob(img.split(',')[1]),c=>c.charCodeAt(0))],{type:'image/png'}),error:null})};}},
   rpc:async(n,a)=>{calls.push([n,a]);let data=true;
    if(n==='cf_meal_feedback_claim')data={state:'claimed',lease,source:{notes:img?'熟米饭150克':'熟米饭150克，标签为每100克120千卡',photos:img?[imgPath]:[]}};
    if(n==='cf_energy_claim')data={state:'claimed',lease,hash:'test-hash',source:{weightPhotos:img?[imgPath]:[],...(name==='energy-labelled'?{activity:'明确休息，无运动'}:{})}};
    if(n==='cf_daily_report_claim')data={user_id:owner,day,lease,member:'模拟用户',tasks,mealEnergy:[{kind:'breakfast',result:{...meal,minKcal:350,maxKcal:400}},{kind:'dinner',result:meal}],energyEvidence:{basalKcal:1500},history:[]};
    return {data,error:null};}
  };
  const env=n=>({OPENAI_API_KEY:'mock',DAILY_REPORT_PROVIDER:'openai',DAILY_REPORT_MODEL:'gpt-6-luna'})[n];
  const fetcher=async(url,init)=>{
    const body=JSON.parse(init.body);outbound.push(body);
    if(url!=='https://api.openai.com/v1/responses'||body.model!=='gpt-6-luna'||body.store!==false||body.reasoning?.effort!=='none'||!body.text?.format?.strict)throw Error('wrong request contract');
    if(img&&!body.input[0].content.some(x=>x.type==='input_image'))throw Error('image omitted');
    return Response.json({id:'test',status:name.endsWith('incomplete')?'incomplete':'completed',usage:{input_tokens:100,output_tokens:50,input_tokens_details:{cached_tokens:0}},output:[{content:[{type:'output_text',text:JSON.stringify(data)}]}]});
  };
  const handler=({meal:createMealHandler,energy:createEnergyHandler,report:createReportHandler})[kind]({client,env,fetcher});
  const reply=await handler(new Request('https://fixture.invalid',{method:'POST',headers:{'x-report-worker-key':'synthetic','content-type':'application/json'},body:JSON.stringify(args)}));
  const result=await reply.json();const s=calls.find(([n])=>n==='cf_ai_settle_luna');
  const finish=calls.find(([n])=>['cf_meal_feedback_finish','cf_energy_finish','cf_daily_report_finish'].includes(n));
  const resultData=finish?.[1]?.p_result??finish?.[1]?.p_report;
  let pass=outbound.length===1 && !!s;
  if(name.endsWith('incomplete')){
   pass&&=kind==='report'?result.code==='incomplete_response'&&!finish&&calls.some(([n,a])=>n==='cf_daily_report_fail'&&a.p_retry===false):result.state==='failed'&&finish?.[1]?.p_result===null;
  }else if(kind==='meal'){
   pass&&=result.state==='ready'&&resultData?.imageCount===(img?1:0)&&resultData?.items?.length>0;
   if(name==='meal-text')pass&&=resultData?.minKcal<=190&&resultData?.maxKcal>=170&&resultData?.items?.length===1;
  }else if(kind==='energy'){
   pass&&=result.state==='ready'&&finish?.[1]?.p_hash==='test-hash'&&!!resultData;
   if(name==='energy-labelled')pass&&=resultData?.weightKg===70&&resultData?.basalKcal===1500&&resultData?.bodyFat===null;
   else pass&&=resultData?.weightKg===null&&resultData?.basalKcal===null&&resultData?.bodyFat===null;
  }else{
   pass&&=['ready','needs_review'].includes(result.state)&&resultData?.model==='gpt-6-luna'&&resultData?.analysis?.judgment?.activity?.score===null&&resultData?.nextDay?.meals?.length===3;
  }
  plan[name]={pass:!!pass,state:result.state,providerError:error,...(s?{input:s[1].p_input,output:s[1].p_output}:{}),...(kind==='energy'&&resultData?{readings:[resultData.weightKg,resultData.basalKcal,resultData.bodyFat]}:{})};
 }
 return plan;
}

test('Luna meal, energy and report payloads and failure paths', async()=>{for(const [name,result] of Object.entries(await runSuite()))assert.ok(result.pass,name+': '+JSON.stringify(result));});
