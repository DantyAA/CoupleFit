import {MEALS, MEMBERS, REQUIRED_TASKS, evaluateDailyTasks, shanghaiClock, summarizeDailyMonth} from './health-daily-tasks.mjs';

const get=id=>document.getElementById(id);
const checker=get('dailyTaskForm');
const month=get('taskMonth');
const owner=get('who');
get('bodyMeasurementLink').addEventListener('click',()=>{
  get('bodyMeasurement').open=true;
});
const openStore=new Promise((resolve,reject)=>{
  const request=indexedDB.open('couplefit-daily-tasks',1);
  request.onupgradeneeded=()=>request.result.createObjectStore('entries',{keyPath:'id'});
  request.onsuccess=()=>resolve(request.result);
  request.onerror=()=>reject(request.error);
});
async function readPreview(){
  const db=await openStore;
  return new Promise((resolve,reject)=>{
    const request=db.transaction('entries').objectStore('entries').getAll();
    request.onsuccess=()=>resolve(request.result);
    request.onerror=()=>reject(request.error);
  });
}
async function savePreview(row){
  const db=await openStore;
  return new Promise((resolve,reject)=>{
    const tx=db.transaction('entries','readwrite');
    tx.objectStore('entries').put(row);
    tx.oncomplete=resolve;
    tx.onabort=()=>reject(tx.error);
  });
}
const labels={scheduled:'北京时间 23:00 自动测评',pending:'当天记录已截止，等待测评',queued:'已进入测评队列',processing:'正在生成测评',
  ready:'当日测评已生成',failed:'测评暂不可用，原记录保留',insufficient:'没有可用于测评的记录'};
let backend, current, editVersion=0, loadVersion=0, pending=false;
const groups=Object.entries({...MEALS,weight:'体重截图'}).map(([key,label])=>{
  const item=document.createElement('div');item.className='task-photo-group';
  item.innerHTML=`${key==='weight'?'':`<div class="task-meal-heading"><strong>${label}</strong><button type="button" aria-label="${label}没吃" aria-pressed="false">没吃</button></div>`}
    <label>${key==='weight'?label:label+'照片'}<input id="taskPhoto-${key}" name="taskPhoto-${key}" type="file" accept="image/jpeg,image/png,image/webp" multiple></label>
    <p class="task-note" aria-live="polite"></p>${key==='weight'?'':`<label>${label}说明（选填）<textarea id="taskNotes-${key}" maxlength="400" rows="2"></textarea></label>`}`;
  get(key==='weight'?'dailyWeightField':'dailyMealFields').append(item);
  const input=item.querySelector('input'),note=item.querySelector('p'),description=item.querySelector('textarea'),skip=item.querySelector('button');
  const group={key,label,input,note,description,skip};
  input.addEventListener('change',()=>paintPhotoCount(group));
  skip?.addEventListener('click',()=>{
    editVersion++;
    skip.setAttribute('aria-pressed',String(!isSkipped(group)));
    paintPhotoCount(group);
  });
  return group;
});
function isSkipped({skip}){return skip?.getAttribute('aria-pressed')==='true';}
function photosOf(tasks,key){return key==='weight'?tasks?.weightPhotos??[]:tasks?.meals?.[key]?.photos??[];}
function paintPhotoCount(group){
  const {key,input,note}=group, skipped=isSkipped(group);
  input.closest('label').hidden=skipped;
  input.disabled=skipped;
  note.textContent=skipped?'已标记没吃，无需照片':
    `已保存 ${photosOf(current?.tasks,key).length} 张`+(input.files.length?`，待保存 ${input.files.length} 张`:'');
}

const homeDate=new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',month:'long',day:'numeric',weekday:'long'});
let homeProgressKey;
function paintHome({day,preview,enabled,todayProgress,error}){
  const date=get('healthToday');
  if(date.dateTime!==day){
    date.dateTime=day;
    date.textContent=homeDate.format(new Date(day+'T00:00:00+08:00'));
  }
  const source=get('homeCheckinSource');
  const label=error?'读取失败，请稍后重试':enabled===false?'打卡尚未开放':!todayProgress?'进度暂不可用':preview?'本机记录':'云端记录';
  if(source.textContent!==label)source.textContent=label;
  const progress=enabled===false?{}:todayProgress;
  const counts=MEMBERS.map(member=>progress?.[member]);
  const key=JSON.stringify(counts);
  if(key===homeProgressKey)return;
  homeProgressKey=key;
  get('homeCheckinMembers').querySelectorAll('.health-member').forEach((item,index)=>{
    const count=counts[index],total=item.querySelector('.member-total');
    total.textContent=Number.isInteger(count)?`${count} / 3 项`:'—';
    item.querySelectorAll('.member-meter i').forEach((segment,i)=>segment.toggleAttribute('data-filled',i<count));
  });
}

