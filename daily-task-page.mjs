import {setDailyMessageBackend,dayMessageButton} from './daily-messages.mjs';
import {renderDailyReport} from './daily-report-view.mjs';
import {PHOTO_ACCEPT,canPreparePhoto,preparePhoto} from './photo-upload.mjs';
import {MEALS, MEMBERS, REQUIRED_TASKS, evaluateDailyTasks, shanghaiClock} from './health-daily-tasks.mjs';

const get=id=>document.getElementById(id);
const checker=get('dailyTaskForm');
const saveButton=get('saveDailyTasks');
const saveLabel=saveButton.querySelector('[data-save-label]');
const sparks=checker.querySelector('.check-sparks');
const month=get('taskMonth');
const owner=get('who');
const recordMonth=get('recordMonth');
const historyPanel=get('pairRecordResults');
let backend, current, celebrationTimer, editVersion=0, loadVersion=0, pending=false, accountVersion=0;
const photoTypes=['image/jpeg','image/png','image/webp'];
const groups=Object.entries({...MEALS,weight:'体重与体脂截图'}).map(([key,label])=>{
  const item=document.createElement('div');item.className='task-photo-group';
  item.dataset.kind=key;
  const weight=key==='weight';
  item.innerHTML=`<div class="task-meal-heading">${weight?`<h2>${label} <small>必交</small></h2>`:
    `<h3>${label}</h3><button type="button" aria-label="${label}没吃" aria-pressed="false"><span aria-hidden="true"></span>没吃</button>`}</div>
    <label class="check-upload"><span class="check-upload-icon" aria-hidden="true">+</span>
     <span>上传${weight?label:label+'照片'}</span>
     <input aria-describedby="photo-count-${key}" id="taskPhoto-${key}" name="taskPhoto-${key}" type="file" accept="${PHOTO_ACCEPT}" multiple>
    </label>
    <div class="check-thumbs" hidden></div><p class="task-note" id="photo-count-${key}" role="status"></p>
    ${weight?'':`<label class="check-notes">${label}说明（选填）<textarea id="taskNotes-${key}" name="taskNotes-${key}" maxlength="400" rows="2" placeholder="例如鸡蛋和牛奶…"></textarea></label>`}`;
  get(key==='weight'?'dailyWeightField':'dailyMealFields').append(item);
  const input=item.querySelector('input'),note=item.querySelector('p'),description=item.querySelector('textarea'),skip=item.querySelector('button');
  const group={key,label,item,input,note,description,skip,thumbs:item.querySelector('.check-thumbs'),urls:[]};
  input.addEventListener('change',()=>{markDraft();paintPhotoCount(group);});
  skip?.addEventListener('click',()=>{
    markDraft();
    skip.setAttribute('aria-pressed',String(!isSkipped(group)));
    paintPhotoCount(group);
  });
  return group;
});
function isSkipped({skip}){return skip?.getAttribute('aria-pressed')==='true';}
function photosOf(tasks,key){return key==='weight'?tasks?.weightPhotos??[]:tasks?.meals?.[key]?.photos??[];}
function paintPhotoCount(group){
  const {key,input,note,item,thumbs}=group, skipped=isSkipped(group);
  const paths=photosOf(current?.tasks,key),saved=paths.length;
  input.closest('label').hidden=skipped;
  input.disabled=skipped;
  item.dataset.state=skipped?'skipped':input.files.length?'selected':saved?'saved':'empty';
  note.textContent=skipped?'已标记没吃，无需照片':
    `已保存 ${saved} 张`+(input.files.length?`，待保存 ${input.files.length} 张`:'');
  group.urls.forEach(url=>URL.revokeObjectURL(url));
  group.urls=[];
  const files=skipped?[]:Array.from(input.files).filter(canPreparePhoto).slice(0,3);
  thumbs.hidden=!files.length&&!saved;
  thumbs.replaceChildren(...files.map(file=>{
    const img=new Image(64,64);
    img.alt=file.name;
    img.src=URL.createObjectURL(file);
    group.urls.push(img.src);
    return img;
  }));
  for(const path of paths)thumbs.append(savedPhotoCard(group,path));
}

