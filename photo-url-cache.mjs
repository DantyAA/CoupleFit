/** Account-bound, memory-only reuse of Supabase's existing signed-URL API. */
export function createPhotoUrlCache({storage,active=()=>true,now=()=>Date.now(),ttl=600,maxEntries=128}){
 const entries=new Map();let queued=false;
 const fail=(path,entry,error)=>{if(entries.get(path)===entry)entries.delete(path);entry.reject(error||Error('无法读取照片'));};
 const finish=(path,entry,url,error)=>{
  if(!active()||entries.get(path)!==entry){entry.reject(Error('照片请求已失效'));return;}
  if(error||!url){fail(path,entry,error);return;}
  entry.url=url;entry.expires=now()+(ttl-45)*1000;entry.pending=false;entry.resolve(url);
  for(const [key,value]of entries){if(entries.size<=maxEntries)break;if(!value.pending&&key!==path)entries.delete(key);}
 };
 async function flush(){
  queued=false;const batch=[...entries].filter(([,entry])=>entry.pending&&!entry.started);
  for(const [,entry]of batch)entry.started=true;
  if(!active()){for(const [path,entry]of batch)fail(path,entry,Error('账号已变化'));return;}
  if(typeof storage.createSignedUrls==='function'&&batch.length>1){
   for(let i=0;i<batch.length;i+=50){const group=batch.slice(i,i+50);if(!active()){for(const [path,entry]of group)fail(path,entry,Error('账号已变化'));continue;}try{
    const {data,error}=await storage.createSignedUrls(group.map(([path])=>path),ttl);
    const urls=new Map((data||[]).map(row=>[row.path,row]));
    for(const [path,entry]of group){const row=urls.get(path);finish(path,entry,row?.signedUrl,error||row?.error);}
   }catch(error){for(const [path,entry]of group)fail(path,entry,error);}}
  }else await Promise.all(batch.map(async([path,entry])=>{try{const {data,error}=await storage.createSignedUrl(path,ttl);finish(path,entry,data?.signedUrl,error);}catch(error){fail(path,entry,error);}}));
 }
 return {
  get(path,{refresh=false}={}){
   if(!active())return Promise.reject(Error('账号已变化'));
   if(typeof path!=='string'||!path)return Promise.reject(Error('照片路径无效'));
   let entry=entries.get(path);
   if(refresh&&entry){this.invalidate(path);entry=null;}
   if(entry?.pending)return entry.promise;
   if(entry?.url&&entry.expires>now())return Promise.resolve(entry.url);
   entry={pending:true,started:false};entry.promise=new Promise((resolve,reject)=>{entry.resolve=resolve;entry.reject=reject;});entries.set(path,entry);
   if(!queued){queued=true;queueMicrotask(()=>void flush());}return entry.promise;
  },
  invalidate(path){const entry=entries.get(path);entries.delete(path);if(entry?.pending)entry.reject(Error('照片请求已刷新'));},
  clear(){for(const entry of entries.values())if(entry.pending)entry.reject(Error('账号已变化'));entries.clear();},
 };
}