function paintReport({day,summaries,review,preview}){
  get('taskAutoState').textContent=preview
    ? (shanghaiClock().afterCutoff?'本机记录已截止。在线自动测评待启用。':'北京时间 23:00 截止。本机试算可用，在线自动测评待启用。')
    : (labels[review?.status]??labels.pending);
  get('taskReviewDate').textContent=day;
  const report=get('taskReviewResult');
  report.replaceChildren();
  if(review?.status==='ready'&&typeof review.report?.summary==='string'){
    const add=text=>{const p=document.createElement('p');p.textContent=text;report.append(p);};
    const names={...REQUIRED_TASKS,condition:'身体感受',activity:'运动'};
    add(review.report.summary);
    for(const item of review.report.observations??[])add(names[item.field]+' · '+item.text);
    if(review.report.next_step)add('明日可选 · '+review.report.next_step);
    if(review.report.missing?.length)add('尚未记录 · '+review.report.missing.map(field=>names[field]).join('、'));
  }
  get('taskMonthResults').replaceChildren(...summaries.map(({member,amount,missingCount,days})=>{
    const section=document.createElement('article');section.className='task-month-member';
    const h=document.createElement('h3');h.textContent=member;
    const total=document.createElement('p');total.textContent=`缺交 ${missingCount} 项 · ¥${amount}`;
    section.append(h,total);
    if(days.length){
      const details=document.createElement('details'),summary=document.createElement('summary');
      summary.textContent='按日查看';details.append(summary);
      for(const entry of days){const p=document.createElement('p');p.textContent=entry.day+' · '+entry.missing.map(k=>
        (REQUIRED_TASKS[k]??(k==='condition'?'身体感受':'缺项'))+(k==='meals'&&entry.missingMeals?.length?'（缺'+entry.missingMeals.map(meal=>MEALS[meal]).join('、')+'）':'')).join('、')+' · ¥'+entry.amount;details.append(p);}
      section.append(details);
    }
    return section;
  }));
}

function paintForm(snapshot){
  const {tasks,afterCutoff,enabled,day,preview}=snapshot;
  const normalized=evaluateDailyTasks(tasks);
  get('taskDate').textContent=day+' · 北京时间 23:00 截止'+(preview?' · 本机试算':'');
  get('taskProgress').textContent=`已保存 ${3-normalized.missing.length}/3 项必交`;
  get('taskSleep').value=tasks.sleep??'';
  get('taskActivity').value=tasks.activity??'';
  get('cycleTask').hidden=snapshot.member!=='女方';
  get('taskPeriod').value=snapshot.member==='女方'?tasks.period??'':'';
  for(const group of groups){
    group.input.value='';
    group.skip?.setAttribute('aria-pressed',String(tasks.meals?.[group.key]?.skipped===true));
    if(group.description)group.description.value=tasks.meals?.[group.key]?.notes??'';
    paintPhotoCount(group);
  }
  get('taskFields').disabled=!enabled||afterCutoff;
}

