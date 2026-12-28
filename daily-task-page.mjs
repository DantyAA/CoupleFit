import {weekDays,activitySummary} from './energy-diary.mjs';
import {createJournalCalendar} from './journal-calendar.mjs';
import {previousScoreMonth} from './daily-score.mjs';
import {setHistoryEnergyBackend} from './daily-energy-history.mjs';
import {createSleepEditor} from './sleep-sessions.mjs';
import {setMealFeedbackBackend,setMealFeedbackSnapshot,markMealFeedbackDirty,refreshSavedEnergy,analyzeSavedMeals} from './meal-feedback.mjs';
import {setProfileBackend,displayName,displayAvatar,memberNameNode,MEMBER_DISPLAY_ORDER} from './pair-profiles.mjs';

import {setDailyMessageBackend,dayMessageButton} from './daily-messages.mjs';
import {renderDailyReport} from './daily-report-view.mjs';
import {PHOTO_ACCEPT,canPreparePhoto,preparePhoto} from './photo-upload.mjs';
import {FOOD_ENTRIES, MEALS, REQUIRED_TASKS, evaluateDailyTasks, shanghaiClock} from './health-daily-tasks.mjs';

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
const sleepEditor=createSleepEditor({day:()=>current?.day||shanghaiClock().day,changed:markDraft});
const photoTypes=['image/jpeg','image/png','image/webp'];
const groups=Object.entries({...FOOD_ENTRIES,weight:'体重与体脂截图'}).map(([key,label])=>{
  const item=document.createElement(key==='weight'?'div':'details');item.className='task-photo-group';
  item.dataset.kind=key;
  const weight=key==='weight',snack=key==='snack';
  item.innerHTML=`${weight?'':`<summary><span>${label}${snack?'（选填）':''}</span><span class="meal-completion" role="status">待记录</span><span class="meal-chevron" aria-hidden="true">⌄</span></summary><div class="meal-content">`}<div class="task-meal-heading">${weight?`<h2><span class="task-step" aria-hidden="true">03</span> ${label} <small>必交</small></h2>`:
    `<span class="task-note">${snack?'咖啡、饮料、零食都记在这里；选填，不影响三餐必交。':'有照片就传照片，这餐没吃可如实标记。'}</span>${snack?'':`<button type="button" aria-label="${label}没吃" aria-pressed="false"><span aria-hidden="true"></span>没吃</button>`}`}</div>
    <label class="check-upload"><span class="check-upload-icon" aria-hidden="true">+</span>
     <span>${weight?'上传体测截图':'添加照片'}</span>
     <input aria-label="上传${weight?'体重与体脂截图':label+'照片'}" aria-describedby="photo-count-${key}" id="taskPhoto-${key}" name="taskPhoto-${key}" type="file" accept="${PHOTO_ACCEPT}" multiple>
    </label>
    <div class="check-thumbs" hidden></div><p class="task-note" id="photo-count-${key}" role="status"></p>
    ${weight?'':`<label class="check-notes">${label}说明（选填）<textarea id="taskNotes-${key}" name="taskNotes-${key}" maxlength="400" rows="2" placeholder="例如食物、份量；加餐可记下午喝的咖啡…"></textarea></label>`}${weight?'':'</div>'}`;
  get(key==='weight'?'dailyWeightField':snack?'dailySnackField':'dailyMealFields').append(item);
  const input=item.querySelector('input'),note=item.querySelector('p'),description=item.querySelector('textarea'),skip=item.querySelector('button');
  const group={key,label,item,input,note,description,skip,thumbs:item.querySelector('.check-thumbs'),urls:[]};
  input.addEventListener('change',()=>{markDraft();paintPhotoCount(group);if(key!=='weight')markMealFeedbackDirty(key);});
  const onNotes=()=>{
    if(description.value.trim()&&isSkipped(group)){
      skip.setAttribute('aria-pressed','false');
      paintPhotoCount(group);
    }else paintMealProgress();
    markMealFeedbackDirty(key);
  };
  description?.addEventListener('input',onNotes);
  description?.addEventListener('change',onNotes);
  skip?.addEventListener('click',()=>{
    markDraft();
    skip.setAttribute('aria-pressed',String(!isSkipped(group)));
    paintPhotoCount(group);markMealFeedbackDirty(key);
  });
  return group;
});
function isSkipped({skip}){return skip?.getAttribute('aria-pressed')==='true';}
function photosOf(tasks,key){return key==='weight'?tasks?.weightPhotos??[]:tasks?.meals?.[key]?.photos??[];}
function paintPhotoCount(group){
  const {key,input,note,item,thumbs}=group, skipped=isSkipped(group);
  const paths=photosOf(current?.tasks,key),saved=paths.length;
  if(group.skip){const hasPhotos=saved>0||input.files.length>0;group.skip.closest('.task-meal-heading').hidden=hasPhotos&&!skipped;}
  input.closest('label').hidden=skipped;
  input.disabled=skipped;
  item.dataset.state=skipped?'skipped':input.files.length?'selected':saved?'saved':'empty';
  note.textContent=skipped?'已标记没吃，无需照片':
    `已保存 ${saved} 张`+(input.files.length?`，待保存 ${input.files.length} 张`:'');
  group.urls.forEach(url=>URL.revokeObjectURL(url));
  group.urls=[];
  const files=skipped?[]:Array.from(input.files).filter(canPreparePhoto).slice(0,3);
  thumbs.hidden=!files.length&&!saved;
  const previous=new Map(group.cardAccount===accountVersion?[...thumbs.querySelectorAll('.saved-photo-card')].map(card=>[card.photoPath,card]):[]);group.cardAccount=accountVersion;
  thumbs.replaceChildren(...files.map(file=>{
    const img=new Image(64,64);
    img.alt=file.name;
    img.src=URL.createObjectURL(file);
    group.urls.push(img.src);
    return img;
  }));
  for(const path of paths){thumbs.append(previous.get(path)||savedPhotoCard(group,path));previous.delete(path);}
  for(const card of previous.values())photoObserver?.unobserve(card.querySelector('button'));
  paintMealProgress();
}