let photoDialog;
function savedPhotoCard(group,path){
 const card=document.createElement('div');card.className='saved-photo-card';
 const view=document.createElement('button');view.type='button';view.textContent='查看已保存照片';
 view.onclick=()=>void showPhoto(backend,path,group.label+'照片');card.append(view);
 if(backend?.removePhoto){
  const remove=document.createElement('button');remove.type='button';remove.textContent='删除照片';
  remove.onclick=async()=>{
   const host=backend,day=current?.day,account=accountVersion;
   if(pending||!day||!confirm('删除这张已保存照片？删除后该项打卡进度可能改变。'))return;
   pending=true;remove.disabled=true;saveButton.disabled=true;
   try{
    const result=await host.removePhoto(day,group.key,path,photosOf(current.tasks,group.key));
    if(host!==backend||account!==accountVersion)return;
    current=result;paintHome(result);paintSummary(result);
    const complete=3-evaluateDailyTasks(result.tasks).missing.length;
    get('taskProgress').textContent=`已保存 ${complete}/3 项必交`;get('taskScore').textContent=`${complete}/3`;
    get('taskScore').parentElement.querySelectorAll('i').forEach((segment,index)=>segment.toggleAttribute('data-filled',index<complete));
    paintPhotoCount(group);get('taskFeedback').textContent='照片已从打卡移除，存储清理会自动重试。';
   }catch(error){if(host===backend&&account===accountVersion)get('taskFeedback').textContent=error?.code==='40001'?'照片已被另一设备修改，请刷新后重试。':'未能删除照片，请稍后重试。';}
   finally{pending=false;remove.disabled=false;saveButton.disabled=false;}
  };card.append(remove);
 }
 return card;
}
async function showPhoto(host,path,label){
 if(!host)return;
 photoDialog?.close();photoDialog?.remove();
 const dialog=document.createElement('dialog');photoDialog=dialog;dialog.className='task-photo-viewer';
 const close=document.createElement('button');close.type='button';close.textContent='关闭照片';close.onclick=()=>dialog.close();
 const status=document.createElement('p');status.textContent='正在读取照片…';dialog.append(close,status);document.body.append(dialog);dialog.showModal();
 dialog.addEventListener('close',()=>{dialog.remove();if(photoDialog===dialog)photoDialog=null;},{once:true});
 try{
  const url=await host.photo(path);
  if(host!==backend||!dialog.open)return;
  const img=new Image();img.alt=label;img.src=url;
  img.onload=()=>{if(dialog.open)status.remove();};
  img.onerror=()=>{status.textContent='照片读取失败，请关闭后重新打开。';img.remove();};dialog.append(img);
 }catch{if(dialog.open)status.textContent='照片读取失败，请关闭后重新打开。';}
}

const homeDate=new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',month:'long',day:'numeric',weekday:'long'});
let homeProgressKey;
function paintHome({day,enabled,todayProgress,error}){
  const date=get('healthToday');
  if(date.dateTime!==day){
    date.dateTime=day;
    date.textContent=homeDate.format(new Date(day+'T00:00:00+08:00'));
  }
  const source=get('homeCheckinSource');
  const label=error?'读取失败，请稍后重试':enabled===false?'打卡尚未开放':!todayProgress?'进度暂不可用':'云端记录';
  if(source.textContent!==label)source.textContent=label;
  const progress=enabled===false?{}:todayProgress;
  const counts=MEMBERS.map(member=>progress?.[member]);
  const members=get('homeCheckinMembers').querySelectorAll('.health-member');
  members.forEach((item,index)=>{
    if(!item.querySelector('.pair-avatar'))item.querySelector('strong').prepend(memberAvatar(MEMBERS[index],44));
  });
  const key=JSON.stringify(counts);
  if(key===homeProgressKey)return;
  homeProgressKey=key;
  members.forEach((item,index)=>{
    const count=counts[index],total=item.querySelector('.member-total');
    total.textContent=Number.isInteger(count)?`${count} / 3 项`:'—';
    item.querySelectorAll('.member-meter i').forEach((segment,i)=>segment.toggleAttribute('data-filled',i<count));
  });
}