async function readCurrent(){
  const clock=shanghaiClock(), selectedMonth=month.value||clock.day.slice(0,7);
  if(backend)return backend.read(selectedMonth);
  const rows=await readPreview();
  const today=rows.find(row=>row.member===owner.value&&row.day===clock.day);
  const tasks=today?evaluateDailyTasks(today.tasks).tasks:evaluateDailyTasks().tasks;
  const todayProgress=Object.fromEntries(MEMBERS.map(member=>[member,
    3-evaluateDailyTasks(rows.find(row=>row.member===member&&row.day===clock.day)?.tasks).missing.length]));
  const splitDay=rows.filter(row=>row.filesByKind).map(row=>row.day).sort()[0]??clock.day;
  const summaries=summarizeDailyMonth({month:selectedMonth,startDay:rows.map(row=>row.day).sort()[0],splitDay,clock,
    entries:(member,day)=>{
      const row=rows.find(entry=>entry.member===member&&entry.day===day);
      return row?{...row.tasks,photos:(row.legacyFiles??row.files??[]).map(file=>file.name)}:null;
    }});
  return {...clock,member:owner.value,enabled:true,tasks,summaries,todayProgress,
    filesByKind:today?.filesByKind??{},legacyFiles:today?.legacyFiles??today?.files??[],preview:true};
}
async function refresh({form=true}={}){
  const version=++loadVersion, draft=editVersion;
  try{
    const snapshot=await readCurrent();
    if(version!==loadVersion)return;
    paintHome(snapshot);
    paintReport(snapshot);
    if(form&&draft===editVersion){current=snapshot;paintForm(snapshot);}
    else if(snapshot.afterCutoff)get('taskFields').disabled=true;
  }catch{
    if(version===loadVersion){
      paintHome({...shanghaiClock(),error:true});
      get('taskAutoState').textContent='暂时无法读取任务记录。';
      if(form){current=null;get('taskFields').disabled=true;get('taskFeedback').textContent='暂时无法读取今日任务。';}
    }
  }
}
checker.addEventListener('input',()=>{editVersion++;});
checker.addEventListener('submit',async event=>{
  event.preventDefault();
  if(!current||pending||shanghaiClock().afterCutoff||shanghaiClock().day!==current.day)return;
  const status=get('taskFeedback'), snapshot=current, host=backend, draft=editVersion;
  const selected=Object.fromEntries(groups.map(group=>[group.key,isSkipped(group)?[]:Array.from(group.input.files)]));
  if(groups.some(({key})=>photosOf(snapshot.tasks,key).length+selected[key].length>3) ||
      Object.values(selected).flat().some(f=>!['image/jpeg','image/png','image/webp'].includes(f.type)||f.size>8388608)){
    status.textContent='每餐与体重截图各最多保存 3 张。请使用单张不超过 8 MB 的 JPG、PNG 或 WebP。';return;
  }
  const meals=Object.fromEntries(groups.filter(group=>group.description).map(group=>[group.key,{
    photos:photosOf(snapshot.tasks,group.key),notes:group.description.value,skipped:isSkipped(group),
  }]));
  const values={sleep:get('taskSleep').value,meals,weightPhotos:photosOf(snapshot.tasks,'weight'),
    condition:snapshot.tasks.condition,activity:get('taskActivity').value,
    period:snapshot.member==='女方'?get('taskPeriod').value:null};
  pending=true;get('saveDailyTasks').disabled=true;
  try{
    if(host)await host.save(snapshot.day,values,selected);
    else {
      const filesByKind=Object.fromEntries(await Promise.all(groups.map(async ({key})=>{
        const files=await Promise.all(selected[key].map(async file=>({
          name:file.name,type:file.type,bytes:await file.arrayBuffer(),
        })));
        return [key,[...(snapshot.filesByKind[key]??[]),...files]];
      })));
      for(const key of Object.keys(MEALS))values.meals[key].photos=filesByKind[key].map(file=>file.name);
      values.weightPhotos=filesByKind.weight.map(file=>file.name);
      const clock=shanghaiClock();
      if(clock.day!==snapshot.day||clock.afterCutoff||backend!==host)throw Error('Daily window changed');
      await savePreview({id:snapshot.day+'|'+snapshot.member,day:snapshot.day,member:snapshot.member,
        tasks:evaluateDailyTasks(values).tasks,filesByKind,legacyFiles:snapshot.legacyFiles});
    }
    if(host===backend&&snapshot.member===owner.value){
      status.textContent='今日记录已保存。';
      await refresh({form:draft===editVersion});
    }
  }catch{status.textContent='保存失败，请检查时间或网络后重试。';}
  finally{pending=false;get('saveDailyTasks').disabled=false;}
});
month.value=shanghaiClock().day.slice(0,7);
month.addEventListener('change',()=>void refresh({form:false}));
document.querySelector('nav [data-tab=race]').addEventListener('click',()=>void refresh({form:false}));
owner.addEventListener('change',()=>void refresh());
window.addEventListener('storage',()=>void refresh({form:false}));
window.addEventListener('focus',()=>void refresh({form:false}));
window.cfSetDailyTaskBackend=value=>{backend=value;current=null;void refresh();};
if(window.cfDailyTaskBackend)backend=window.cfDailyTaskBackend;
void refresh();
setInterval(()=>void refresh({form:false}),60000);