const catHead='<span class="meal-cat-portrait"><img src="./assets/ui/meal-cat-head.webp" width="18" height="18" alt="" decoding="async"></span>';
get('mealCatProgress').innerHTML=Object.entries(MEALS).map(([key,label])=>`<span class="meal-cat" data-meal-cat="${key}" role="img" aria-label="${label}：待记录">${catHead}<b aria-hidden="true"></b></span>`).join('');
function paintMealProgress(){
 let saved=0,drafts=0;
 for(const group of groups){
  if(group.key==='weight')continue;
  const value=current?.tasks?.meals?.[group.key],complete=group.key==='snack'?!!(value?.notes||value?.photos?.length):!!(value?.skipped||value?.photos?.length||value?.caloriesReady);
  const dirty=group.input.files.length>0||isSkipped(group)!==!!value?.skipped||(group.description?.value||'')!==(value?.notes||'');
  const text=dirty?'待保存':complete?'已保存 ✓':group.key==='snack'?'选填':'待记录';
  const status=group.item.querySelector('.meal-completion');if(status)status.textContent=text;
  const head=document.querySelector(`[data-meal-cat="${group.key}"]`);
  if(head){head.setAttribute('aria-label',group.label+'：'+text);head.dataset.state=dirty?'draft':complete?'saved':'empty';head.querySelector('b').textContent=!dirty&&complete?'✓':'';if(complete)saved++;if(dirty)drafts++;}
 }
 get('mealProgressText').textContent=`云端已保存 ${saved}/3 餐${drafts?` · ${drafts} 餐修改待保存`:``}`;
}