const money=new Intl.NumberFormat('zh-CN',{style:'currency',currency:'CNY',maximumFractionDigits:0});
function memberAvatar(member,size=40){
  const frame=document.createElement('span');
  const img=new Image(size,size);
  img.alt='';
  img.src='./assets/2d/avatar-'+(member==='女方'?'female':'male')+'.webp';
  frame.className='pair-avatar';
  frame.style.setProperty('--avatar-size',size+'px');
  frame.append(img);
  return frame;
}
function paintSummary({summaries,enabled,ai}){
  get('taskMonthStatus').textContent=!enabled?'两人完成身份绑定后开始统计。':ai?`北京时间 23:00 后按已保存打卡生成 AI 日报 · 今日调用 ${ai.dayCalls}/${ai.dailyLimit} · 本月 ${ai.monthCalls}/${ai.monthlyLimit}${ai.enabled?'':' · 自动分析暂停'}。失败或待复核时保留原始资料。`:'';
  get('taskMonthResults').replaceChildren(...summaries.map(({member,amount,missingCount,days})=>{
    const section=document.createElement('article');section.className='task-month-member';
    const h=document.createElement('h2');h.append(memberAvatar(member),member);
    const total=document.createElement('p');total.className='month-total';total.textContent=money.format(amount);
    const count=document.createElement('p');count.textContent=`缺交 ${missingCount} 项`;
    section.append(h,total,count);
    if(days.length){
      const details=document.createElement('details'),summary=document.createElement('summary');
      summary.textContent='查看逐日明细';details.append(summary);
      for(const entry of days){const p=document.createElement('p');p.textContent=entry.day+' · '+entry.missing.map(k=>
        (REQUIRED_TASKS[k]??(k==='condition'?'身体感受':'缺项'))+(k==='meals'&&entry.missingMeals?.length?'（缺'+entry.missingMeals.map(meal=>MEALS[meal]).join('、')+'）':'')).join('、')+' · '+money.format(entry.amount);details.append(p);}
      section.append(details);
    }
    return section;
  }));
}

function paintForm(snapshot){
  const {tasks,afterCutoff,enabled,day}=snapshot;
  const normalized=evaluateDailyTasks(tasks);
  const complete=afterCutoff&&Number.isInteger(snapshot.todayProgress?.[snapshot.member])?snapshot.todayProgress[snapshot.member]:3-normalized.missing.length;
  get('taskDate').textContent=homeDate.format(new Date(day+'T00:00:00+08:00'))+(afterCutoff?' · 今日已截止':'');
  get('taskProgress').textContent=`已保存 ${complete}/3 项必交`;
  get('taskScore').textContent=`${complete}/3`;
  get('taskScore').parentElement.querySelectorAll('i').forEach((segment,index)=>segment.toggleAttribute('data-filled',index<complete));
  get('taskSleep').value=tasks.sleep??'';
  get('taskActivity').value=tasks.activity??'';
  get('cycleTask').hidden=snapshot.member!=='女方';
  get('taskPeriod').value=snapshot.member==='女方'?tasks.period??'off':'';
  for(const group of groups){
    group.input.value='';
    group.skip?.setAttribute('aria-pressed',String(tasks.meals?.[group.key]?.skipped===true));
    if(group.description)group.description.value=tasks.meals?.[group.key]?.notes??'';
    paintPhotoCount(group);
  }
  get('taskFields').disabled=!enabled||afterCutoff;
  delete checker.dataset.dirty;
}

