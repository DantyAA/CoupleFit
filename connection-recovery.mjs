/** Bound fetch lifetime even when iOS suspends timers; abort overdue work on resume. */
export function createBoundedFetch(fetcher=globalThis.fetch.bind(globalThis),timeoutMs=20000){
 const inflight=new Set();
 const request=async(input,options={})=>{
  const controller=new AbortController(),signal=options.signal??input?.signal;
  const abort=()=>controller.abort(signal?.reason);if(signal?.aborted)abort();else signal?.addEventListener('abort',abort,{once:true});
  const url=typeof input==='string'?input:input?.url??String(input);
  const deadline=/\/functions\/v1\/(meal-feedback|daily-energy)(?:[/?#]|$)/.test(url)?75000:/\/functions\/v1\/ai-billing(?:[/?#]|$)/.test(url)?40000:timeoutMs;
  const entry={started:Date.now(),controller,deadline};inflight.add(entry);
  const timer=setTimeout(()=>controller.abort(new DOMException('连接超时','TimeoutError')),deadline);
  try{return await fetcher(input,{...options,signal:controller.signal})}
  finally{clearTimeout(timer);inflight.delete(entry);signal?.removeEventListener('abort',abort)}
 };
 request.abortOverdue=()=>{for(const entry of inflight)if(Date.now()-entry.started>=entry.deadline)entry.controller.abort(new DOMException('恢复过期连接','TimeoutError'));};
 return request;
}
export function installForegroundRecovery({recover,onError=()=>{},target=window,doc=document}){
 let pending=null,last=0;
 const run=()=>{
  if(doc.hidden||target.navigator?.onLine===false)return;
  if(pending)return pending;
  if(Date.now()-last<1000)return;
  last=Date.now();pending=Promise.resolve().then(recover).catch(onError).finally(()=>{pending=null});return pending;
 };
 const visible=()=>{if(!doc.hidden)void run()};
 target.addEventListener('focus',run);target.addEventListener('online',run);target.addEventListener('pageshow',run);doc.addEventListener('visibilitychange',visible);
 return {run,close(){target.removeEventListener('focus',run);target.removeEventListener('online',run);target.removeEventListener('pageshow',run);doc.removeEventListener('visibilitychange',visible)}};
}