const photoLoads=new WeakMap();
const photoObserver=typeof IntersectionObserver==='function'?new IntersectionObserver(entries=>{for(const entry of entries)if(entry.isIntersecting){photoObserver.unobserve(entry.target);photoLoads.get(entry.target)?.();}},{rootMargin:'120px'}):null;
function loadWhenVisible(target,load){photoLoads.set(target,load);queueMicrotask(()=>{if(!target.isConnected)return;if(photoObserver)photoObserver.observe(target);else void load();});}
let photoDialog;
function savedPhotoCard(group,path){
 const host=backend,account=accountVersion,day=current?.day;
 const card=document.createElement('div');card.className='saved-photo-card';card.photoPath=path;
 const view=document.createElement('button');view.type='button';view.className='saved-photo-preview';view.setAttribute('aria-label','查看已保存照片');
 const hint=document.createElement('span');hint.textContent='读取缩略图…';view.append(hint);
 const thumb=new Image(88,88);thumb.alt='';thumb.decoding='async';thumb.loading='lazy';
 const load=async()=>{
  hint.textContent='读取缩略图…';
  const timer=setTimeout(()=>{if(view.isConnected)hint.textContent='缩略图加载较慢，点击查看';},15000);
  try{const url=await host.photo(path);if(host!==backend||account!==accountVersion||!view.isConnected)return;
   thumb.onload=()=>{clearTimeout(timer);if(view.isConnected)hint.textContent='点击查看';};
   thumb.onerror=()=>{clearTimeout(timer);thumb.remove();hint.textContent='缩略图未加载，点击查看';};
   thumb.src=url;view.prepend(thumb);
  }catch{clearTimeout(timer);if(view.isConnected)hint.textContent='缩略图未加载，点击查看';}
 };
 const remove=host?.removePhoto?async(dialog,message,button)=>{
  if(pending||!day||host!==backend||account!==accountVersion||!confirm('删除这张已保存照片？删除后该项打卡进度可能改变。'))return;
  pending=true;button.disabled=true;saveButton.disabled=true;message.textContent='正在删除…';
  try{
   const result=await host.removePhoto(day,group.key,path,photosOf(current.tasks,group.key));
   if(host!==backend||account!==accountVersion)return;
   current=result;paintHome(result);paintSummary(result);setMealFeedbackSnapshot(result);
   const complete=3-evaluateDailyTasks(result.tasks).missing.length;
   get('taskProgress').textContent=`已保存 ${complete}/3 项必交`;get('diaryProgress').textContent=get('taskProgress').textContent+' · 北京时间 23:00 截止';get('taskScore').textContent=`${complete}/3`;
   get('taskScore').parentElement.querySelectorAll('i').forEach((segment,index)=>segment.toggleAttribute('data-filled',index<complete));
   paintPhotoCount(group);get('taskFeedback').textContent='照片已从打卡移除，存储清理会自动重试。';dialog.close();
  }catch(error){if(host===backend&&account===accountVersion)message.textContent=error?.code==='40001'?'照片已被另一设备修改，请关闭后刷新记录。':'未能删除照片，请重试。';}
  finally{pending=false;button.disabled=false;saveButton.disabled=false;}
 }:null;
 view.onclick=()=>void showPhoto(host,path,group.label+'照片',remove);card.append(view);
 // Run after this card is inserted; signed URLs remain memory-only and account-bound.
 if(host?.photo)loadWhenVisible(view,()=>void load());
 return card;
}
async function showPhoto(host,path,label,remove=null){
 if(!host)return;
 photoDialog?.close();photoDialog?.remove();
 const dialog=document.createElement('dialog');photoDialog=dialog;dialog.className='task-photo-viewer';
 const title=document.createElement('h2');title.id='taskPhotoTitle';title.textContent=label;dialog.setAttribute('aria-labelledby',title.id);
 const header=document.createElement('header');const close=document.createElement('button');close.type='button';close.textContent='关闭照片';close.onclick=()=>dialog.close();header.append(title,close);
 const status=document.createElement('p');status.setAttribute('role','status');status.textContent='正在读取照片…';dialog.append(header,status);document.body.append(dialog);dialog.showModal();
 dialog.addEventListener('close',()=>{dialog.remove();if(photoDialog===dialog)photoDialog=null;},{once:true});
 const area=document.createElement('div');dialog.append(area);
 const controls=document.createElement('footer');dialog.append(controls);
 const retry=document.createElement('button');retry.type='button';retry.textContent='重新加载照片';retry.hidden=true;controls.append(retry);
 if(remove){const button=document.createElement('button');button.type='button';button.className='photo-delete';button.textContent='删除这张照片';button.onclick=()=>void remove(dialog,status,button);controls.append(button);}
 const load=async(force=false)=>{
  retry.hidden=true;status.textContent='正在读取照片…';area.replaceChildren();
  try{
   const url=await host.photo(path,{refresh:force});if(host!==backend||!dialog.open)return;
   const img=new Image();img.alt=label;img.src=url;
   img.onload=()=>{if(dialog.open)status.textContent='';};
   img.onerror=()=>{if(dialog.open){status.textContent='照片暂时读取失败，请重试。';retry.hidden=false;img.remove();}};area.append(img);
  }catch{if(dialog.open){status.textContent='照片暂时读取失败，请重试。';retry.hidden=false;}}
 };
 retry.onclick=()=>void load(true);await load();
}