async function refresh({form=true}={}){
  const host=backend,version=++loadVersion,draft=editVersion;
  if(!host)return;
  try{
    const snapshot=await host.read(month.value||shanghaiClock().day.slice(0,7));
    if(version!==loadVersion)return;
    paintHome(snapshot);
    paintSummary(snapshot);
    if(form&&draft===editVersion){current=snapshot;paintForm(snapshot);}
    else if(snapshot.afterCutoff)get('taskFields').disabled=true;
  }catch{
    if(version===loadVersion){
      paintHome({...shanghaiClock(),error:true});
      get('taskMonthStatus').textContent='读取失败，请检查网络后重试。';
      get('taskMonthResults').replaceChildren();
      if(form){current=null;get('taskFields').disabled=true;get('taskFeedback').textContent='暂时无法读取今日任务。';}
    }
  }
}
function clearSaveFeedback(){
  if(pending)return;
  checker.removeAttribute('data-save-state');
  saveLabel.textContent='保存今日记录';
  get('taskFeedback').textContent='';
}
function markDraft(){editVersion++;checker.dataset.dirty='true';clearSaveFeedback();}
checker.addEventListener('input',markDraft);
// Some native mobile controls report change without input. Both signals protect drafts.
checker.addEventListener('change',markDraft);
checker.addEventListener('submit',async event=>{
  event.preventDefault();
  if(!backend||!current||pending||shanghaiClock().afterCutoff||shanghaiClock().day!==current.day)return;
  const status=get('taskFeedback'), snapshot=current, host=backend, draft=editVersion, account=accountVersion;
  const active=()=>host===backend&&account===accountVersion&&snapshot.member===owner.value;
  const selected=Object.fromEntries(groups.map(group=>[group.key,isSkipped(group)?[]:Array.from(group.input.files)]));
  if(groups.some(({key})=>photosOf(snapshot.tasks,key).length+selected[key].length>3) ||
      Object.values(selected).flat().some(f=>!canPreparePhoto(f)||f.size>40*1024*1024)){
    checker.dataset.saveState='error';
    status.textContent='每餐与体重截图各最多保存 3 张。支持 JPG、PNG、WebP 和 HEIC 实况照片静态帧，原图不超过 40 MB。';return;
  }
  const meals=Object.fromEntries(groups.filter(group=>group.description).map(group=>[group.key,{
    photos:photosOf(snapshot.tasks,group.key),notes:group.description.value,skipped:isSkipped(group),
  }]));
  const values={sleep:get('taskSleep').value,meals,weightPhotos:photosOf(snapshot.tasks,'weight'),
    condition:snapshot.tasks.condition,activity:get('taskActivity').value,
    period:snapshot.member==='女方'?get('taskPeriod').value:null};
  pending=true;
  sparks.removeAttribute('data-celebrate');
  saveButton.disabled=true;
  checker.dataset.saveState='saving';
  saveLabel.textContent='保存中…';
  status.textContent='';
  try{
    const prepared={};
    for(const [kind,files] of Object.entries(selected)){prepared[kind]=[];for(const file of files){prepared[kind].push(await preparePhoto(file));if(!active())return;}}
    await host.save(snapshot.day,values,prepared);
    if(active()){
      status.textContent='今日记录已保存。';
      checker.dataset.saveState='saved';
      if(!checker.closest('[hidden]')&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
        clearTimeout(celebrationTimer);
        sparks.dataset.celebrate='';
        celebrationTimer=setTimeout(()=>sparks.removeAttribute('data-celebrate'),460);
      }
      saveLabel.textContent='保存今日记录';
      await refresh({form:draft===editVersion});
      if(!historyPanel.closest('[hidden]'))void refreshHistory();
    }
  }catch(error){
    if(active()){
      checker.dataset.saveState='error';
      status.textContent=error?.message?.startsWith('照片')||error?.message?.startsWith('原图')||error?.message?.startsWith('请选择')?error.message:'保存失败，请检查时间或网络后重试。';
    }
  }finally{
    pending=false;
    saveButton.disabled=false;
    saveLabel.textContent='保存今日记录';
    if(checker.dataset.saveState==='saving')checker.removeAttribute('data-save-state');
  }
});
let historyVersion=0, displayedHistoryMonth;
const historyRetry=document.createElement("button");
historyRetry.type="button";historyRetry.textContent="重新读取记录与日报";historyRetry.hidden=true;
historyRetry.onclick=()=>void refreshHistory();
get("pairRecordStatus").after(historyRetry);
function appendPhotoLinks(host,paths,entry,container){
  if(!paths.length)return;
  const images=document.createElement('div');
  images.className='record-images';
  for(const path of paths){
    const button=document.createElement('button');button.type='button';button.textContent='查看照片';
    button.addEventListener('click',async()=>{
      button.disabled=true;
      try{
        const url=await host.photo(path);
        if(host!==backend||!button.isConnected)return;
        const img=new Image(96,96);
        img.alt=entry+'照片';img.src=url;img.tabIndex=0;img.style.cursor='zoom-in';img.addEventListener('click',()=>void showPhoto(host,path,entry+'照片'));img.addEventListener('keydown',event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();void showPhoto(host,path,entry+'照片');}});
        img.addEventListener('error',()=>{button.disabled=false;button.textContent='重试照片';img.replaceWith(button);},{once:true});
        button.replaceWith(img);
      }catch{button.disabled=false;button.textContent='重试照片';}
    });
    images.append(button);
  }
  container.append(images);
}
function appendDailyReports(reports,container){
 if(!Array.isArray(reports))return;
 const states={queued:'等待生成',processing:'AI 分析中',retry:'等待重试',failed:'生成失败，原始资料保留',needs_review:'请复核，原始资料保留',ready:'正式日报'};
 for(const row of reports){
  const detail=document.createElement('details');detail.className='pair-record daily-report';
  const summary=document.createElement('summary');summary.append(memberAvatar(row.member),`${row.member} · ${row.day} · ${states[row.status]||'状态待确认'}`);detail.append(summary);
  detail.append(renderDailyReport(row),dayMessageButton(row.day));
  container.append(detail);
 }
}

