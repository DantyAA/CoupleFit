/** Reads provider-reported project charges; never calculates cost from token prices. */
export function createBillingHandler({client,memberClient=()=>client,env,fetcher=fetch,now=()=>Date.now()}){
 const headers={'Content-Type':'application/json','Cache-Control':'no-store','Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization,apikey,content-type,x-client-info','Access-Control-Allow-Methods':'POST,OPTIONS'},reply=(data,status=200)=>new Response(JSON.stringify(data),{status,headers});
 let cached=null;
 return async req=>{
  if(req.method==='OPTIONS')return new Response(null,{headers});if(req.method!=='POST')return reply({error:'method_not_allowed'},405);
  try{
   const workerToken=req.headers.get('x-report-worker-key');
   if(workerToken){
    const auth=await client.rpc('cf_daily_worker_authorized',{p_token:workerToken});
    if(auth.error||auth.data!==true)return reply({error:'unauthorized'},401);
   }else{
    const token=req.headers.get('authorization')?.replace(/^Bearer\s+/i,'');if(!token)return reply({error:'unauthorized'},401);
    const {data:user,error}=await client.auth.getUser(token);if(error||!user?.user)return reply({error:'unauthorized'},401);
    const member=await memberClient(token).from('cf_members').select('role').eq('user_id',user.user.id).maybeSingle();if(member.error||!member.data)return reply({error:'forbidden'},403);
   }
   const key=env('OPENAI_ADMIN_KEY'),project=env('OPENAI_PROJECT_ID');if(!key||!project)return reply({state:'billing_not_connected',provider:'openai'});
   if(!/^proj_[A-Za-z0-9_-]+$/.test(project))return reply({state:'billing_configuration_error'});
   const end=Math.floor(now()/1000),d=new Date(now()),start=Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),1)/1000;
   if(cached?.project===project&&cached.start===start&&now()-cached.saved<300000)return reply(cached.result);
   let amount=0,page=null;
   const deadline=Date.now()+20000;
   async function requestCosts(url){
    for(let attempt=0;attempt<2;attempt++){
     try{
      const response=await fetcher(url,{headers:{Authorization:'Bearer '+key},signal:AbortSignal.timeout(Math.max(1,Math.min(8000,deadline-Date.now())))});
      if(![502,503,504].includes(response.status)||attempt||Date.now()+500>=deadline)return response;
     }catch(error){if(attempt||Date.now()+500>=deadline)throw error;}
     await new Promise(resolve=>setTimeout(resolve,250));
    }
   }
   for(let i=0;i<40;i++){
    const url=new URL('https://api.openai.com/v1/organization/costs');url.searchParams.set('start_time',String(start));url.searchParams.set('end_time',String(end));url.searchParams.set('limit','31');url.searchParams.append('project_ids[]',project);if(page)url.searchParams.set('page',page);
    const response=await requestCosts(url);
    if(!response.ok)return reply({state:[401,403].includes(response.status)?'billing_permission_required':response.status===429?'billing_rate_limited':'billing_unavailable',upstreamStatus:response.status});
    const data=await response.json();if(!Array.isArray(data.data)||typeof data.has_more!=='boolean')throw Error('invalid bill');
    for(const bucket of data.data){if(!Array.isArray(bucket.results))throw Error('invalid bill');for(const row of bucket.results){if(!Number.isFinite(row.amount?.value)||row.amount?.currency?.toLowerCase()!=='usd'||(row.project_id!=null&&row.project_id!==project))throw Error('invalid bill');amount+=row.amount.value;}}
    if(!data.has_more){const result={state:'ready',provider:'openai',scope:'project',amount,currency:'USD',periodStart:new Date(start*1000).toISOString(),queriedAt:new Date(now()).toISOString(),source:'OpenAI Costs API'};cached={project,start,saved:now(),result};return reply(result);}
    if(typeof data.next_page!=='string'||!data.next_page||data.next_page===page)throw Error('invalid page');page=data.next_page;
   }
   return reply({state:'billing_unavailable'});
  }catch(error){return reply({state:'billing_unavailable',reason:['invalid bill','invalid page'].includes(error?.message)?error.message:'request_failed'});}
 };
}