for(const link of document.querySelectorAll('[data-task-focus]'))link.addEventListener('click',event=>{
 event.preventDefault();document.querySelector('nav [data-tab=check]').click();
 const target=get(link.dataset.taskFocus);if(!target.matches('input'))target.tabIndex=-1;
 target.scrollIntoView({block:'center'});target.focus({preventScroll:true});
});
const homeDate=new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',month:'long',day:'numeric',weekday:'long'});
let homeProgressKey;
function paintHome({day,enabled,todayProgress,error,member,afterCutoff,tasks}){
  const date=get('healthToday');
  if(date.dateTime!==day){
    date.dateTime=day;
    date.textContent=homeDate.format(new Date(day+'T00:00:00+08:00'));
  }
  const source=get('homeCheckinSource');
  const label=error?'读取失败，请稍后重试':enabled===false?'打卡尚未开放':!todayProgress?'进度暂不可用':'云端记录';
  if(source.textContent!==label)source.textContent=label;
  const progress=enabled===false?{}:todayProgress;
  const counts=MEMBER_DISPLAY_ORDER.map(member=>progress?.[member]);
  const members=get('homeCheckinMembers').querySelectorAll('.health-member');
  members.forEach((item,index)=>{
    if(!item.querySelector('.pair-avatar'))item.querySelector('strong').prepend(memberAvatar(MEMBER_DISPLAY_ORDER[index],44));
  });
  const own=progress?.[member||backend?.role];
  get('homeActionLabel').textContent=afterCutoff?'查看今日记录':Number.isInteger(own)&&own===3?'查看已保存记录':Number.isInteger(own)&&own>0?'继续记录今天':'填写今日记录';
  get('homeNextStep').textContent=error?'进度暂时没读到，进入记录页可重新尝试。':enabled===false?'完成双方账号绑定后开始记录。':afterCutoff?'今天已截止，正式日报可在手帐里查看生成状态。':own===3?'三项必交已保存。23:00 前仍可补充，晚间生成日报。':Number.isInteger(own)?`今天已保存 ${own}/3 项，按自己的节奏继续。`:'保存今天的记录，晚间在手帐里相见。';
  const missing=tasks?new Set(evaluateDailyTasks(tasks).missing):null;
  for(const link of document.querySelectorAll('[data-task-kind]')){
    const done=enabled!==false&&!error&&(own===3||(!afterCutoff&&missing&&!missing.has(link.dataset.taskKind)));
    link.closest('li').dataset.state=done?'saved':'open';
    const note=link.querySelector('small');note.textContent=done?'我的记录已保存':note.dataset.originalNote;
  }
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
  img.src=displayAvatar(member);frame.dataset.memberAvatar=member;
  frame.className='pair-avatar';
  frame.style.setProperty('--avatar-size',size+'px');
  frame.append(img);
  return frame;
}
function paintSummary({summaries,enabled,ai}){
  get('taskMonthStatus').textContent=!enabled?'两人完成身份绑定后开始统计。':ai?.enabled===false?'自动日报目前暂停，原始资料保留，可展开服务状态查看。':!summaries.length?'本月暂无可展示的汇总，已保存内容仍可在记录页查看。':'';
  get('taskServiceStatus').textContent=ai?`北京时间 23:00 后按已保存打卡生成 AI 日报 · 今日 AI 分析尝试 ${ai.dayCalls} 次 · 本月 ${ai.monthCalls} 次（不是保存次数，23:00 前可多次保存）${ai.enabled?'':' · 自动分析暂停'}。失败或待复核时保留原始资料。`:'日报服务状态暂未返回，可在记录页查看每份报告的生成进度。';
  get('taskMonthResults').replaceChildren(...[...summaries].sort((a,b)=>MEMBER_DISPLAY_ORDER.indexOf(a.member)-MEMBER_DISPLAY_ORDER.indexOf(b.member)).map(({member,amount,missingCount,days})=>{
    const section=document.createElement('article');section.className='task-month-member';
    const h=document.createElement('h2');h.append(memberAvatar(member),memberNameNode(member));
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

function paintTaskProgress(snapshot){
  const {tasks,afterCutoff,day}=snapshot;
  const normalized=evaluateDailyTasks(tasks);
  const complete=afterCutoff&&Number.isInteger(snapshot.todayProgress?.[snapshot.member])?snapshot.todayProgress[snapshot.member]:3-normalized.missing.length;
  get('taskDate').textContent=day.replaceAll('-','.')+(afterCutoff?' · 截止':'');
  get('taskProgress').textContent=`已保存 ${complete}/3 项必交`;
  get('diaryProgress').textContent=get('taskProgress').textContent+' · 北京时间 23:00 截止';
  get('taskScore').textContent=`${complete}/3`;
  get('taskScore').parentElement.querySelectorAll('i').forEach((segment,index)=>segment.toggleAttribute('data-filled',index<complete));
}

let weekRequest=0;
async function updateActivity(snapshot){
 const host=backend,seq=++weekRequest,{member,day}=snapshot;
 const status=get('weekExercise'),link=get('walkHint');
 const days=weekDays(day);
 get('checkWeek').replaceChildren(...days.map((d,i)=>{
   const a=document.createElement(d<day?'a':'span');
   a.textContent='一二三四五六日'[i];a.setAttribute('aria-label',d);
   if(d<day){a.href='assessment.html?'+new URLSearchParams({day:d,member});a.target='_blank';a.rel='noopener';}
   if(d===day)a.setAttribute('aria-current','date');
   return a;
 }));
 link.textContent='查看运动安排 ›';status.textContent='正在读取本周快捷记录…';
 try{
  const months=new Set(weekDays(day).filter(d=>d<=day).map(d=>d.slice(0,7)));
  const rows=(await Promise.all([...months].map(m=>host.records(m)))).flat();
  if(seq!==weekRequest||host!==backend)return;
  const summary=activitySummary([{member,day,activity:snapshot.tasks.activity},...rows],member,day);
  status.textContent='本周快捷记录 · 有氧折合 '+summary.minutes+' / 150 分钟 · 力量 '+summary.strength+' / 2 天';
  link.textContent=snapshot.afterCutoff?'已截止 · 查看本周运动 ›':snapshot.tasks.activity?.trim()&&!/^(中等强度快走|中等强度骑行|高强度跑步|力量训练) \d+ 分钟$/m.test(snapshot.tasks.activity)?'已记录运动 · 查看本周安排 ›':summary.suggested?'今日可选 · 快走 '+summary.suggested+' 分钟，量力分段 ›':'今日可安排恢复 · 查看运动 ›';
 }catch{if(seq===weekRequest&&host===backend)status.textContent='本周记录读取失败，仍可填写运动。';}
}
get('walkHint').addEventListener('click',event=>{event.preventDefault();get('taskActivity').closest('.task-movement').scrollIntoView({block:'center'});});
get('addMove').addEventListener('click',()=>{
 const field=get('taskActivity'),line=get('moveKind').value+' '+get('moveTime').value;
 const next=[field.value.trim(),line].filter(Boolean).join('\n');
 if(next.length>field.maxLength){get('taskFeedback').textContent='运动记录已满，请精简后再添加。';return;}
 field.value=next;field.dispatchEvent(new Event('input',{bubbles:true}));
 get('taskFeedback').textContent='已加入运动草稿，保存后更新。';
});
function paintForm(snapshot){
  void updateActivity(snapshot);
  const {tasks,afterCutoff,enabled}=snapshot;
  paintTaskProgress(snapshot);
  sleepEditor.set(tasks);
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
  delete checker.dataset.dirty;paintMealProgress();
}

async function refresh({form=true}={}){
  const host=backend,version=++loadVersion,draft=editVersion;
  if(!host)return;
  try{
    const currentMonth=shanghaiClock().day.slice(0,7);
    for(const picker of [month,recordMonth]){if(picker.max!==currentMonth){const followsToday=!picker.value||picker.value===picker.max;picker.max=currentMonth;if(followsToday)picker.value=currentMonth;}}
    const snapshot=await host.read(month.value||currentMonth);
    if(version!==loadVersion)return;
    paintHome(snapshot);
    paintSummary(snapshot);
    if(form&&draft===editVersion){current=snapshot;paintForm(snapshot);setMealFeedbackSnapshot(snapshot);}
    else {
      if(current?.day===snapshot.day&&current.member===snapshot.member){
        paintTaskProgress(snapshot);
        for(const kind of Object.keys(MEALS)){
          const meal=current.tasks?.meals?.[kind],saved=snapshot.tasks?.meals?.[kind];
          if(meal&&saved&&meal.notes===saved.notes)meal.caloriesReady=saved.caloriesReady===true;
        }
        paintMealProgress();
      }
      if(snapshot.afterCutoff)get('taskFields').disabled=true;
    }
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
  const changedMeals=Object.keys(meals).filter(kind=>{
    const before=snapshot.tasks.meals?.[kind], meal=meals[kind];
    if(meal.skipped||!(meal.notes.trim()||meal.photos.length||selected[kind].length))return false;
    return selected[kind].length>0||before?.skipped||meal.notes.trim()!==(before?.notes||'').trim();
  });
  let sleepSessions;try{sleepSessions=sleepEditor.value();}catch(error){get('taskFeedback').textContent=error.message;return;}
  const values={sleepSessions,sleep:get('taskSleep').value,meals,weightPhotos:photosOf(snapshot.tasks,'weight'),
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
    const saved=await host.save(snapshot.day,values,prepared);
    if(active()){
      status.textContent='今日记录已保存。';
      checker.dataset.saveState='saved';
      if(!checker.closest('[hidden]')&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
        clearTimeout(celebrationTimer);
        sparks.dataset.celebrate='';
        celebrationTimer=setTimeout(()=>sparks.removeAttribute('data-celebrate'),460);
      }
      saveLabel.textContent='保存今日记录';
      if(saved?.day===snapshot.day&&saved.member===snapshot.member&&saved.tasks&&draft===editVersion){
        ++loadVersion;
        current=saved;paintForm(saved);setMealFeedbackSnapshot(saved,changedMeals);
        void refresh({form:false});
      }else{
        void analyzeSavedMeals(changedMeals);
        refreshSavedEnergy();
        await refresh({form:draft===editVersion});
      }
      if(!historyPanel.closest('[hidden]'))void refreshHistory();
    }
  }catch(error){
    if(active()){
      checker.dataset.saveState='error';
      const message=error?.message||'';
      if(/daily submission closed/.test(message))status.textContent='该日期已截止，无法再保存。';
      else if(/sleep/.test(message))status.textContent='请检查睡眠日期和时间，时段不能重叠或晚于现在。';
      else if(/photo/.test(message))status.textContent='照片已变更或上传失败，请核对照片后重试。';
      else if(/member required/.test(message)||error?.code==='42501')status.textContent='登录状态或成员权限已变化，请重新登录。';
      else status.textContent=error?.message?.startsWith('照片')||error?.message?.startsWith('原图')||error?.message?.startsWith('请选择')?error.message:'保存失败，请检查时间或网络后重试。';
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
 const images=document.createElement('div');images.className='record-images';
 for(const path of paths){
  const button=document.createElement('button');button.type='button';button.className='record-photo-preview';button.textContent='读取预览…';button.setAttribute('aria-label','查看'+entry+'照片');
  button.onclick=()=>void showPhoto(host,path,entry+'照片');
  images.append(button);
  loadWhenVisible(button,async()=>{try{
   const url=await host.photo(path);if(host!==backend||!button.isConnected)return;
   const img=new Image(96,96);img.alt=entry+'照片';img.decoding='async';img.loading='lazy';
   img.onload=()=>{if(button.isConnected)button.classList.add('is-loaded');};img.onerror=()=>{if(button.isConnected)button.textContent='点击重试照片';};button.replaceChildren(img);img.src=url;
  }catch{if(button.isConnected)button.textContent='点击查看照片';}});
 }
 container.append(images);
}
function appendDailyReports(reports,container,history){
 if(!Array.isArray(reports))return;
 const states={queued:'等待生成',processing:'AI 分析中',retry:'等待重试',failed:'生成失败，原始资料保留',needs_review:'日报已生成',ready:'正式日报'};
 for(const row of reports){
  const detail=document.createElement('details');detail.className='pair-record daily-report';detail.open=Boolean(row.report);
  const summary=document.createElement('summary');summary.append(memberAvatar(row.member),`${displayName(row.member)} · ${states[row.status]||'状态待确认'}`);detail.append(summary);
  detail.append(renderDailyReport(row,history));
  container.append(detail);
 }
}

let historyRecords=[],historyReports=[],historyPrior=[],selectedHistoryDay=shanghaiClock().day,selectedHistoryMember='男方';
function renderHistoryDay(day,member){
 selectedHistoryDay=day;selectedHistoryMember=member;
 const host=backend;if(!host){historyPanel.replaceChildren();return;}
 const selectedRecords=historyRecords.filter(row=>row.day===day&&row.member===member),selectedReports=historyReports.filter(row=>row.day===day&&row.member===member);
 const section=document.createElement('section');section.className='journal-day';section.dataset.day=day;
 const body=document.createElement('div');body.className='journal-day-content';section.append(body);
 const gallery=document.createElement('section');gallery.className='journal-photo-gallery';
 const galleryTitle=document.createElement('h3');galleryTitle.textContent='当天照片';gallery.append(galleryTitle);
 const seenPhotos=new Set();
 for(const row of selectedRecords){
  const sets=[...Object.entries(FOOD_ENTRIES).map(([kind,label])=>[label,row.meals?.[kind]?.skipped?[]:row.meals?.[kind]?.photos||[]]),['体测截图',row.weightPhotos||[]],['饮食照片',row.legacyMealPhotos||[]]];
  for(const [label,paths]of sets){const unique=paths.filter(path=>{if(seenPhotos.has(path))return false;seenPhotos.add(path);return true;});if(!unique.length)continue;const group=document.createElement('div'),caption=document.createElement('h4');caption.textContent=label;group.append(caption);appendPhotoLinks(host,unique,row.member+label,group);gallery.append(group);}
 }
 if(seenPhotos.size)body.append(gallery);
 appendDailyReports(selectedReports,body,[...historyPrior,...historyReports]);
  for(const row of selectedRecords){
      const detail=document.createElement('details'),summary=document.createElement('summary');
      detail.className='pair-record';
      const kind=document.createElement('span');kind.className='record-kind';kind.textContent='原始记录';
      summary.append(memberAvatar(row.member),memberNameNode(row.member),kind);detail.append(summary);
      const add=(name,text)=>{const p=document.createElement('p');p.textContent=name+' · '+text;detail.append(p);};
      if(row.sleep!=null)add('睡眠',row.sleep+' 小时');for(const session of row.sleepSessions||[])add(session.kind==='night'?'主要睡眠':'小睡',session.start.replace('T',' ')+' 至 '+session.end.replace('T',' '));
      for(const [key,name] of Object.entries(FOOD_ENTRIES)){
        const meal=row.meals?.[key];
        if(!meal?.skipped&&!meal?.notes&&!meal?.photos?.length)continue;
        add(name,[meal.skipped?'没吃':'',meal.notes].filter(Boolean).join(' · ')||'已上传照片');

      }
      if(row.legacyMealPhotos?.length||row.legacyMealNotes){
        add('饮食',row.legacyMealNotes||'已上传照片');

      }
      if(row.weightPhotos?.length){
        add('体重与体脂','已上传截图');

      }
      if(row.activity)add('运动',row.activity);
      if(row.member==='女方'){const state=document.createElement('p');state.textContent=row.period==='on'?'生理期中':'非生理期';detail.append(state);}
      detail.open=!selectedReports.some(report=>report.report);body.append(detail);
    }

 if(!selectedRecords.length&&!selectedReports.length){const empty=document.createElement('p');empty.className='journal-empty';empty.textContent=displayName(member)+'这一天还没有记录，留白也没关系。';body.append(empty);}
 const footer=document.createElement('footer');footer.className='journal-conversation';footer.append(dayMessageButton(day));section.append(footer);
 historyPanel.replaceChildren(section);
 window.dispatchEvent(new CustomEvent('cf-journal-selected',{detail:{day,member}}));
}
async function refreshHistory(){
 const host=backend,version=++historyVersion,status=get('pairRecordStatus'),requestedMonth=recordMonth.value;
 if(displayedHistoryMonth!==requestedMonth){historyRecords=[];historyReports=[];historyPrior=[];historyPanel.replaceChildren();}
 historyRetry.hidden=true;historyPanel.setAttribute('aria-busy','true');
 if(!host){historyPanel.removeAttribute('aria-busy');return;}
 status.textContent='读取记录与日报…';
 try{
  const results=await Promise.allSettled([host.records(requestedMonth),host.reports?host.reports(requestedMonth):Promise.reject(new Error('reports unavailable')),host.reports?host.reports(previousScoreMonth(requestedMonth)):[]]);
  if(version!==historyVersion||host!==backend)return;
  const failed=results.slice(0,2).map((result,i)=>result.status==='rejected'?['打卡记录','AI 日报'][i]:null).filter(Boolean);
  historyRetry.hidden=!failed.length;
  if(failed.length===2){status.textContent='记录和日报暂时读取失败，请重试。';return;}
  historyRecords=results[0].status==='fulfilled'?results[0].value:historyRecords;
  historyReports=results[1].status==='fulfilled'?results[1].value||[]:historyReports;
  historyPrior=results[2].status==='fulfilled'?results[2].value||[]:historyPrior;
  status.textContent=failed.length?failed.join('、')+'暂时读取失败，已保留其余内容。请重试。':'';
  displayedHistoryMonth=requestedMonth;
  journalCalendar.update({newRecords:historyRecords,newReports:historyReports,role:host.role,month:requestedMonth});
 }catch{if(version===historyVersion&&host===backend){status.textContent='读取失败，请检查网络后重试。';historyRetry.hidden=false;}}
 finally{if(version===historyVersion&&host===backend)historyPanel.removeAttribute('aria-busy');}
}
const firstMonth=shanghaiClock().day.slice(0,7);
month.value=month.max=recordMonth.value=recordMonth.max=firstMonth;
const journalCalendar=createJournalCalendar({mount:get('pairRecordStatus'),monthInput:recordMonth,onMonth:()=>void refreshHistory(),onPick:renderHistoryDay});
window.addEventListener('cf-profiles-updated',()=>{journalCalendar.profiles();if(backend&&document.body.dataset.screen==='history')renderHistoryDay(selectedHistoryDay,selectedHistoryMember);});
window.addEventListener('cf-screen-changed',()=>{if(document.body.dataset.screen==='history'){journalCalendar.show();void refreshHistory();}});
month.addEventListener('change',()=>void refresh({form:false}));
recordMonth.addEventListener('change',()=>void refreshHistory());
document.querySelector('nav [data-tab=race]').addEventListener('click',()=>void refresh({form:false}));
document.querySelector('nav [data-tab=history]').addEventListener('click',()=>void refreshHistory());
window.addEventListener('cf-text-meal-progress',()=>void refresh({form:false}));
window.addEventListener('cf-cloud-resumed',()=>{void refresh({form:!checker.dataset.dirty&&!pending});if(document.body.dataset.screen==='history')void refreshHistory();});
window.cfSetDailyTaskBackend=value=>{
  if(value===backend)return;
  historyRecords=[];historyReports=[];historyPrior=[];journalCalendar.reset(value?.role);
  ++weekRequest;get('diaryProgress').textContent='';get('checkWeek').replaceChildren();get('weekExercise').textContent='';get('walkHint').textContent='查看运动安排 ›';
  setHistoryEnergyBackend(value);setDailyMessageBackend(value);setProfileBackend(value);setMealFeedbackBackend(value);
  photoObserver?.disconnect();photoDialog?.close();backend=value;current=null;++loadVersion;++historyVersion;++accountVersion;++editVersion;
  get('taskFields').disabled=true;
  // Never retain a previous account's private draft, selected files, or progress.
  clearTimeout(celebrationTimer);sparks.removeAttribute('data-celebrate');
  delete checker.dataset.dirty;
  if(!pending)checker.removeAttribute('data-save-state');
  get('taskFeedback').textContent='';
  sleepEditor.set();get('taskSleep').value='';get('taskActivity').value='';get('taskPeriod').value='';get('cycleTask').hidden=true;
  for(const group of groups){
    group.input.value='';group.skip?.setAttribute('aria-pressed','false');
    if(group.description)group.description.value='';
    paintPhotoCount(group);
  }
  get('taskProgress').textContent='进度暂不可用';get('taskScore').textContent='—';
  get('taskScore').parentElement.querySelectorAll('i').forEach(segment=>segment.removeAttribute('data-filled'));
  paintHome({...shanghaiClock(),todayProgress:null});
  historyPanel.replaceChildren();displayedHistoryMonth=null;historyRetry.hidden=true;historyPanel.removeAttribute('aria-busy');get('pairRecordStatus').textContent='';
  get('taskMonthResults').replaceChildren();get('taskMonthStatus').textContent='';get('taskServiceStatus').textContent='';
  const role=value?.role;
  get('memberIdentity').textContent=role?displayName(role):'';get('memberIdentity').dataset.memberName=role||'';
  get('memberAvatar').replaceChildren(...(role?[memberAvatar(role)]:[]));
  if(role)owner.value=role;
  else clearSaveFeedback();
  if(!value)return;
  void refresh();
  if(document.body.dataset.screen==='history')void refreshHistory();
};
if(window.cfDailyTaskBackend)window.cfSetDailyTaskBackend(window.cfDailyTaskBackend);
setInterval(()=>{if(!document.hidden)void refresh({form:current?.day!==shanghaiClock().day&&!checker.dataset.dirty&&!pending});},60000);