async function refreshHistory(){
  const host=backend,version=++historyVersion,status=get('pairRecordStatus');
  const requestedMonth=recordMonth.value;
  if(displayedHistoryMonth!==requestedMonth)historyPanel.replaceChildren();
  historyRetry.hidden=true;historyPanel.setAttribute('aria-busy','true');
  if(!host){historyPanel.removeAttribute('aria-busy');return;}
  status.textContent='读取双方记录与日报…';
  try{
    const results=await Promise.allSettled([host.records(requestedMonth),host.reports?host.reports(requestedMonth):Promise.reject(new Error('reports unavailable'))]);
    if(version!==historyVersion||host!==backend)return;
    const failed=results.map((result,i)=>result.status==='rejected'?['打卡记录','AI 日报'][i]:null).filter(Boolean);
    historyRetry.hidden=!failed.length;
    if(failed.length===2){status.textContent='记录和日报暂时读取失败，请重试。';return;}
    const records=results[0].status==='fulfilled'?results[0].value:[];
    const reports=results[1].status==='fulfilled'?results[1].value:[];
    const content=document.createDocumentFragment();
    appendDailyReports(reports,content);
    status.textContent=failed.length?failed.join('、')+'暂时读取失败，已显示读取成功的内容。请重试。':records.length||reports?.length?'':'本月还没有已保存的打卡或日报。';
    for(const row of records){
      const detail=document.createElement('details'),summary=document.createElement('summary');
      detail.className='pair-record';
      const date=document.createElement('time');date.dateTime=row.day;date.textContent=row.day;
      summary.append(memberAvatar(row.member),row.member,date);detail.append(summary);
      const add=(name,text)=>{const p=document.createElement('p');p.textContent=name+' · '+text;detail.append(p);};
      if(row.sleep!=null)add('睡眠',row.sleep+' 小时');
      for(const [key,name] of Object.entries(MEALS)){
        const meal=row.meals?.[key];
        if(!meal?.skipped&&!meal?.notes&&!meal?.photos?.length)continue;
        add(name,[meal.skipped?'没吃':'',meal.notes].filter(Boolean).join(' · ')||'已上传照片');
        if(!meal.skipped)appendPhotoLinks(host,meal.photos??[],row.member+name,detail);
      }
      if(row.legacyMealPhotos?.length||row.legacyMealNotes){
        add('饮食',row.legacyMealNotes||'已上传照片');
        appendPhotoLinks(host,row.legacyMealPhotos??[],row.member+'饮食',detail);
      }
      if(row.weightPhotos?.length){
        add('体重与体脂','已上传截图');
        appendPhotoLinks(host,row.weightPhotos,row.member+'体重与体脂',detail);
      }
      if(row.activity)add('运动',row.activity);
      if(row.member==='女方'){const state=document.createElement('p');state.textContent=row.period==='on'?'生理期中':'非生理期';detail.append(state);}
      detail.append(dayMessageButton(row.day));
      content.append(detail);
    }
    historyPanel.replaceChildren(content);displayedHistoryMonth=requestedMonth;
  }catch{if(version===historyVersion&&host===backend){status.textContent='读取失败，请检查网络后重试。';historyRetry.hidden=false;}}
  finally{if(version===historyVersion&&host===backend)historyPanel.removeAttribute('aria-busy');}
}
const firstMonth=shanghaiClock().day.slice(0,7);
month.value=month.max=recordMonth.value=recordMonth.max=firstMonth;
month.addEventListener('change',()=>void refresh({form:false}));
recordMonth.addEventListener('change',()=>void refreshHistory());
document.querySelector('nav [data-tab=race]').addEventListener('click',()=>void refresh({form:false}));
document.querySelector('nav [data-tab=history]').addEventListener('click',()=>void refreshHistory());
window.addEventListener('cf-cloud-resumed',()=>{void refresh({form:!checker.dataset.dirty&&!pending});if(document.body.dataset.screen==='history')void refreshHistory();});
window.cfSetDailyTaskBackend=value=>{
  if(value===backend)return;
  setDailyMessageBackend(value);
  photoDialog?.close();backend=value;current=null;++loadVersion;++historyVersion;++accountVersion;++editVersion;
  get('taskFields').disabled=true;
  // Never retain a previous account's private draft, selected files, or progress.
  clearTimeout(celebrationTimer);sparks.removeAttribute('data-celebrate');
  delete checker.dataset.dirty;
  if(!pending)checker.removeAttribute('data-save-state');
  get('taskFeedback').textContent='';
  get('taskSleep').value='';get('taskActivity').value='';get('taskPeriod').value='';get('cycleTask').hidden=true;
  for(const group of groups){
    group.input.value='';group.skip?.setAttribute('aria-pressed','false');
    if(group.description)group.description.value='';
    paintPhotoCount(group);
  }
  get('taskProgress').textContent='进度暂不可用';get('taskScore').textContent='—';
  get('taskScore').parentElement.querySelectorAll('i').forEach(segment=>segment.removeAttribute('data-filled'));
  paintHome({...shanghaiClock(),todayProgress:null});
  historyPanel.replaceChildren();displayedHistoryMonth=null;historyRetry.hidden=true;historyPanel.removeAttribute('aria-busy');get('pairRecordStatus').textContent='';
  get('taskMonthResults').replaceChildren();get('taskMonthStatus').textContent='';
  const role=value?.role;
  get('memberIdentity').textContent=role??'';
  get('memberAvatar').replaceChildren(...(role?[memberAvatar(role)]:[]));
  if(role)owner.value=role;
  else clearSaveFeedback();
  if(!value)return;
  void refresh();
  if(document.body.dataset.screen==='history')void refreshHistory();
};
if(window.cfDailyTaskBackend)window.cfSetDailyTaskBackend(window.cfDailyTaskBackend);
setInterval(()=>{if(!document.hidden)void refresh({form:!current&&!checker.dataset.dirty&&!pending});},60000);
