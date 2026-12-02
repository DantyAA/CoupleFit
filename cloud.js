// Static source remains usable without a build; production bundles the SDK for offline startup.
let createClient;
try { ({createClient} = import.meta.env?.PROD
 ? await import('@supabase/supabase-js')
 : await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.90.0/+esm')); }
catch { document.getElementById('authStatus').textContent='云端组件暂不可用，当前记录仅保存在本机。'; document.getElementById('mode').textContent='本机模式 · 记录仅保存在本机，未同步'; }
if(createClient){
const sb=createClient('https://uaedhyqvaiazpvfsixqg.supabase.co','sb_publishable_Uwj6ZDUgUtkJ9w-UCinUCQ_wAglezjG');const $=id=>document.getElementById(id);let member=null,user=null,cloudRows=[];const msg=s=>$('authStatus').textContent=s;
async function loginState(){const {data,error}=await sb.auth.getUser();user=data?.user;if(!user){member=null;$('authForm').hidden=false;$('logout').hidden=true;$('who').disabled=false;$('mode').textContent='本机模式 · 记录仅保存在本机，未同步';msg(error&&error.name!=='AuthSessionMissingError'?'暂时无法确认云端登录，当前记录仅保存在本机。':'当前未登录，记录仅保存在本机。');return} $('authForm').hidden=true;$('logout').hidden=false;const r=await sb.from('cf_members').select('role').eq('user_id',user.id).maybeSingle();member=r.data;if(!member){msg('账号已登录，等待管理员绑定比赛身份。');$('mode').textContent='尚未绑定，不可上传云端';return} $('who').value=member.role;$('who').disabled=true;$('mode').textContent='云端同步 · '+member.role;msg('已登录：'+member.role);await refresh()}
$('authForm').onsubmit=async e=>{e.preventDefault();const {error}=await sb.auth.signInWithPassword({email:$('email').value,password:$('password').value});if(error)msg(error.message);else{$('password').value='';await loginState()}};
$('signup').onclick=async()=>{if(!$('authForm').reportValidity())return;const {error}=await sb.auth.signUp({email:$('email').value,password:$('password').value,options:{emailRedirectTo:location.origin+location.pathname}});$('password').value='';msg(error?error.message:'注册请求已提交，请检查邮箱并验证，再登录。')};
$('logout').onclick=async()=>{await sb.auth.signOut();location.reload()};
async function refresh(){const {data,error}=await sb.from('cf_records').select('*').order('day',{ascending:false});if(error){msg(error.message);return false}cloudRows=data;const el=$('history');el.replaceChildren();for(const r of data){const p=document.createElement('p');p.textContent=r.day+' · '+(r.user_id===user.id?member.role:member.role==='男方'?'女方':'男方')+' · '+r.weight+'斤 · 体脂 '+(r.fat??'未填');el.append(p);for(const path of (r.photos||[])){const b=document.createElement('button');b.textContent='查看截图';b.onclick=async()=>{const {data,error}=await sb.storage.from('cf-images').download(path);if(error){alert(error.message);return}const img=document.createElement('img');img.src=URL.createObjectURL(data);img.onload=()=>URL.revokeObjectURL(img.src);b.replaceWith(img)};el.append(b)}}$('latest').textContent='云端打卡 '+data.length+' 条';window.cfData.setCloudRecords(data.map(r=>({who:r.user_id===user.id?member.role:member.role==='男方'?'女方':'男方',own:r.user_id===user.id,date:r.day,weight:r.weight,fat:r.fat,muscle:r.muscle,water:r.water,sleep:r.sleep,period:r.period,unwell:r.unwell})));return true;}

$('form').addEventListener('submit',async e=>{if(!user)return;e.preventDefault();e.stopImmediatePropagation();if(!member){$('status').textContent='请等待账号绑定';return}const button=$('form').querySelector('button');button.disabled=true;const uploaded=[];let writeAttempted=false;try{const day=$('date').value;const current=await sb.from('cf_records').select('*').eq('user_id',user.id).eq('day',day);if(current.error||!Array.isArray(current.data))throw new Error('无法读取最新云端记录，请检查网络后重试。');if(current.data.length>1)throw new Error('当天存在多条记录，请先检查云端档案。');const old=current.data[0];if(old&&!confirm('更新当天记录并保留原截图？'))return;const photos=[...(old?.photos||[])];for(const f of $('photos').files){const path=user.id+'/'+day+'/'+crypto.randomUUID();const {error}=await sb.storage.from('cf-images').upload(path,f,{contentType:f.type});if(error)throw error;uploaded.push(path);photos.push(path)}const row={user_id:user.id,day,photos,notes:$('notes').value,period:$('period').checked,unwell:$('unwell').checked};for(const k of ['weight','fat','muscle','water','sleep'])row[k]=$(k).value?Number($(k).value):null;writeAttempted=true;const {error}=await sb.from('cf_records').upsert(row);if(error)throw error;uploaded.length=0;$('photos').value='';$('preview').replaceChildren();if($('photoCount'))$('photoCount').textContent='尚未选择截图';$('status').textContent='云端保存成功';try{if(!await refresh())$('status').textContent='云端保存成功，列表暂时无法刷新。'}catch{$('status').textContent='云端保存成功，列表暂时无法刷新。'}}catch(err){if(writeAttempted){$('status').textContent='云端保存结果暂未确认，请先检查当天记录再重试。'}else{if(uploaded.length){try{await sb.storage.from('cf-images').remove(uploaded)}catch{}}$('status').textContent='保存失败：'+err.message}}finally{button.disabled=false}},true);
$('export').addEventListener('click',async e=>{
 if(!user)return;e.stopImmediatePropagation();
 const button=$('export'),status=$('cloud-export-status');
 if(!member){status.textContent='账号尚未绑定，无法导出云端档案。';return}
 button.disabled=true;status.textContent='正在准备云端记录和截图…';
 try{
  const rows=[];let offset=0;
  for(;;){
   const result=await sb.from('cf_records').select('*').order('day',{ascending:false}).order('user_id',{ascending:true}).range(offset,offset+999);
   if(result.error||!Array.isArray(result.data))throw new Error('无法读取云端记录');
   if(!result.data.length)break;
   rows.push(...result.data);offset+=result.data.length;
  }
  const records=[];
  for(const row of rows){
   if(!Array.isArray(row.photos||[]))throw new Error('截图列表格式异常');
   const photoFiles=[];
   for(const path of (row.photos||[])){
    if(typeof path!=='string')throw new Error('截图路径格式异常');
    const {data,error}=await sb.storage.from('cf-images').download(path);
    if(error||!(data instanceof Blob))throw new Error('截图下载失败');
    const dataUrl=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(reader.error);reader.readAsDataURL(data)});
    photoFiles.push({path,dataUrl});
   }
   records.push({...row,photoFiles});
  }
  const backup={schemaVersion:1,exportedAt:new Date().toISOString(),records};
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(backup)],{type:'application/json'}));a.download='couplefit-cloud-backup.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
  status.textContent='云端记录和截图备份已生成。';
 }catch{status.textContent='云端备份未生成，请检查网络及截图访问权限后重试。'}finally{button.disabled=false}
},true);
await loginState();
}
