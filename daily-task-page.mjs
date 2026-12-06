import {REQUIRED_TASKS, evaluateDailyTasks, shanghaiClock, summarizeDailyMonth} from './health-daily-tasks.mjs';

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
let selectedPhotos=[];
const fields=['taskSleep','taskMealNotes','taskCondition','taskActivity'];

function paintReport({day,summaries,review,preview}){
  get('taskAutoState').textContent=preview
    ? (shanghaiClock().afterCutoff?'本机记录已截止。在线自动测评待启用。':'北京时间 23:00 截止。本机试算可用，在线自动测评待启用。')
    : (labels[review?.status]??labels.pending);
  get('taskReviewDate').textContent=day;
  const report=get('taskReviewResult');
  report.replaceChildren();
  if(review?.status==='ready'&&typeof review.report?.summary==='string'){
    const add=text=>{const p=document.createElement('p');p.textContent=text;report.append(p);};
    const names={...REQUIRED_TASKS,activity:'运动'};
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
      for(const entry of days){const p=document.createElement('p');p.textContent=entry.day+' · '+entry.missing.map(k=>REQUIRED_TASKS[k]).join('、')+' · ¥'+entry.amount;details.append(p);}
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
  get('taskPhotoCount').textContent=`已保存 ${tasks.photos.length} 张照片`;
  get('taskSleep').value=tasks.sleep??'';
  get('taskMealNotes').value=tasks.mealNotes??'';
  get('taskCondition').value=tasks.condition??'';
  get('taskActivity').value=tasks.activity??'';
  selectedPhotos=[];get('taskPhotos').value='';
  get('taskFields').disabled=!enabled||afterCutoff;
}

async function readCurrent(){
  const clock=shanghaiClock(), selectedMonth=month.value||clock.day.slice(0,7);
  if(backend)return backend.read(selectedMonth);
  const rows=await readPreview();
  const today=rows.find(row=>row.member===owner.value&&row.day===clock.day);
  const tasks=today?{...today.tasks,photos:today.files.map(file=>file.name)}:evaluateDailyTasks().tasks;
  const summaries=summarizeDailyMonth({month:selectedMonth,startDay:rows.map(row=>row.day).sort()[0],clock,
    entries:(member,day)=>{
      const row=rows.find(entry=>entry.member===member&&entry.day===day);
      return row?{...row.tasks,photos:row.files.map(file=>file.name)}:null;
    }});
  return {...clock,member:owner.value,enabled:true,tasks,summaries,files:today?.files??[],preview:true};
}
async function refresh({form=true}={}){
  const version=++loadVersion, draft=editVersion;
  try{
    const snapshot=await readCurrent();
    if(version!==loadVersion)return;
    paintReport(snapshot);
    if(form&&draft===editVersion){current=snapshot;paintForm(snapshot);}
    else if(snapshot.afterCutoff)get('taskFields').disabled=true;
  }catch{
    if(version===loadVersion){
      get('taskAutoState').textContent='暂时无法读取任务记录。';
      if(form){current=null;get('taskFields').disabled=true;get('taskFeedback').textContent='暂时无法读取今日任务。';}
    }
  }
}
checker.addEventListener('input',()=>{editVersion++;});
get('taskPhotos').addEventListener('change',event=>{
  selectedPhotos=Array.from(event.target.files);
  get('taskPhotoCount').textContent=`已保存 ${current?.tasks.photos.length??0} 张，新增待保存 ${selectedPhotos.length} 张`;
});
checker.addEventListener('submit',async event=>{
  event.preventDefault();
  if(!current||pending||shanghaiClock().afterCutoff||shanghaiClock().day!==current.day)return;
  const status=get('taskFeedback'), snapshot=current, host=backend, draft=editVersion;
  if(snapshot.tasks.photos.length+selectedPhotos.length>9 ||
      selectedPhotos.some(f=>!['image/jpeg','image/png','image/webp'].includes(f.type)||f.size>8388608)){
    status.textContent='每天最多保存 9 张照片。请使用单张不超过 8 MB 的 JPG、PNG 或 WebP。';return;
  }
  const readings=Object.fromEntries(fields.map(id=>[id,get(id).value]));
  const values={sleep:readings.taskSleep,mealNotes:readings.taskMealNotes,condition:readings.taskCondition,activity:readings.taskActivity};
  pending=true;get('saveDailyTasks').disabled=true;
  try{
    if(host)await host.save(snapshot.day,values,snapshot.tasks.photos,selectedPhotos);
    else {
      const files=await Promise.all(selectedPhotos.map(async file=>({
        name:file.name,type:file.type,bytes:await file.arrayBuffer(),
      })));
      const clock=shanghaiClock();
      if(clock.day!==snapshot.day||clock.afterCutoff||backend!==host)throw Error('Daily window changed');
      await savePreview({id:snapshot.day+'|'+snapshot.member,day:snapshot.day,member:snapshot.member,
        tasks:evaluateDailyTasks(values).tasks,files:[...snapshot.files,...files]});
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
