import {createPhotoFileCache,purgeExpiredPhotoFiles} from './photo-file-cache.mjs';
void purgeExpiredPhotoFiles();
import {createPhotoUrlCache} from './photo-url-cache.mjs';
import {createBoundedFetch,installForegroundRecovery} from './connection-recovery.mjs';
import {createClient} from './supabase-client.mjs';
const boundedFetch=createBoundedFetch();
const sb=createClient('https://uaedhyqvaiazpvfsixqg.supabase.co','sb_publishable_Uwj6ZDUgUtkJ9w-UCinUCQ_wAglezjG',{global:{fetch:boundedFetch},auth:{persistSession:true,autoRefreshToken:true,lockAcquireTimeout:10000}});const $=id=>document.getElementById(id);let member=null,user=null,cloudRows=[];function msg(s){
 clearTimeout(window.cfLoginTimer);
 $('authRetry').hidden=!/暂时|超时|连接失败/.test(s);
 $('authStatus').textContent=s;
}

 // Independent cloud pet adoption, profile editing and deterministic keepsake redemption. No localStorage writes or automatic rewards.
 // A successful health login does not imply the game migrations are deployed.
 let gameReadVersion=0, gameAccountVersion=0, gameSnapshot=null, gameBusy=false, stagePreview=null;
 let recoveryOptIn=false,recoveryStatus=null;
 const gameNames={'1f430':'兔兔','1f431':'猫咪','1f436':'小狗','1f43b':'小熊','1f43c':'熊猫','1f98a':'狐狸','1f427':'企鹅','1f439':'仓鼠','1f9a6':'水獭'};
 function clearGamePreview(message,canRefresh=false){
   $('cloudHistoryPanel')?.remove();$('cloudWishPanel')?.remove();$('cloudStageProgressPanel')?.remove();gameSnapshot=null;recoveryStatus=null;renderRecoveryStatus();clearStageReview();clearStageArchive();$('cloudReviewPanel').hidden=true;$('cloudReviewStage').replaceChildren();$('cloudStageForm').hidden=true;$('cloudStageSummary').textContent='';$('cloudAdoptForm').hidden=true;$('cloudPetData').hidden=true;$('cloudPetWallet').textContent='';
   $('cloudPetList').replaceChildren();$('cloudCreditForm').hidden=true;$('cloudCareProgress').textContent='';$('cloudDailyCredits').replaceChildren();$('cloudClaimCare').disabled=true;$('cloudClaimCare').dataset.locked='true';$('cloudPetStatus').textContent=message;
   $('cloudPetRefresh').disabled=!canRefresh;
 }
 const validCount=n=>Number.isSafeInteger(n)&&n>=0;
 function validGameSnapshot(s){
   return s?.schema_version===1&&typeof s.server_day==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s.server_day)
     &&validCount(s.coins)&&validCount(s.food)&&validCount(s.care?.tokens)
     &&Array.isArray(s.pets)&&s.pets.length<=9&&new Set(s.pets.map(p=>p?.species)).size===s.pets.length
     &&s.pets.every(p=>p&&['1f430','1f431','1f436','1f43b','1f43c','1f98a','1f427','1f439','1f9a6'].includes(p.species)
       &&validCount(p.profile_revision)&&validCount(p.xp)&&validCount(p.level)&&p.level>=1&&['young','growing','mature','companion'].includes(p.life_stage)
       &&(p.display_name===null||typeof p.display_name==='string'&&p.display_name.length<=48)
       &&typeof p.scarf==='boolean'&&typeof p.keepsake==='boolean');
 }
 const dailySlots={meal:'均衡饮食',activity:'活动 / 恢复',sleep:'照顾睡眠',measurement:'体测'};
 const dailyKinds={meal:'均衡饮食',movement:'计划内合理运动',rest:'主动休息 / 恢复',sleep:'照顾睡眠',measurement:'已保存云端体测'};
 function validDailyCredits(s){
   const rows=s.daily_credits;
   return Array.isArray(rows)&&rows.length<=4&&new Set(rows.map(r=>r?.slot)).size===rows.length&&rows.every(r=>r&&Object.hasOwn(dailySlots,r.slot)&&Object.hasOwn(dailyKinds,r.kind)&&(r.slot==='activity'?['movement','rest'].includes(r.kind):r.kind===r.slot)&&(r.species===null||s.pets.some(p=>p.species===r.species)));
 }
 function renderDailyCredits(s){
   const list=$('cloudDailyCredits');list.replaceChildren();
   if(!validDailyCredits(s)){const li=document.createElement('li');li.textContent='今日记录明细暂不可用；可核对服务端记录。';list.append(li);return;}
   for(const [slot,label] of Object.entries(dailySlots)){
     const r=s.daily_credits.find(e=>e.slot===slot),li=document.createElement('li');
     const pet=r&&s.pets.find(p=>p.species===r.species);
     li.textContent=label+'：'+(!r?'尚未记录（无需补做）':dailyKinds[r.kind]+' 已记录 · '+(pet?'成长归属：'+(pet.display_name||gameNames[pet.species]):'经验尚未分配，可确认归属，不重复领取资源'));
     list.append(li);
   }
 }
 const stageModes={observe:'观察与均衡习惯',maintain:'维持与稳定',recover:'主动恢复'};
 function validStageGoal(s){
   const g=s.stage_goal, start=Date.parse(g?.stage_start),end=Date.parse(g?.stage_end),day=Date.parse(s.server_day),anchor=Date.parse('2026-12-02'),ms=86400000;
   return !!g&&/^\d{4}-\d{2}-\d{2}$/.test(g.stage_start)&&/^\d{4}-\d{2}-\d{2}$/.test(g.stage_end)&&start>=anchor&&(start-anchor)%(14*ms)===0&&end-start===13*ms&&day>=start&&day<=end&&validCount(g.version)&&Object.hasOwn(stageModes,g.mode)&&Number.isInteger(g.target)&&g.target>=1&&g.target<=14;
 }
 function renderStageGoal(s){
   const form=$('cloudStageForm'),summary=$('cloudStageSummary'),movement=$('cloudCreditKind').querySelector('[value="movement"]');
   form.hidden=!validStageGoal(s);
   updateMovementProtection();
   if(form.hidden){summary.textContent='云端阶段安排暂不可用；请勿将本机安排视为已同步。';return;}
   const g=s.stage_goal;
   summary.textContent=g.stage_start+' 至 '+g.stage_end+' · '+stageModes[g.mode]+' · 自主目标 '+g.target+' 天'+(g.version?' · 版本 '+g.version:' · 尚未保存个人安排');
   $('cloudStageMode').value=g.mode;$('cloudStageTarget').value=g.target;
   attachCurrentStageProgress(s);
 }

 // Daily guidance is read-only and uses only the authenticated server snapshot.
 function cloudDailyGuidance(s,recovery){
   if(!s||!validCompanionDay(s.server_day))return null;
   const goal=validStageGoal(s)?s.stage_goal:null;
   const state=validRecoveryStatus(recovery,s.server_day)?recovery:null;
   const mode=goal?.mode==='recover'||state?.movement_blocked?'recover':
     !state||!goal?'unknown':goal.mode;
   const credits=validDailyCredits(s)?s.daily_credits:null;
   const rows=Object.entries(dailySlots).filter(([slot])=>slot!=='measurement').map(([slot,label])=>{
     const event=credits?.find(r=>r.slot===slot);
     const advice=slot==='meal'?'规律进餐，搭配主食、蛋白质食物和蔬果，不跳餐或刻意少吃。':
       slot==='sleep'?'预留充足休息时间，不为打卡中断睡眠。':
       mode==='recover'?'优先主动休息，暂停运动建议，不要求补偿消耗。':
       mode==='unknown'?'个人安排或恢复状态待核对，可自主休息，不提高活动强度。':
       '按身体状态选择舒适活动或主动休息，两者奖励等额。';
     return {label,advice,status:credits===null?'今日记录待核对（不代表未完成）':
       event?'服务端已记录：'+dailyKinds[event.kind]:'尚无服务端记录，可自主安排，无需补做'};
   });
   return {mode,rows};
 }
 function renderCloudDailyGuidance(){
   $('cloudDailyGuidance')?.remove();
   const s=gameSnapshot;
   if(!user||!member)return;
   const guidance=cloudDailyGuidance(s,recoveryStatus);
   if(!guidance)return;
   const panel=document.createElement('section');panel.id='cloudDailyGuidance';
   const heading=document.createElement('h3');heading.textContent='本人今日云端行动建议';
   const status=document.createElement('p');status.id='cloudDailyGuidanceMode';
   status.textContent=s.server_day+' UTC · '+(guidance.mode==='unknown'?'个人安排或恢复状态待核对':stageModes[guidance.mode]);
   const list=document.createElement('ul');
   for(const r of guidance.rows){
     const li=document.createElement('li'),label=document.createElement('strong'),advice=document.createElement('p'),record=document.createElement('small');
     label.textContent=r.label;advice.textContent=r.advice;record.textContent=r.status;li.append(label,advice,record);list.append(li);
   }
   const note=document.createElement('small');note.textContent='只读建议，不自动打卡、发奖或同步本机安排；不以体重变化决定今日任务。';
   panel.append(heading,status,list,note);$('cloudDailyCredits').after(panel);
 }

 // Additive server evidence. Old reports remain readable; present but invalid fields fail closed.
 function validCloudHabitEvidence(report,days){
   if(!Object.hasOwn(report,'habit_evidence'))return true;
   const e=report.habit_evidence;
   if(!e||typeof e!=='object'||Array.isArray(e)||e.rule_version!==1||Object.keys(e).length!==6||
      !['recorded_days','meal_days','movement_days','rest_days','sleep_days'].every(k=>validCount(e[k])&&e[k]<=days))return false;
   const n=e.recorded_days,care=report.care_days,rest=report.rest_days,
     total=e.meal_days+e.movement_days+e.rest_days+e.sleep_days;
   return e.rest_days===rest&&care<=n&&e.meal_days<=n&&e.sleep_days<=n&&
      e.movement_days+e.rest_days<=n&&total>=n+care-rest&&total<=n+2*care;
 }
 function cloudHabitEvidenceText(report){
   const e=report.habit_evidence;
   if(!e)return '旧版报告未提供当时习惯分类，不用当前记录回填。';
   return '已记录 '+e.recorded_days+' 日：均衡饮食 '+e.meal_days+' 日 · 计划内活动 '+e.movement_days+' 日 · 主动恢复 '+e.rest_days+' 日 · 睡眠照护 '+e.sleep_days+' 日。仅为记录覆盖，不是各项任务配额；不要求补打卡。';
 }
 // Read only; never infer progress from local storage, balances or missing responses.
 function validCurrentStageProgress(p,s){
   if(!validStageGoal(s)||!validCompanionDay(s.server_day)||p?.rule_version!==1||p.server_day!==s.server_day)return false;
   const g=s.stage_goal,t=p.stage;
   if(!t||typeof t!=='object'||Array.isArray(t)||!validCompanionDay(g.stage_start)||!validCompanionDay(g.stage_end)||
      t.stage_start!==g.stage_start||t.stage_end!==g.stage_end||t.goal_mode!==g.mode||
      t.goal_target!==g.target||t.goal_version!==g.version)return false;
   const elapsed=(Date.parse(s.server_day)-Date.parse(g.stage_start))/86400000+1;
   return Number.isInteger(elapsed)&&elapsed>=1&&elapsed<=14&&t.elapsed_days===elapsed&&
      validCount(t.care_days)&&t.care_days<=elapsed&&validCount(t.rest_days)&&t.rest_days<=t.care_days&&
      typeof t.met==='boolean'&&t.met===(t.care_days>=g.target)&&validCloudHabitEvidence(t,elapsed);
 }
 function attachCurrentStageProgress(s){
   $('cloudStageProgressPanel')?.remove();
   const panel=document.createElement('div');panel.id='cloudStageProgressPanel';
   const heading=document.createElement('h3');heading.textContent='本人云端阶段进度';
   const status=document.createElement('p');status.id='cloudStageProgressStatus';status.setAttribute('role','status');
   status.textContent='尚未读取本人阶段进度；本机进度不代表云端已同步。';
   const habits=document.createElement('p');habits.id='cloudStageProgressHabits';
   const read=document.createElement('button');read.id='cloudStageProgressRead';read.type='button';read.textContent='读取本人阶段进度';read.disabled=gameBusy;
   const note=document.createElement('small');note.textContent='恢复日等价计入，不要求连续或补打卡；仅观察健康习惯，不提前发星徽，不作为减脂结果或比赛分数。';
   panel.append(heading,status,habits,read,note);$('cloudStageForm').after(panel);
   read.onclick=async()=>{
     if(gameBusy||!user||!member||gameSnapshot!==s||!panel.isConnected)return;
     const context=recoveryContext(s),current=()=>context()&&panel.isConnected;
     setGameBusy(true);habits.textContent='';status.textContent='正在读取本人云端阶段进度…';
     try{
       const {data,error}=await sb.rpc('cf_current_stage_progress');
       if(!current())return;
       if(error)throw error;
       if(!validCurrentStageProgress(data,s))throw Error('unexpected current stage progress');
       const t=data.stage;
       status.textContent=data.server_day+' UTC · 已记录健康日 '+t.care_days+'/'+t.goal_target+' · 恢复 '+t.rest_days+' 日 · 本阶段已到 '+t.elapsed_days+'/14 日 · '+(t.met?'已达到自主习惯目标，可按需要休息。':'按身体状态自主安排。');
       habits.textContent=cloudHabitEvidenceText(t);
     }catch(error){
       if(current())status.textContent=['PGRST202','42883'].includes(error?.code)?'云端阶段进度服务尚未部署；本机进度不受影响。':'云端阶段进度暂不可用或安排已变化；请刷新档案后重新读取，不视为零进度。';
     }finally{if(current())setGameBusy(false)}
   };
 }
 $('cloudStageForm').onsubmit=async e=>{
   e.preventDefault();
   const s=gameSnapshot, mode=$('cloudStageMode').value,target=Number($('cloudStageTarget').value);
   if(gameBusy||!s||!validStageGoal(s)||!user||!member||!Object.hasOwn(stageModes,mode)||!Number.isInteger(target)||target<1||target>14)return;
   const g=s.stage_goal, account=gameAccountVersion,owner=user.id;
   const current=()=>account===gameAccountVersion&&user?.id===owner&&!!member;
   setGameBusy(true);$('cloudPetActionStatus').textContent='正在保存本人云端安排…';
   try{
     const {data,error}=await sb.rpc('cf_save_current_stage_goal',{p_stage:g.stage_start,p_version:g.version,p_mode:mode,p_target:target});
     if(!current())return;
     if(error)throw error;
     if(data?.user_id!==owner||data.stage_start!==g.stage_start||data.mode!==mode||data.target!==target||!validCount(data.version)||data.version<Math.max(1,g.version))throw Error('unexpected goal response');
     $('cloudPetActionStatus').textContent='本人云端安排已确认；历史奖励保持不变。';
   }catch(error){
     if(!current())return;
     $('cloudPetActionStatus').textContent=error?.code==='40001'?'阶段或另一设备的安排已变化；正在刷新，请核对后自行修改。':'未能确认安排保存结果，已请求刷新；不会自动重试。';
   }finally{
     if(current()){try{await refreshGamePreview()}finally{if(current())setGameBusy(false)}}
   }
 };


 // Daily voluntary recovery is a private UTC-day choice; never import local state.
 function validRecoveryStatus(p,day){
   return !!p&&validCompanionDay(day)&&p.server_day===day&&validCount(p.revision)
     &&typeof p.recovery==='boolean'&&typeof p.protected==='boolean'&&typeof p.movement_blocked==='boolean'
     &&p.movement_blocked===(p.recovery||p.protected)&&(!p.recovery||p.revision>0);
 }
 function movementProtected(s){
   return !!s&&((validStageGoal(s)&&s.stage_goal.mode==='recover')||
     (recoveryOptIn&&(!validRecoveryStatus(recoveryStatus,s.server_day)||recoveryStatus.movement_blocked)));
 }
 function updateMovementProtection(){
   const kind=$('cloudCreditKind'),movement=kind.querySelector('[value="movement"]');
   movement.disabled=movementProtected(gameSnapshot);
   if(movement.disabled&&kind.value==='movement')kind.value='';
 }
 function renderRecoveryStatus(message=''){
   const s=gameSnapshot,p=recoveryStatus,ready=!!s&&validRecoveryStatus(p,s.server_day);
   const status=$('cloudRecoveryStatus'),read=$('cloudRecoveryRead'),rest=$('cloudRecoveryRest'),resume=$('cloudRecoveryResume');
   status.textContent=message||(!ready?(recoveryOptIn?'云端恢复状态待核对；可选择恢复，暂不确认运动。':'尚未读取今日云端恢复安排；如需恢复可直接选择恢复任务，服务端仍会校验运动。'):
     p.server_day+' · '+(p.recovery?'今日优先恢复，运动已暂停。':p.protected?'当前独立保护仍生效，运动已暂停。':'按个人安排，可自主选择恢复。')+' · 版本 '+p.revision);
   read.dataset.locked=String(!s);rest.dataset.locked=String(!ready||p.recovery);resume.dataset.locked=String(!ready||!p.recovery);
   for(const b of [read,rest,resume])b.disabled=gameBusy||b.dataset.locked==='true';
   updateMovementProtection();renderCloudStageDraft();renderCloudDailyGuidance();
 }
 async function readRecovery(s,current,prefix=''){
   recoveryStatus=null;renderRecoveryStatus(prefix||'正在核对本人云端恢复安排…');
   try{
     const {data,error}=await sb.rpc('cf_daily_recovery_status');
     if(!current())return;
     if(error)throw error;
     if(!validRecoveryStatus(data,s.server_day))throw Error('unexpected recovery status');
     recoveryStatus=data;renderRecoveryStatus();
     if(prefix)$('cloudRecoveryStatus').textContent=prefix+' '+$('cloudRecoveryStatus').textContent;
   }catch(error){
     if(current())renderRecoveryStatus((prefix?prefix+' ':'')+(['PGRST202','42883'].includes(error?.code)?'云端恢复服务尚未部署；本机选择未同步。':'云端恢复状态未知，请重新读取档案。')+' 可选择恢复，暂不确认运动。');
   }
 }
 function recoveryContext(s){
   const account=gameAccountVersion,version=gameReadVersion,owner=user?.id;
   return ()=>!!owner&&user?.id===owner&&!!member&&account===gameAccountVersion&&version===gameReadVersion&&gameSnapshot===s;
 }
 $('cloudRecoveryRead').onclick=async()=>{
   const s=gameSnapshot;if(gameBusy||!s||!user||!member)return;
   recoveryOptIn=true;const current=recoveryContext(s);setGameBusy(true);
   try{await readRecovery(s,current)}finally{if(current())setGameBusy(false)}
 };
 async function changeRecovery(choice){
   const s=gameSnapshot,p=recoveryStatus;
   if(gameBusy||!s||!user||!member||!validRecoveryStatus(p,s.server_day)||p.recovery===choice)return;
   const current=recoveryContext(s);setGameBusy(true);
   recoveryStatus=null;renderRecoveryStatus('正在确认本人今日恢复安排…');
   try{
     const {data,error}=await sb.rpc('cf_set_daily_recovery',{p_day:s.server_day,p_revision:p.revision,p_recovery:choice});
     if(!current())return;
     if(error)throw error;
     if(!validRecoveryStatus(data,s.server_day)||data.recovery!==choice||data.revision<=p.revision)throw Error('unexpected recovery change');
     recoveryStatus=data;renderRecoveryStatus();
     $('cloudRecoveryStatus').textContent+=' 已确认；不增减资源。';
   }catch(error){
     if(current())await readRecovery(s,current,error?.code==='40001'?'另一设备已更新，请核对后自行操作。':'未能确认修改结果，已请求只读核对，不会自动重试。');
   }finally{if(current())setGameBusy(false)}
 }
 $('cloudRecoveryRest').onclick=()=>changeRecovery(true);
 $('cloudRecoveryResume').onclick=()=>changeRecovery(false);

 const stageActions={continue:'继续当前安排',adjust:'调整个人安排',recover:'优先休息恢复',consult:'咨询专业人士'};
 const stageMetrics={weight:['体重','斤'],fat:['体脂率','个百分点'],muscle:['骨骼肌量','kg'],water:['身体水分率','个百分点'],sleep:['睡眠','小时']};
 const stageDayMs=86400000,stageAnchor=Date.parse('2026-12-02');
 function clearStageReview(message=''){
   stagePreview=null;$('cloudReviewForm').hidden=true;$('cloudReviewStatus').textContent=message;
   $('cloudReviewMetrics').replaceChildren();$('cloudReviewAction').value='';renderCloudStageEvidence(null);renderCloudStageDraft();
 }
 function renderStageReviewSelector(s){
   const select=$('cloudReviewStage');select.replaceChildren();clearStageReview();clearStageArchive();
   const current=validStageGoal(s)?Date.parse(s.stage_goal.stage_start):stageAnchor;
   // Completed periods only; no automatic read or write.
   const stages=(current-stageAnchor)/(14*stageDayMs);
   $('cloudReviewPanel').hidden=!(Number.isSafeInteger(stages)&&stages>0);
   if($('cloudReviewPanel').hidden)return;
   for(let i=stages-1;i>=0;i--){
     const from=stageAnchor+i*14*stageDayMs,option=document.createElement('option');
     option.value=new Date(from).toISOString().slice(0,10);
     option.textContent=option.value+' 至 '+new Date(from+13*stageDayMs).toISOString().slice(0,10);
     select.append(option);
   }
 }
 // Additive joint report; quality observation only, never a reward score.
 const jointStageMetrics={weight:['体重','斤',1,600],fat:['体脂率','个百分点',1,75],muscle:['骨骼肌量','kg',1,300],fatMass:['估算脂肪量','kg',0.005,225]};
 // Optional as a pair for old stage reports; malformed new evidence must not be confirmed.
 function validStageSpread(r){
   const j=r.joint,hasSpread=Object.hasOwn(j,'spread'),hasWater=Object.hasOwn(j,'water');
   if(!hasSpread&&!hasWater)return true;
   if(!hasSpread||!hasWater||!j.ready)return false;
   const s=j.spread,w=j.water;
   if(!s||typeof s!=='object'||Array.isArray(s)||Object.keys(s).length!==2||!w||
      typeof w!=='object'||Array.isArray(w))return false;
   const eps=1e-8;
   for(const k of ['fatMass','muscle']){
     const m=j.metrics[k],v=s[k],[,,lo,hi]=jointStageMetrics[k];
     if(!m||!v||typeof v.overlap!=='boolean')return false;
     for(const side of ['prior','recent']){
       const b=v[side];
       if(!b||![b.min,b.max,m[side]].every(Number.isFinite)||
          b.min<lo-eps||b.max>hi+eps||b.min>b.max||m[side]<b.min-eps||m[side]>b.max+eps)return false;
     }
     if(v.overlap!==(v.prior.min<=v.recent.max&&v.recent.min<=v.prior.max))return false;
   }
   if(!['prior_n','recent_n'].every(k=>validCount(w[k])&&w[k]<=j[k]&&w[k]<=r.metrics.water[k]))return false;
   return w.prior_n>=3&&w.recent_n>=3?
     [w.prior,w.recent].every(n=>Number.isFinite(n)&&n>=1&&n<=100):
     w.prior===null&&w.recent===null;
 }
 function validStageJoint(r){
   if(!Object.hasOwn(r,'joint'))return true;
   const j=r.joint;
   if(!j||j.rule_version!==1||![j.prior_n,j.recent_n].every(n=>validCount(n)&&n<=7)||
      !validCount(j.inconsistent)||j.prior_n+j.recent_n+j.inconsistent+r.special_days>14||
      typeof j.ready!=='boolean'||j.ready!==(j.prior_n>=3&&j.recent_n>=3)||
      !j.metrics||typeof j.metrics!=='object'||Array.isArray(j.metrics))return false;
   // Inconsistent joint dates also require all three valid marginal measurements.
   if(!['weight','fat','muscle'].every(k=>j.prior_n<=r.metrics[k].prior_n&&j.recent_n<=r.metrics[k].recent_n&&
      j.prior_n+j.recent_n+j.inconsistent<=r.metrics[k].prior_n+r.metrics[k].recent_n))return false;
   if(r.trend_available!==(j.ready&&j.inconsistent===0&&r.special_days===0))return false;
   if(!j.ready)return Object.keys(j.metrics).length===0&&!Object.hasOwn(j,'spread')&&!Object.hasOwn(j,'water');
   return validStageSpread(r)&&Object.keys(j.metrics).length===4&&Object.entries(jointStageMetrics).every(([k,[,,lo,hi]])=>{
     const m=j.metrics[k];
     return !!m&&[m.prior,m.recent,m.delta].every(Number.isFinite)&&
       [m.prior,m.recent].every(n=>n>=lo-1e-9&&n<=hi+1e-9)&&Math.abs(m.delta-(m.recent-m.prior))<1e-8;
   });
 }
 // Match the accepted observation units/ranges; these are entry-quality limits, not clinical thresholds.
 function validStageMetric(key,m){
   const bounds={weight:[1,600],fat:[1,75],muscle:[1,300],water:[1,100],sleep:[0,24]};
   if(!Object.hasOwn(bounds,key)||!m||![m.prior_n,m.recent_n].every(n=>validCount(n)&&n<=7))return false;
   if(m.prior_n<3||m.recent_n<3)return [m.prior,m.recent,m.delta].every(v=>v===null);
   const [lo,hi]=bounds[key],eps=1e-8;
   return [m.prior,m.recent,m.delta].every(Number.isFinite)&&
     [m.prior,m.recent].every(n=>n>=lo-eps&&n<=hi+eps)&&
     Math.abs(m.delta-(m.recent-m.prior))<eps;
 }
 function validStagePreview(p,stage){
   const r=p?.report;
   if(!r||r.rule_version!==1||!validCompanionDay(stage)||r.stage_start!==stage||!validCompanionDay(r.stage_end)||Date.parse(r.stage_end)-Date.parse(stage)!==13*stageDayMs||
      !validCount(p.revision)||typeof p.awarded!=='boolean'||
      (p.revision===0?(p.action!==null||p.awarded):!Object.hasOwn(stageActions,p.action))||
      !Object.hasOwn(stageModes,r.goal_mode)||!validCount(r.goal_version)||!Number.isInteger(r.goal_target)||r.goal_target<1||r.goal_target>14||
      ![r.care_days,r.rest_days,r.special_days].every(n=>validCount(n)&&n<=14)||r.rest_days>r.care_days||
      typeof r.met!=='boolean'||r.met!==(r.care_days>=r.goal_target)||typeof r.trend_available!=='boolean')return false;
   const keys=Object.keys(stageMetrics);
   if(!keys.every(k=>validStageMetric(k,r.metrics?.[k])))return false;
   // Special days are excluded from all marginal counts. Different metrics can
   // occur on different dates, but each disjoint week needs at least its maximum count.
   const minimumOrdinary=Math.max(...keys.map(k=>r.metrics[k].prior_n))+Math.max(...keys.map(k=>r.metrics[k].recent_n));
   return minimumOrdinary+r.special_days<=14&&validStageJoint(r)&&validCloudHabitEvidence(r,14);
 }
 // Read-only, qualitative suggestion. Unknown current recovery never implies permission to intensify.
 function cloudNextStagePlan(p,currentMode,recovery){
   const r=p.report,j=r.joint,result=(mode,reason)=>({mode,reason});
   if(currentMode==='recover'||recovery?.movement_blocked)return result('recover','当前安排或今日保护优先恢复，不要求运动或称重。');
   if(p.action==='consult')return result('maintain','上次选择咨询专业人士，先维持合理安排，获得建议后再调整。');
   if(p.action==='recover'||r.goal_mode==='recover')return result('recover','延续自主恢复方向，身体允许时再调整。');
   if(!recovery)return result('maintain','今日恢复状态尚未核对；先维持合理安排，可自主休息，不提高减脂力度。');
   if(r.special_days||j?.inconsistent)return result('maintain','阶段有特殊状态或读数质量问题，先维持合理安排，不要求补称。');
   if(!r.trend_available||typeof window.cfStageDraftEvidenceGuard!=='function')return result('maintain','同日联合体测或评估版本证据不足，不要求补称或加大减脂力度。');
   const guard=window.cfStageDraftEvidenceGuard({mode:r.goal_mode,met:r.met,quality:true,paired:j});
   if(guard)return result('maintain',guard);
   if(!r.met||p.action==='adjust')return result('maintain','选择可持续的习惯安排，可自主降低目标，不要求补打卡。');
   if(currentMode==='maintain'||r.goal_mode==='maintain')return result('maintain','延续健康维持方向，不必为了成长而减重。');
   return result('observe','可继续观察体脂趋势与肌肉读数，不能确认减脂成功或提高运动强度。');
 }
 function currentCloudStageDraft(){
   const s=gameSnapshot,p=stagePreview,stage=$('cloudReviewStage').value;
   if(!s||!user||!member||!validStageGoal(s)||!selectedCompletedStage(stage)||
      Date.parse(s.stage_goal.stage_start)-Date.parse(stage)!==14*stageDayMs||
      !validStagePreview(p,stage))return null;
   const recovery=validRecoveryStatus(recoveryStatus,s.server_day)?recoveryStatus:null;
   return cloudNextStagePlan(p,s.stage_goal.mode,recovery);
 }
 function renderCloudStageDraft(){
   const panel=$('cloudStageDraftPanel'),apply=$('cloudStageDraftApply'),draft=currentCloudStageDraft();
   panel.hidden=!draft;
   $('cloudStageDraftText').textContent=draft?stageModes[draft.mode]+'。'+draft.reason:'';
   apply.dataset.locked=String(!draft);apply.disabled=gameBusy||!draft;
 }
 $('cloudStageDraftApply').onclick=()=>{
   if(gameBusy)return;
   const draft=currentCloudStageDraft();if(!draft)return;
   $('cloudStageMode').value=draft.mode;
   $('cloudPetActionStatus').textContent='已填入云端安排方向草稿，健康日目标不变；需本人主动保存，不增加资源。';
 };
 function renderCloudStageEvidence(r){
   const panel=$('cloudStageEvidencePanel'),text=$('cloudStageEvidenceText');
   // A cached older PWA shell may not have this optional panel.
   if(!panel||!text)return;
   const assessment=r&&window.cfStageEvidenceAssessment?.({mode:r.goal_mode,met:r.met,quality:!!r.joint&&r.special_days===0&&r.joint.inconsistent===0,paired:r.joint});
   panel.hidden=!assessment;text.textContent=assessment?.text||'';
 }
 function renderStagePreview(p){
   stagePreview=p;const r=p.report;
   $('cloudReviewStatus').textContent='有效健康日 '+r.care_days+' / '+r.goal_target+' 天 · 恢复 '+r.rest_days+' 天 · 特殊状态 '+r.special_days+' 天 · '+(p.revision?'上次决定：'+stageActions[p.action]:'尚未确认')+' · '+(p.awarded?'已获得阶段星徽':'尚未获得阶段星徽')+'。'+(!Object.hasOwn(r,'joint')?'联合样本质量未知，不作减脂结果判定。':r.trend_available?'可观察多日趋势，不等同实际减脂或医学结论。':'趋势不足、数据不一致或有特殊状态，不作减脂结果判定。');
   const list=$('cloudReviewMetrics');list.replaceChildren();
   for(const [key,[label,unit]] of Object.entries(stageMetrics)){
     const m=r.metrics[key],li=document.createElement('li');
     li.textContent=label+'：'+(m.delta===null?'样本不足，暂不评价':(m.delta>0?'+':'')+m.delta.toFixed(1)+' '+unit)+'（有效日 '+m.prior_n+' / '+m.recent_n+'）';
     list.append(li);
   }
   const appendNote=text=>{const li=document.createElement('li');li.textContent=text;list.append(li);};
   appendNote(cloudHabitEvidenceText(r));
   if(!Object.hasOwn(r,'joint')){
     appendNote('旧版报告未提供同日联合样本质量；上述单项读数不可拼接为减脂结果。');
   }else{
     const j=r.joint;
     appendNote('同日联合样本：前7天 '+j.prior_n+' 日 / 后7天 '+j.recent_n+' 日 · 身体成分不一致 '+j.inconsistent+' 日（已排除）。');
     if(j.ready){
       for(const [key,[label,unit]] of Object.entries(jointStageMetrics)){
         const m=j.metrics[key];
         appendNote('联合观察 · '+label+'：'+m.prior.toFixed(1)+' → '+m.recent.toFixed(1)+'（'+(m.delta>0?'+':'')+m.delta.toFixed(1)+' '+unit+'）');
       }
       if(Object.hasOwn(j,'spread')){
         for(const k of ['fatMass','muscle']){
           const v=j.spread[k],range=b=>b.min.toFixed(2)+'–'+b.max.toFixed(2)+' kg';
           appendNote(jointStageMetrics[k][0]+'观察范围：前7天 '+range(v.prior)+' / 后7天 '+range(v.recent)+' · '+(v.overlap?'范围重叠，难以区分变化':'范围未重叠，仍不能证明真实变化')+'。');
         }
         const w=j.water;
         appendNote('同日水分：前7天 '+w.prior_n+' 日 / 后7天 '+w.recent_n+' 日 · '+(w.prior===null?'样本不足，暂不评价':w.prior.toFixed(2)+'% → '+w.recent.toFixed(2)+'%')+'。');
         appendNote('观察范围不是置信区间；水分可能影响体脂秤估计，不要为缩小波动而限制饮水或补称。');
       }else appendNote('旧版联合报告未提供观察范围及同日水分覆盖。');
       appendNote(j.metrics.muscle.delta<0?'骨骼肌读数下降，建议复核；不等同肌肉流失。':'骨骼肌读数未下降，也不能证明肌肉保护。');
     }else appendNote('联合样本不足，暂不评价；无需额外称重。');
     appendNote('联合观察仅用于复核体测质量，不决定比赛、奖金或宠物奖励。');
   }
   $('cloudReviewAction').value='';$('cloudReviewForm').hidden=false;renderCloudStageEvidence(r);renderCloudStageDraft();
 }

 // Archive reads are explicit and independent of the current recomputed report.
 function validStageHistory(h,stage){
   if(!h||h.stage_start!==stage||!validCount(h.latest_revision)||typeof h.history_complete!=='boolean'||!Array.isArray(h.versions))return false;
   const rows=h.versions;
   if(!rows.length)return h.latest_revision===0&&h.earliest_revision===null&&h.history_complete;
   if(h.earliest_revision!==rows[0]?.revision||h.latest_revision!==rows[rows.length-1]?.revision||
      h.history_complete!==(h.earliest_revision===1&&rows.length===h.latest_revision))return false;
   return rows.every((v,i)=>v&&validCount(v.revision)&&v.revision>0&&
     (i===0||v.revision>rows[i-1].revision&&(!rows[i-1].awarded||v.awarded))&&
     typeof v.reviewed_at==='string'&&/^\d{4}-\d{2}-\d{2}T/.test(v.reviewed_at)&&Number.isFinite(Date.parse(v.reviewed_at))&&
     validStagePreview(v,stage));
 }
 const stageArchive=document.createElement('div');stageArchive.id='cloudStageArchive';
 const archiveTitle=document.createElement('h3');archiveTitle.textContent='本人云端复核历史';
 const archiveRead=document.createElement('button');archiveRead.type='button';archiveRead.id='cloudStageArchiveRead';archiveRead.textContent='读取所选阶段历史';
 const archiveStatus=document.createElement('p');archiveStatus.id='cloudStageArchiveStatus';archiveStatus.setAttribute('role','status');
 const archiveList=document.createElement('ol');archiveList.id='cloudStageArchiveList';
 stageArchive.append(archiveTitle,archiveRead,archiveStatus,archiveList);$('cloudReviewPanel').append(stageArchive);
 function clearStageArchive(message='尚未读取历史。'){
   archiveStatus.textContent=message;archiveList.replaceChildren();
 }
 function renderStageArchive(h){
   archiveStatus.textContent=!h.versions.length?'本人尚无已确认复核。':(h.history_complete?'已读取全部 '+h.versions.length+' 个版本。':'早期版本未归档或存在缺失；不使用当前数据回填。已读取 '+h.versions.length+' 个版本。');
   archiveList.replaceChildren();
   for(const v of [...h.versions].reverse()){
     const li=document.createElement('li'),details=document.createElement('details'),summary=document.createElement('summary'),r=v.report;
     summary.textContent='版本 '+v.revision+' · '+stageActions[v.action]+' · '+v.reviewed_at.slice(0,10)+'（服务器日期）';
     details.append(summary);
     const note=t=>{const p=document.createElement('p');p.textContent=t;details.append(p)};
     note('当时安排：'+stageModes[r.goal_mode]+' · 健康日 '+r.care_days+'/'+r.goal_target+' · 恢复 '+r.rest_days+' 日 · 特殊状态 '+r.special_days+' 日 · '+(v.awarded?'当时已获得阶段星徽':'当时尚未获得阶段星徽'));
     note(cloudHabitEvidenceText(r));
     for(const [k,[label,unit]] of Object.entries(stageMetrics)){
       const m=r.metrics[k];note(label+'：'+(m.prior===null?'样本不足':m.prior.toFixed(2)+' → '+m.recent.toFixed(2)+' '+unit)+'（有效日 '+m.prior_n+'/'+m.recent_n+'）');
     }
     if(!r.joint)note('旧报告无同日联合观察，不用当前数据回填。');
     else if(!r.joint.ready)note('当时联合样本不足，不评价减脂结果。');
     else{
       for(const [k,[label,unit]] of Object.entries(jointStageMetrics)){
         const m=r.joint.metrics[k];note('当时联合观察 · '+label+' '+m.prior.toFixed(2)+' → '+m.recent.toFixed(2)+' '+unit);
       }
       if(r.joint.spread){
         for(const k of ['fatMass','muscle']){
           const v=r.joint.spread[k],range=b=>b.min.toFixed(2)+'–'+b.max.toFixed(2)+' kg';
           note(jointStageMetrics[k][0]+'观察范围：'+range(v.prior)+' / '+range(v.recent));
         }
         const w=r.joint.water;note('同日水分：'+(w.prior===null?'样本不足':w.prior.toFixed(2)+'% → '+w.recent.toFixed(2)+'%')+'（有效日 '+w.prior_n+'/'+w.recent_n+'）');
       }else note('旧报告无观察范围及同日水分覆盖。');
     }
     note('历史记录仅供复核，不是医学结论、比赛得分或新增奖励。');
     li.append(details);archiveList.append(li);
   }
 }
 archiveRead.onclick=async()=>{
   const stage=$('cloudReviewStage').value;
   if(gameBusy||!user||!member||!selectedCompletedStage(stage))return;
   const owner=user.id,account=gameAccountVersion,readVersion=gameReadVersion;
   const current=()=>account===gameAccountVersion&&user?.id===owner&&!!member&&readVersion===gameReadVersion;
   setGameBusy(true);clearStageArchive('正在读取本人历史…');
   try{
     const {data,error}=await sb.rpc('cf_stage_review_history',{p_start:stage});
     if(!current()||$('cloudReviewStage').value!==stage)return;
     if(error)throw error;
     if(!validStageHistory(data,stage))throw Error('unexpected stage history');
     renderStageArchive(data);
   }catch(error){
     if(current()&&$('cloudReviewStage').value===stage)clearStageArchive(['PGRST202','42883'].includes(error?.code)?'云端历史服务尚未部署。':'历史暂不可用，请重新读取；不视为空历史。');
   }finally{if(current())setGameBusy(false)}
 };
 function selectedCompletedStage(stage){
   return !!gameSnapshot&&validStageGoal(gameSnapshot)&&!$('cloudReviewPanel').hidden&&Array.from($('cloudReviewStage').options).some(o=>o.value===stage)&&Date.parse(stage)<Date.parse(gameSnapshot.stage_goal.stage_start);
 }
 async function loadStagePreview(stage,current){
   clearStageReview('正在读取本人阶段报告…');
   try{
     const {data,error}=await sb.rpc('cf_stage_review_preview',{p_start:stage});
     if(!current()||$('cloudReviewStage').value!==stage)return;
     if(error)throw error;
     if(!validStagePreview(data,stage))throw Error('unexpected stage preview');
     renderStagePreview(data);
   }catch(error){
     if(current()&&$('cloudReviewStage').value===stage)clearStageReview(['PGRST202','42883'].includes(error?.code)?'云端复核服务尚未部署。':'阶段报告暂不可用，请重新读取。');
   }
 }
 $('cloudReviewStage').onchange=()=>{clearStageReview('请读取所选阶段。');clearStageArchive();};
 $('cloudReviewRead').onclick=async()=>{
   const stage=$('cloudReviewStage').value;
   if(gameBusy||!user||!member||!selectedCompletedStage(stage))return;
   const owner=user.id,account=gameAccountVersion,current=()=>account===gameAccountVersion&&user?.id===owner&&!!member;
   setGameBusy(true);
   try{await loadStagePreview(stage,current)}finally{if(current())setGameBusy(false)}
 };
 $('cloudReviewForm').onsubmit=async e=>{
   e.preventDefault();
   const p=stagePreview,stage=$('cloudReviewStage').value,action=$('cloudReviewAction').value;
   if(gameBusy||!user||!member||!selectedCompletedStage(stage)||!validStagePreview(p,stage)||!Object.hasOwn(stageActions,action))return;
   const owner=user.id,account=gameAccountVersion,current=()=>account===gameAccountVersion&&user?.id===owner&&!!member;
   setGameBusy(true);$('cloudPetActionStatus').textContent='正在确认本人阶段复核…';
   try{
     const {data,error}=await sb.rpc('cf_confirm_stage_review',{p_start:stage,p_action:action,p_revision:p.revision,p_report:p.report});
     if(!current())return;if(error)throw error;
     const review=data?.review;
     if(![0,1].includes(data?.new_tokens)||review?.user_id!==owner||review.stage_start!==stage||review.action!==action||
        !validCount(review.revision)||review.revision<Math.max(1,p.revision))throw Error('unexpected review confirmation');
     $('cloudPetActionStatus').textContent=data.new_tokens?'本人阶段复核已确认，获得1枚星徽。':'本人阶段复核已确认，无新增星徽；已有奖励保留。';
   }catch(error){
     if(!current())return;
     $('cloudPetActionStatus').textContent=error?.code==='40001'?'阶段报告或另一设备的决定已变化；请核对新报告后自行确认。':'未能确认阶段复核结果，正在核对报告及钱包；不会自动重试。';
   }finally{
     if(current()){
       try{
         await refreshGamePreview();
         if(current()&&selectedCompletedStage(stage)){
           $('cloudReviewStage').value=stage;
           await loadStagePreview(stage,current);
         }
       }finally{if(current())setGameBusy(false)}
     }
   }
 };



 const cloudSkills=[['greeting',30,'花园问候','给你一个温柔的问候。'],['starlight',90,'星光祝福','愿你今天好好照顾自己，休息也很好。'],['story',180,'陪伴故事','每一次自由选择的陪伴，都是我们的故事。']];
 function validPetSkills(s,species){
   if(!s||s.rule_version!==1||s.species!==species||!validCount(s.xp)||!validCount(s.revision)||!Array.isArray(s.unlocked))return false;
   const expected=cloudSkills.filter(k=>s.xp>=k[1]).map(k=>k[0]);
   return s.unlocked.length===expected.length&&expected.every((k,i)=>s.unlocked[i]===k)
     &&(s.signature_skill===null||expected.includes(s.signature_skill));
 }
 function attachPetSkills(li,pet){
   const panel=document.createElement('div');panel.className='cloud-skills';
   const read=document.createElement('button');read.type='button';read.className='cloud-skills-read';read.textContent='读取云端成长技能';read.disabled=gameBusy;
   const status=document.createElement('p');status.className='cloud-skills-status';status.setAttribute('role','status');
   const content=document.createElement('div');content.className='cloud-skills-content';
   panel.append(read,status,content);li.append(panel);
   let snapshot=null;
   const current=()=>panel.isConnected&&!!user&&!!member&&!!gameSnapshot?.pets.includes(pet);
   function render(s){
     snapshot=s;content.replaceChildren();
     const info=document.createElement('p');info.textContent='已入账健康经验 '+s.xp+' XP · 技能与陪伴免费，不增加资源';content.append(info);
     for(const [key,xp,name] of cloudSkills){
       const line=document.createElement('p');line.textContent=name+' · '+xp+' XP · '+(s.unlocked.includes(key)?'已解锁':'未解锁');content.append(line);
     }
     const form=document.createElement('form'),label=document.createElement('label'),select=document.createElement('select');
     label.textContent='专属技能（自主选择）';select.disabled=gameBusy;
     for(const [key,name] of [['','暂不设置'],...cloudSkills.filter(k=>s.unlocked.includes(k[0])).map(k=>[k[0],k[2]])]){
       const option=document.createElement('option');option.value=key;option.textContent=name;select.append(option);
     }
     select.value=s.signature_skill||'';label.append(select);
     const save=document.createElement('button');save.type='submit';save.textContent='保存云端技能';save.disabled=gameBusy;
     form.append(label,save);form.onsubmit=e=>{e.preventDefault();void run('cf_set_pet_skill',{p_skill:select.value||null,p_revision:s.revision},s)};
     content.append(form);
     const perform=document.createElement('button');perform.type='button';perform.className='cloud-skills-perform';perform.textContent='免费表演';
     perform.dataset.locked=String(s.signature_skill===null);perform.disabled=gameBusy||s.signature_skill===null;
     perform.onclick=()=>{if(!gameBusy&&current()&&snapshot===s&&s.signature_skill!==null)status.textContent=cloudSkills.find(k=>k[0]===s.signature_skill)[3]+'（免费文字反馈，不写入资源）';};
     content.append(perform);
   }
   async function run(rpc,args={},expected=null){
     if(gameBusy||!current()||(expected&&snapshot!==expected))return;
     if(expected&&args.p_skill!==null&&!expected.unlocked.includes(args.p_skill))return;
     const account=gameAccountVersion,owner=user.id,version=gameReadVersion;
     const active=()=>current()&&account===gameAccountVersion&&owner===user?.id&&version===gameReadVersion;
     setGameBusy(true);snapshot=null;content.replaceChildren();status.textContent='正在核对云端技能…';
     try{
       const {data,error}=await sb.rpc(rpc,{p_species:pet.species,...args});
       if(!active())return;
       if(error)throw error;
       if(!validPetSkills(data,pet.species))throw Error('invalid skill response');
       if(expected&&(data.signature_skill!==args.p_skill||data.revision<expected.revision||
         (expected.signature_skill!==args.p_skill&&data.revision<=expected.revision)))throw Error('unconfirmed skill');
       render(data);status.textContent=expected?'云端技能选择已确认；不扣资源。':'已读取本人宠物成长技能。';
     }catch(error){
       if(!active())return;
       if(!expected)status.textContent=['PGRST202','42883'].includes(error?.code)?'云端技能服务尚未部署；本机技能保持原样。':'云端技能读取失败，未将错误当作未解锁。';
       else{
         status.textContent=error?.code==='40001'?'另一设备已修改技能；请核对后自行决定。':'未能确认技能选择；请核对，不会自动重试。';
         try{
           const {data,error}=await sb.rpc('cf_pet_skills',{p_species:pet.species});
           if(active()&&!error&&validPetSkills(data,pet.species))render(data);
         }catch{/* result remains unknown */}
       }
     }finally{if(active())setGameBusy(false)}
   }
   read.onclick=()=>void run('cf_pet_skills');
 }

 const companionActions={feed:'基础餐',play:'陪玩',pat:'摸头',hug:'抱抱',bath:'泡泡浴',care:'基础护理'};
 const companionFavorites=['play','pat','hug','bath'];
 function validCompanionDay(day){
   if(typeof day!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(day))return false;
   const d=new Date(day+'T00:00:00Z');
   return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===day;
 }
 function validCompanionship(s,species){
   return !!s&&s.species===species&&validCompanionDay(s.server_day)&&validCount(s.favorite_revision)
     &&(s.favorite===null||companionFavorites.includes(s.favorite))
     &&s.memories!==null&&typeof s.memories==='object'&&!Array.isArray(s.memories)
     &&Object.entries(s.memories).every(([a,m])=>Object.hasOwn(companionActions,a)&&m&&validCompanionDay(m.first)&&validCompanionDay(m.last)&&m.first<=m.last&&m.last<=s.server_day);
 }
 function attachCompanionship(li,pet){
   const panel=document.createElement('div');panel.className='cloud-companion';
   const refresh=document.createElement('button');refresh.type='button';refresh.className='cloud-companion-read';refresh.textContent='读取云端陪伴记忆';refresh.disabled=gameBusy;
   const status=document.createElement('p');status.className='cloud-companion-status';status.setAttribute('role','status');
   const content=document.createElement('div');content.className='cloud-companion-content';
   panel.append(refresh,status,content);li.append(panel);
   let snapshot=null;
   const current=()=>panel.isConnected&&!!user&&!!member&&!!gameSnapshot?.pets.includes(pet);
   function render(s){
     snapshot=s;content.replaceChildren();
     const day=document.createElement('p');day.textContent='服务端日期 '+s.server_day+' · 免费陪伴，不增加经验或资源';content.append(day);
     for(const [action,label] of Object.entries(companionActions)){
       const line=document.createElement('p'), m=s.memories[action];
       line.textContent=label+'：'+(m?'首次 '+m.first+' · 最近 '+m.last:'暂无云端记忆');
       const button=document.createElement('button');button.type='button';button.className='cloud-companion-action';button.dataset.action=action;button.textContent=label+' · 免费';button.disabled=gameBusy;
       button.onclick=()=>void run('cf_record_pet_memory',{p_action:action,p_day:s.server_day},s);
       content.append(line,button);
     }
     const form=document.createElement('form');form.className='cloud-companion-favorite';
     const label=document.createElement('label');label.textContent='宠物喜好（自主选择）';
     const select=document.createElement('select');select.disabled=gameBusy;
     for(const [value,name] of [['','暂不设置'],...companionFavorites.map(a=>[a,companionActions[a]])]){
       const option=document.createElement('option');option.value=value;option.textContent=name;select.append(option);
     }
     select.value=s.favorite||'';label.append(select);
     const save=document.createElement('button');save.type='submit';save.textContent='保存云端喜好';save.disabled=gameBusy;
     form.append(label,save);form.onsubmit=e=>{e.preventDefault();void run('cf_set_pet_favorite',{p_favorite:select.value||null,p_revision:s.favorite_revision},s)};
     content.append(form);
   }
   async function run(rpc,args={},expected=null){
     if(gameBusy||!current()||(expected&&snapshot!==expected))return;
     const account=gameAccountVersion,owner=user.id,readVersion=gameReadVersion;
     const active=()=>current()&&account===gameAccountVersion&&owner===user?.id&&readVersion===gameReadVersion;
     setGameBusy(true);snapshot=null;content.replaceChildren();status.textContent='正在核对云端陪伴档案…';
     try{
       const {data,error}=await sb.rpc(rpc,{p_species:pet.species,...args});
       if(!active())return;
       if(error)throw error;
       if(!validCompanionship(data,pet.species))throw Error('invalid companion response');
       if(rpc==='cf_record_pet_memory'&&(data.server_day!==args.p_day||data.memories[args.p_action]?.last!==args.p_day))throw Error('unconfirmed memory');
       if(rpc==='cf_set_pet_favorite'&&(data.favorite!==args.p_favorite||data.favorite_revision<args.p_revision||(expected.favorite!==args.p_favorite&&data.favorite_revision<=args.p_revision)))throw Error('unconfirmed favorite');
       render(data);status.textContent=rpc==='cf_pet_companionship'?'已读取本人宠物陪伴记忆。':'云端陪伴已确认；不增加经验或资源。';
     }catch(error){
       if(!active())return;
       if(rpc==='cf_pet_companionship'){
         status.textContent=['PGRST202','42883'].includes(error?.code)?'云端陪伴服务尚未部署；本机记忆保持原样。':'云端记忆读取失败，未将错误当作空记忆。';
       }else{
         status.textContent=error?.code==='40001'?'另一设备已修改喜好；请核对后自行决定。':'未能确认操作结果；请核对云端记忆，不会自动重试。';
         try{
           const {data,error}=await sb.rpc('cf_pet_companionship',{p_species:pet.species});
           if(active()&&!error&&validCompanionship(data,pet.species))render(data);
         }catch{/* keep explicit unknown status */}
       }
     }finally{if(active())setGameBusy(false)}
   }
   refresh.onclick=()=>void run('cf_pet_companionship');
 }



 const historyItems={scarf:'围巾',trip:'旅行',treat:'宠物零食'};
 function validResourceHistory(h,end){
   if(!h||h.schema_version!==1||!validCompanionDay(end)||end<'1900-01-14'||h.end_day!==end||
      !validCompanionDay(h.server_day)||end>h.server_day||!validCompanionDay(h.start_day)||
      Date.parse(end)-Date.parse(h.start_day)!==13*86400000||
      !Array.isArray(h.credits)||h.credits.length>56||!Array.isArray(h.spends))return false;
   const within=d=>validCompanionDay(d)&&d>=h.start_day&&d<=end;
   const species=v=>typeof v==='string'&&Object.hasOwn(gameNames,v);
   const creditKeys=new Set(),requests=new Set(),uniqueSpends=new Set();
   for(const c of h.credits){
     if(!c||!within(c.day)||typeof c.kind!=='string'||!Object.hasOwn(dailyKinds,c.kind)||
        c.slot!==(['movement','rest'].includes(c.kind)?'activity':c.kind)||
        c.coins!==1||c.food!==(['meal','measurement'].includes(c.kind)?1:0)||
        c.xp!==(c.kind==='measurement'?5:2)||(c.species!==null&&!species(c.species))||
        !(c.stage_start===null&&c.goal_version===null||
          validCompanionDay(c.stage_start)&&c.stage_start<=c.day&&Date.parse(c.day)-Date.parse(c.stage_start)<=13*86400000&&validCount(c.goal_version)&&c.goal_version>0))return false;
     const key=c.day+'|'+c.slot;if(creditKeys.has(key))return false;creditKeys.add(key);
   }
   for(const p of h.spends){
     if(!p||!within(p.day)||!species(p.species)||typeof p.item!=='string'||!Object.hasOwn(historyItems,p.item)||
        typeof p.request_id!=='string'||!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(p.request_id)||
        p.coins!==({scarf:3,trip:2,treat:0}[p.item])||p.food!==(p.item==='treat'?1:0))return false;
     const key=p.request_id.toLowerCase();if(requests.has(key))return false;requests.add(key);
     // Match the database's permanent scarf and per-pet daily travel uniqueness.
     // Distinct request UUIDs must not conceal an impossible duplicate purchase.
     const businessKey=p.item==='scarf'?'scarf|'+p.species:p.item==='trip'?'trip|'+p.species+'|'+p.day:null;
     if(businessKey!==null){if(uniqueSpends.has(businessKey))return false;uniqueSpends.add(businessKey);}
   }
   return true;
 }
 function validCollectionHistory(h,end){
   if(!h||h.schema_version!==2||!Array.isArray(h.collection_events)||
      !validResourceHistory({...h,schema_version:1},end))return false;
   const keys=new Set();
   for(const e of h.collection_events){
     if(!e||typeof e!=='object'||Array.isArray(e)||!validCompanionDay(e.day)||
        e.day<h.start_day||e.day>end||typeof e.source_key!=='string')return false;
     const species=typeof e.species==='string'&&Object.hasOwn(gameNames,e.species);
     switch(e.kind){
       case 'care_award':
         if(!validCount(e.tier)||e.tier<1||e.source_key!==String(e.tier)||e.tokens!==1)return false;
         break;
       case 'stage_award':
         if(!validCompanionDay(e.stage_start)||e.stage_start>e.day||e.source_key!==e.stage_start||e.tokens!==1)return false;
         break;
       case 'keepsake_redemption':
         if(!species||e.source_key!==e.species||e.tokens!==-1)return false;
         break;
       case 'wish_selection':
         if(!species||!validCompanionDay(e.earned_day)||e.earned_day>e.day||e.source_key!==e.earned_day||e.tokens!==0)return false;
         break;
       default:return false;
     }
     const key=e.kind+'|'+e.source_key;
     if(keys.has(key))return false;
     keys.add(key);
   }
   return true;
 }
 function describeCollectionEvent(e){
   const prefix=e.day+' · ';
   switch(e.kind){
     case 'care_award':return prefix+'累计健康纪念 · 第 '+e.tier+' 档 · +1 星徽';
     case 'stage_award':return prefix+'阶段复核奖励 · 阶段 '+e.stage_start+' · +1 星徽';
     case 'keepsake_redemption':return prefix+'纪念挂饰兑换 · '+gameNames[e.species]+' · −1 星徽';
     case 'wish_selection':return prefix+'免费星愿收藏 · '+gameNames[e.species]+' · 健康资格日 '+e.earned_day+' · 不消耗星徽';
   }
 }
 // Summarize only previously validated server credits; never infer unrecorded behavior or spendable balance.
 function resourceHistoryDaily(h){
  const rows=Array.from({length:14},(_,i)=>({day:new Date(Date.parse(h.end_day)-i*86400000).toISOString().slice(0,10),slots:{},coins:0,food:0,xp:0,allocatedXp:0,unallocatedXp:0,petXp:{},spentCoins:0,spentFood:0,spendCount:0}));
  const byDay=new Map(rows.map(row=>[row.day,row]));
  for(const c of h.credits){
    const row=byDay.get(c.day);
    row.slots[c.slot]=c.kind;
    row.coins+=c.coins;row.food+=c.food;row.xp+=c.xp;
    if(c.species===null){row.unallocatedXp+=c.xp;}
    else{row.allocatedXp+=c.xp;row.petXp[c.species]=(row.petXp[c.species]||0)+c.xp;}
  }
  for(const p of h.spends){
    const row=byDay.get(p.day);
    row.spentCoins+=p.coins;row.spentFood+=p.food;row.spendCount++;
  }
  return rows;
}
 function attachResourceHistory(snapshot){
   const make=(tag,id,label)=>{const e=document.createElement(tag);if(id)e.id=id;if(label)e.textContent=label;return e};
   const panel=make('section','cloudHistoryPanel'),form=make('form','cloudHistoryForm'),label=make('label','','查询截止日（服务端 UTC）'),end=make('input','cloudHistoryEnd'),read=make('button','cloudHistoryRead','读取14天资源流水'),status=make('p','cloudHistoryStatus'),content=make('div','cloudHistoryContent');
   end.type='date';end.min='1900-01-14';end.max=snapshot.server_day;end.value=snapshot.server_day;end.required=true;
   read.type='submit';status.setAttribute('role','status');label.append(end);form.append(label,read);
   panel.append(make('h3','','本人云端资源账本'),make('p','','核对健康入账、经验归属、计划版本、道具消费及星徽与星愿历史。每次查询14天，含截止日；不含旧本机流水，不改变余额。旧版服务器仅显示基础流水。'),form,status,content);
   $('cloudPetData').append(panel);
   let version=0;
   function render(h){
     content.replaceChildren(make('p','','查询区间 '+h.start_day+' 至 '+h.end_day+' · 服务端日期 '+h.server_day));
     const section=(title,id,rows,describe)=>{
       content.append(make('h4','',title+' · '+rows.length+' 条'));
       if(!rows.length){content.append(make('p','','此区间暂无记录。'));return}
       const list=make('ul',id);
       for(const row of rows){
         const li=make('li','',describe(row));li.style.overflowWrap='anywhere';list.append(li);
       }
       content.append(list);
     };
     const daily=make('details','cloudHistoryDaily'),summary=make('summary','','按日核对健康入账（14天）');
     daily.append(summary,make('p','','仅反映此区间本人已入账流水；未见入账不代表未完成健康行为，不要求补记录。以下为健康入账与道具支出，不是当前余额或健康评分。历史未分配经验不计为某只宠物成长；星徽与星愿另列。'));
     const dailyList=make('ul','cloudHistoryDailyRows');
     for(const row of resourceHistoryDaily(h)){
       const li=make('li','',row.day+' · '+Object.keys(row.slots).length+'/4 类已入账');
       li.dataset.day=row.day;
       for(const [slot,label] of [['measurement','体测'],['meal','饮食'],['activity','活动 / 恢复'],['sleep','睡眠']]){
         const line=make('div','',label+'：'+(row.slots[slot]?dailyKinds[row.slots[slot]]+' · 已入账':'未见入账'));
         line.dataset.slot=slot;li.append(line);
       }
       li.append(make('div','','收入：+'+row.coins+' 星星 / +'+row.food+' 零食 / +'+row.xp+' XP'));
       const xp=make('div','','经验归属：已分配 '+row.allocatedXp+' XP / 未分配 '+row.unallocatedXp+' XP');
       xp.dataset.detail='xp';li.append(xp);
       for(const [species,amount] of Object.entries(row.petXp).sort(([a],[b])=>a.localeCompare(b))){
         const petLine=make('div','',gameNames[species]+'：+'+amount+' XP');
         petLine.dataset.species=species;li.append(petLine);
       }
       const expense=make('div','','道具支出：−'+row.spentCoins+' 星星 / −'+row.spentFood+' 零食 · '+row.spendCount+' 笔');
       expense.dataset.detail='expense';li.append(expense);
       dailyList.append(li);
     }
     daily.append(dailyList);content.append(daily);
     section('健康入账','cloudHistoryCredits',h.credits,c=>c.day+' · '+dailyKinds[c.kind]+' · +'+c.coins+' 星星 / +'+c.food+' 零食 / '+c.xp+' XP · '+(c.species===null?'经验尚未分配':'经验归属：'+gameNames[c.species])+' · '+(c.stage_start===null?'未记录计划版本':'原始计划 '+c.stage_start+' · 版本 '+c.goal_version));
     section('道具消费','cloudHistorySpends',h.spends,p=>p.day+' · '+historyItems[p.item]+' · '+gameNames[p.species]+' · −'+p.coins+' 星星 / −'+p.food+' 零食 · 请求 '+p.request_id);
     if(h.schema_version===2){
       section('星徽与星愿流水','cloudHistoryCollections',h.collection_events,describeCollectionEvent);
     }else{
       content.append(make('p','cloudHistoryLegacy','旧版服务器：星徽与星愿流水尚不可读取，不代表没有记录。'));
     }
   }
   const reset=()=>{++version;content.replaceChildren();status.textContent='请读取所选日期的历史流水。'};
   end.oninput=reset;end.onchange=reset;
   form.onsubmit=async e=>{
     e.preventDefault();
     const day=end.value;
     if(gameBusy||!user||!member||!panel.isConnected||gameSnapshot!==snapshot)return;
     reset();
     if(!validCompanionDay(day)||day<end.min||day>end.max){status.textContent='请选择有效历史截止日。';return}
     const request=version,account=gameAccountVersion,owner=user.id;
     const active=()=>panel.isConnected&&gameSnapshot===snapshot&&request===version&&account===gameAccountVersion&&owner===user?.id&&!!member&&end.value===day;
     status.textContent='正在读取本人资源流水…';
     try{
       let {data,error}=await sb.rpc('cf_resource_history_v2',{p_end:day});
       if(!active())return;
       const legacy=['PGRST202','42883'].includes(error?.code);
       if(legacy){
         ({data,error}=await sb.rpc('cf_resource_history',{p_end:day}));
         if(!active())return;
       }
       if(error)throw error;
       if(!(legacy?validResourceHistory(data,day):validCollectionHistory(data,day)))throw Error('invalid resource history');
       render(data);status.textContent=legacy?'已读取本人基础云端资源流水（旧版）。':'已读取本人云端资源流水。';
     }catch(error){
       if(!active())return;
       status.textContent=['PGRST202','42883'].includes(error?.code)?'云端资源历史服务尚未部署；原有资源保持不变。':'资源流水读取失败，未将错误当作空记录。';
     }
   };
 }

 function validWishCollection(s){
   if(!s||typeof s!=='object'||Array.isArray(s)||s.rule!=='daily_health_choice_v1'||!validCompanionDay(s.server_day)||!Array.isArray(s.available_days)||!Array.isArray(s.claims))return false;
   const seen=new Set();
   for(const day of s.available_days){
     if(!validCompanionDay(day)||day>s.server_day||seen.has(day))return false;
     seen.add(day);
   }
   for(const c of s.claims){
     if(!c||typeof c!=='object'||Array.isArray(c)||!validCompanionDay(c.earned_day)||c.earned_day>s.server_day||seen.has(c.earned_day)||typeof c.species!=='string'||!Object.hasOwn(gameNames,c.species))return false;
     seen.add(c.earned_day);
   }
   return true;
 }
 function attachWishCollection(){
   const make=(tag,id,label)=>{const e=document.createElement(tag);if(id)e.id=id;if(label)e.textContent=label;return e};
   const panel=make('div','cloudWishPanel'),refresh=make('button','cloudWishRead','读取云端星愿'),status=make('p','cloudWishStatus'),content=make('div','cloudWishContent');
   refresh.type='button';status.setAttribute('role','status');
   panel.append(make('h3','','云端星愿收藏'),make('p','','每个已入账健康日可免费自选一张，领取资格不失效，不消耗资源。与旧本机收藏暂时分开，不自动合并。'),refresh,status,content);
   $('cloudPetData').append(panel);
   let snapshot=null;
   const current=()=>panel.isConnected&&!!user&&!!member&&!!gameSnapshot;
   function render(s){
     snapshot=s;content.replaceChildren(make('p','','可领取 '+s.available_days.length+' 张 · 已收藏 '+s.claims.length+' 张'));
     if(s.available_days.length){
       const form=make('form','cloudWishForm'),dayLabel=make('label','','健康入账日期'),day=make('select','cloudWishDay'),speciesLabel=make('label','','自选收藏（指定获得，100%）'),species=make('select','cloudWishSpecies');
       const option=(value,label)=>{const o=make('option','',label);o.value=value;return o};
       for(const value of [...s.available_days].sort())day.append(option(value,value));
       species.append(option('','请选择收藏'));species.required=true;
       for(const [value,name] of Object.entries(gameNames))species.append(option(value,name));
       dayLabel.append(day);speciesLabel.append(species);
       const submit=make('button','','免费领取指定星愿卡');submit.type='submit';
       form.append(dayLabel,speciesLabel,submit);
       form.onsubmit=e=>{
         e.preventDefault();
         if(snapshot!==s||!s.available_days.includes(day.value)||!Object.hasOwn(gameNames,species.value))return;
         void run('cf_claim_wish_choice',{p_earned_day:day.value,p_species:species.value},s);
       };
       content.append(form);
     }else content.append(make('p','','暂无未领取资格，无需补做任务。'));
     const list=make('ul','cloudWishClaims');
     for(const c of [...s.claims].sort((a,b)=>b.earned_day.localeCompare(a.earned_day)))list.append(make('li','',c.earned_day+' · '+gameNames[c.species]));
     content.append(list);
   }
   async function run(rpc,args={},expected=null){
     if(gameBusy||!current()||(expected&&snapshot!==expected))return;
     const account=gameAccountVersion,owner=user.id,version=gameReadVersion;
     const active=()=>current()&&account===gameAccountVersion&&owner===user?.id&&version===gameReadVersion;
     setGameBusy(true);snapshot=null;content.replaceChildren();status.textContent='正在核对云端星愿…';
     try{
       const {data,error}=await sb.rpc(rpc,args);
       if(!active())return;
       if(error)throw error;
       if(!validWishCollection(data))throw Error('invalid wish collection');
       if(rpc==='cf_claim_wish_choice'&&!data.claims.some(c=>c.earned_day===args.p_earned_day&&c.species===args.p_species))throw Error('unconfirmed wish');
       render(data);status.textContent=rpc==='cf_wish_collection'?'已读取本人云端星愿。':'指定星愿卡已确认收藏；不扣资源，不增加经验。';
     }catch(error){
       if(!active())return;
       if(rpc==='cf_wish_collection'){
         status.textContent=['PGRST202','42883'].includes(error?.code)?'云端星愿服务尚未部署；本机收藏保持原样。':'云端星愿读取失败，未将错误当作空收藏。';
       }else{
         status.textContent=error?.code==='40001'?'该日期已在另一设备领取；请核对收藏。':'未能确认领取结果；请核对云端收藏，不会自动重试。';
         try{
           const {data,error}=await sb.rpc('cf_wish_collection');
           if(active()&&!error&&validWishCollection(data)){
             render(data);
             if(data.claims.some(c=>c.earned_day===args.p_earned_day&&c.species===args.p_species))status.textContent='已核对云端：指定星愿卡已确认收藏；不会自动重试。';
           }
         }catch{/* result remains unknown */}
       }
     }finally{if(active())setGameBusy(false)}
   }
   refresh.onclick=()=>void run('cf_wish_collection');
 }

 async function refreshGamePreview(){
   const version=++gameReadVersion, owner=user?.id;
   if(!owner||!member){clearGamePreview('登录并绑定账号后可查看云端档案。');return;}
   clearGamePreview('正在读取本人云端档案…');
   try{
     const {data,error}=await sb.rpc('cf_game_snapshot');
     if(version!==gameReadVersion||user?.id!==owner||!member)return;
     if(error)throw error;
     if(!validGameSnapshot(data)){clearGamePreview('云端档案版本不兼容，未读取余额。',true);return;}
     const names=gameNames;
     const stages={young:'幼年期',growing:'成长期',mature:'成熟期',companion:'陪伴期'};
     $('cloudPetWallet').textContent='星星 '+data.coins+' · 零食 '+data.food+' · 星徽 '+data.care.tokens;
     for(const pet of data.pets){
       const li=document.createElement('li');
       li.textContent=(pet.display_name||names[pet.species])+' · Lv.'+pet.level+' · '+pet.xp+' XP · '+stages[pet.life_stage]+(pet.scarf?' · 已解锁围巾':'')+(pet.keepsake?' · 已收藏挂饰':'');
       const form=document.createElement('form');form.className='cloud-rename-form';
       const label=document.createElement('label');label.textContent='修改 '+(pet.display_name||names[pet.species])+' 的名字';
       const input=document.createElement('input');input.type='text';input.required=true;input.maxLength=48;input.value=pet.display_name||names[pet.species];input.autocomplete='off';label.append(input);
       const button=document.createElement('button');button.type='submit';button.textContent='保存云端名字';
       input.disabled=button.disabled=gameBusy;form.append(label,button);li.append(form);
       form.onsubmit=e=>{e.preventDefault();void renameGamePet(pet,input.value)};
       const redeem=document.createElement('button');redeem.type='button';redeem.className='cloud-keepsake';
       redeem.textContent=pet.keepsake?'已收藏成长纪念挂饰':data.care.tokens<1?'纪念挂饰 · 需要1枚星徽':'兑换成长纪念挂饰 · 1枚星徽';
       redeem.dataset.locked=String(pet.keepsake||data.care.tokens<1);
       redeem.disabled=gameBusy||redeem.dataset.locked==='true';
       redeem.onclick=()=>void redeemGameKeepsake(pet);
       li.append(redeem);
       // Only expose unique purchases here: an ambiguous response cannot double-charge.
       const purchases=document.createElement('div');purchases.className='cloud-purchases';
       for(const item of ['scarf','trip']){
         const purchase=document.createElement('button');purchase.type='button';purchase.className='cloud-buy-'+item;
         const state=gamePurchaseState(data,pet,item);
         purchase.textContent=state.label;purchase.dataset.locked=String(!state.allowed);
         purchase.disabled=gameBusy||!state.allowed;
         purchase.onclick=()=>void buyGameItem(pet,item);
         purchases.append(purchase);
       }
       li.append(purchases);
       attachCompanionship(li,pet);
       attachPetSkills(li,pet);
       $('cloudPetList').append(li);
     }
     if(!data.pets.length){const li=document.createElement('li');li.textContent='云端暂无已领养宠物；本机宠物未被迁移。';$('cloudPetList').append(li);}
     gameSnapshot=data;
     attachWishCollection();
     if(validCompanionDay(data.server_day))attachResourceHistory(data);
     const cp=$('cloudCreditPet');cp.replaceChildren();
     for(const p of data.pets){const o=document.createElement('option');o.value=p.species;o.textContent=p.display_name||names[p.species];cp.append(o);}
     $('cloudCreditKind').value='';$('cloudCreditForm').hidden=!data.pets.length;
     renderDailyCredits(data);
     renderStageGoal(data);
     renderRecoveryStatus();
     renderStageReviewSelector(data);
     const days=data.care.care_days;
     $('cloudCareProgress').textContent=validCount(days)?'累计有效健康日 '+days+' 天 · 每7天可获1枚星徽；不限连续或领取期限。':'累计健康日暂不可用。';
     const available=validCount(data.care_available)&&validCount(days)&&data.care_available<=Math.floor(days/7)?data.care_available:null;
     if(available!==null)$('cloudCareProgress').textContent+=' 当前可领取 '+available+' 枚累计星徽（不含阶段奖励）。';
     $('cloudClaimCare').dataset.locked=String(!validCount(days)||days<7||available===0);
     $('cloudClaimCare').disabled=gameBusy||$('cloudClaimCare').dataset.locked==='true';
     const select=$('cloudSpecies');select.replaceChildren();
     for(const [id,label] of Object.entries(gameNames)){
       if(data.pets.some(p=>p.species===id))continue;
       const option=document.createElement('option');option.value=id;option.textContent=label;select.append(option);
     }
     $('cloudAdoptForm').hidden=!select.options.length;
     $('cloudPetData').hidden=false;
     $('cloudPetStatus').textContent='已读取本人云端档案 · 服务端日期 '+data.server_day;
     $('cloudPetRefresh').disabled=gameBusy;
     if(recoveryOptIn){
       // An opted-in manual refresh must not race a recovery write or another read.
       const current=recoveryContext(data),wasBusy=gameBusy;
       setGameBusy(true);
       try{await readRecovery(data,current)}finally{if(current()&&!wasBusy)setGameBusy(false)}
     }
   }catch(error){
     if(version!==gameReadVersion||user?.id!==owner)return;
     clearGamePreview(['PGRST202','42883'].includes(error?.code)?'云端成长服务尚未部署；本机档案保持原样。':'暂时无法读取云端档案；未将错误当作零余额。',true);
   }
 }
 function setGameBusy(busy){
   gameBusy=busy;
   for(const el of $('cloudPetData').querySelectorAll('button,select,input'))el.disabled=busy||el.dataset.locked==='true';
   $('cloudPetRefresh').disabled=busy||!user||!member;
   updateMovementProtection();
 }
 $('cloudAdoptForm').onsubmit=async e=>{
   e.preventDefault();
   const species=$('cloudSpecies').value;
   if(gameBusy||!gameSnapshot||!user||!member||!Object.hasOwn(gameNames,species)||gameSnapshot.pets.some(p=>p.species===species))return;
   const account=gameAccountVersion,owner=user.id;
   const current=()=>account===gameAccountVersion&&user?.id===owner&&!!member;
   setGameBusy(true);$('cloudPetActionStatus').textContent='正在确认免费领养…';
   try{
     const {data,error}=await sb.rpc('cf_adopt_game_pet',{p_species:species});
     if(!current())return;
     if(error)throw error;
     if(!data||data.species!==species)throw Error('unexpected adoption response');
     $('cloudPetActionStatus').textContent='免费领养已确认。';
   }catch(error){
     if(!current())return;
     $('cloudPetActionStatus').textContent='未能确认领养结果，已请求刷新；请核对云端档案后再操作。';
   }finally{
     if(current()){try{await refreshGamePreview()}finally{if(current())setGameBusy(false)}}
   }
 };
 async function renameGamePet(pet,rawName){
   if(gameBusy||!gameSnapshot||!user||!member||!gameSnapshot.pets.includes(pet))return;
   const name=rawName.trim(), length=Array.from(name).length;
   if(length<1||length>24||/[\u0000-\u001f\u007f-\u009f]/u.test(name)){
     $('cloudPetActionStatus').textContent='请输入1至24个字符，不含控制字符。';return;
   }
   if(name===pet.display_name){$('cloudPetActionStatus').textContent='名字未变化。';return;}
   const account=gameAccountVersion,owner=user.id;
   const current=()=>account===gameAccountVersion&&user?.id===owner&&!!member;
   setGameBusy(true);$('cloudPetActionStatus').textContent='正在保存云端名字…';
   try{
     const {data,error}=await sb.rpc('cf_rename_game_pet',{p_species:pet.species,p_name:name,p_revision:pet.profile_revision});
     if(!current())return;
     if(error)throw error;
     if(data?.species!==pet.species||data.display_name!==name||!validCount(data.profile_revision)||data.profile_revision<=pet.profile_revision)throw Error('unexpected rename response');
     $('cloudPetActionStatus').textContent='云端名字已确认。';
   }catch(error){
     if(!current())return;
     $('cloudPetActionStatus').textContent=error?.code==='40001'?'另一设备已修改名字；正在刷新，请核对后自行决定是否修改。':'未能确认改名结果，已请求刷新；不会自动覆盖或重试。';
   }finally{
     if(current()){try{await refreshGamePreview()}finally{if(current())setGameBusy(false)}}
   }
 }
 async function redeemGameKeepsake(pet){
   if(gameBusy||!gameSnapshot||!user||!member||!gameSnapshot.pets.includes(pet)||pet.keepsake||gameSnapshot.care.tokens<1)return;
   const account=gameAccountVersion,owner=user.id;
   const current=()=>account===gameAccountVersion&&user?.id===owner&&!!member;
   setGameBusy(true);$('cloudPetActionStatus').textContent='正在兑换永久纪念挂饰…';
   try{
     const {data,error}=await sb.rpc('cf_redeem_care_keepsake',{p_species:pet.species});
     if(!current())return;
     if(error)throw error;
     if(data?.species!==pet.species||data.keepsake!==true||typeof data.inserted!=='boolean')throw Error('unexpected keepsake response');
     $('cloudPetActionStatus').textContent=data.inserted?'永久纪念挂饰兑换已确认。':'该宠物已收藏纪念挂饰，不重复扣除星徽。';
   }catch(error){
     if(!current())return;
     $('cloudPetActionStatus').textContent='未能确认兑换结果，已请求刷新；请核对收藏和星徽，不会自动重试。';
   }finally{
     if(current()){try{await refreshGamePreview()}finally{if(current())setGameBusy(false)}}
   }
 }
 function gamePurchaseState(s,p,item){
   if(item==='scarf'){
     if(p.scarf)return {allowed:false,label:'已永久解锁围巾'};
     if(p.xp<10)return {allowed:false,label:'围巾 · 需要10经验'};
     if(s.coins<3)return {allowed:false,label:'围巾 · 需要3颗星星'};
     return {allowed:true,label:'永久解锁围巾 · 3颗星星'};
   }
   if(item==='trip'){
     if(p.trip_day!==null&&!(typeof p.trip_day==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(p.trip_day)&&p.trip_day<=s.server_day))return {allowed:false,label:'旅行记录暂不可用'};
     if(p.trip_day===s.server_day)return {allowed:false,label:'已记录今日旅行'};
     if(p.xp<30)return {allowed:false,label:'旅行 · 需要30经验'};
     if(s.coins<2)return {allowed:false,label:'旅行 · 需要2颗星星'};
     return {allowed:true,label:'记录宠物旅行 · 2颗星星'};
   }
   return {allowed:false,label:'未知道具'};
 }
 async function buyGameItem(pet,item){
   const s=gameSnapshot;
   if(gameBusy||!s||!user||!member||!s.pets.includes(pet)||!gamePurchaseState(s,pet,item).allowed)return;
   // UUID + server uniqueness constrain the permanent outfit and per-day travel.
   // Repeatable treats intentionally remain unavailable until durable pending-request recovery exists.
   const request=crypto.randomUUID(),day=s.server_day,cost=item==='scarf'?3:2;
   const account=gameAccountVersion,owner=user.id;
   const current=()=>account===gameAccountVersion&&user?.id===owner&&!!member;
   setGameBusy(true);$('cloudPetActionStatus').textContent='正在确认云端道具消费…';
   try{
     const {data,error}=await sb.rpc('cf_spend_game_resource',{p_request:request,p_species:pet.species,p_item:item,p_day:day});
     if(!current())return;
     if(error)throw error;
     const spend=data?.spend;
     if(typeof data?.inserted!=='boolean'||spend?.request_id!==request||spend.user_id!==owner||spend.species!==pet.species||spend.item!==item||spend.day!==day||spend.coins!==cost||spend.food!==0)throw Error('unexpected spend response');
     $('cloudPetActionStatus').textContent=item==='scarf'?'云端围巾永久解锁已确认。':'云端旅行记录已确认；正式旅行场景尚未开放。';
   }catch(error){
     if(!current())return;
     $('cloudPetActionStatus').textContent='未能确认消费结果，已请求刷新；请核对云端余额和记录，不会自动重试。';
   }finally{
     if(current()){try{await refreshGamePreview()}finally{if(current())setGameBusy(false)}}
   }
 }
 const creditKinds=['meal','movement','rest','sleep','measurement'];
 $('cloudCreditForm').onsubmit=async e=>{
   e.preventDefault();
   const s=gameSnapshot, species=$('cloudCreditPet').value,kind=$('cloudCreditKind').value;
   if(gameBusy||!s||!user||!member||!creditKinds.includes(kind)||!s.pets.some(p=>p.species===species))return;
   if(kind==='movement'&&movementProtected(s)){
     updateMovementProtection();
     $('cloudPetActionStatus').textContent='当前运动记录已暂停；可选择等价恢复任务，未发放或扣除资源。';
     return;
   }
   const day=s.server_day,slot=['movement','rest'].includes(kind)?'activity':kind;
   const account=gameAccountVersion,owner=user.id;
   const current=()=>account===gameAccountVersion&&user?.id===owner&&!!member;
   setGameBusy(true);$('cloudPetActionStatus').textContent='正在核对本人健康记录…';
   try{
     // Once the user enables cloud recovery, do not submit movement against a cached
     // protection state. Another device may have chosen recovery since our last read.
     if(kind==='movement'&&recoveryOptIn){
       const active=recoveryContext(s);
       await readRecovery(s,active);
       if(!active())return;
       if(movementProtected(s)){
         $('cloudPetActionStatus').textContent='当前运动记录已暂停；最新云端恢复状态需核对，可选择等价恢复任务，未发放或扣除资源。';
         return;
       }
     }
     const {data,error}=await sb.rpc('cf_claim_pet_credit',{p_kind:kind,p_species:species,p_day:day});
     if(!current())return;
     if(error)throw error;
     const ev=data?.event, assignment=data?.assignment;
     if(typeof data?.inserted!=='boolean'||ev?.user_id!==owner||ev.day!==day||ev.slot!==slot||
       !creditKinds.includes(ev.kind)||(slot==='activity'?!['movement','rest'].includes(ev.kind):ev.kind!==kind)||
       assignment?.user_id!==owner||assignment.day!==day||assignment.slot!==slot||
       !Object.hasOwn(gameNames,assignment.species))throw Error('unexpected credit response');
     $('cloudPetActionStatus').textContent=(data.inserted?'云端健康记录已确认。':'此健康名额已记录，不重复发放资源。')+' 成长归属：'+(s.pets.find(p=>p.species===assignment.species)?.display_name||gameNames[assignment.species])+'。';
   }catch(error){
     if(!current())return;
     $('cloudPetActionStatus').textContent=kind==='measurement'&&error?.code==='22023'&&error?.message==='confirmed cloud measurement required'
        ?'服务端未接受体测奖励：当天云端体测缺失或数值、单位需核对（体重斤、骨骼肌kg、体脂及水分%、睡眠小时）。可保留原记录或逐项修正，不必补称；也可选择恢复任务。已有资源不受影响，不会自动重试。'
        :error?.code==='22023'?'服务端未接受该记录；请核对服务端日期、已保存体测和个人恢复安排。不会自动重试。':'未能确认健康记录结果，已请求刷新；不会自动重试。';
   }finally{
     if(current()){try{await refreshGamePreview()}finally{if(current())setGameBusy(false)}}
   }
 };
 $('cloudClaimCare').onclick=async()=>{
   const s=gameSnapshot;
   if(gameBusy||!s||!user||!member||!validCount(s.care.care_days)||s.care.care_days<7)return;
   const account=gameAccountVersion,owner=user.id;
   const current=()=>account===gameAccountVersion&&user?.id===owner&&!!member;
   setGameBusy(true);$('cloudPetActionStatus').textContent='正在核对累计健康日…';
   try{
     const {data,error}=await sb.rpc('cf_claim_care_milestones');
     if(!current())return;
     if(error)throw error;
     if(!validCount(data?.care_days)||!validCount(data.new_tokens)||!validCount(data.earned_tiers)||data.earned_tiers!==Math.floor(data.care_days/7)||data.new_tokens>data.earned_tiers)throw Error('unexpected milestone response');
     $('cloudPetActionStatus').textContent=data.new_tokens?'已确认领取 '+data.new_tokens+' 枚纪念星徽。':'没有新的累计星徽可领取，已有收藏不受影响。';
   }catch(error){
     if(!current())return;
     $('cloudPetActionStatus').textContent='未能确认星徽领取结果，已请求刷新；请核对钱包，不会自动重试。';
   }finally{
     if(current()){try{await refreshGamePreview()}finally{if(current())setGameBusy(false)}}
   }
 };
 $('cloudPetRefresh').onclick=()=>{if(!gameBusy){$('cloudPetActionStatus').textContent='';void refreshGamePreview()}};



 // Private, explicit management evidence reads/writes, independent of the game snapshot.
 let managementRequest=0, managementPreview=null, managementBusy=false;
 const managementPanelControls=$('cloudManagementControls'), managementDay=$('cloudManagementDay'),
   managementForm=$('cloudManagementForm'), managementStatus=$('cloudManagementStatus');
 const managementUtcDay=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
 const validManagementDay=day=>typeof day==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(day)&&
   day>='2026-12-02'&&day<=managementUtcDay()&&Number.isFinite(Date.parse(day))&&new Date(day).toISOString().slice(0,10)===day;
 function validManagementPreview(p,day){
   if(!p||p.day!==day||!validCount(p.revision)||!p.answers||typeof p.answers!=='object'||Array.isArray(p.answers))return false;
   if(Object.entries(p.answers).some(([k,v])=>!managementRubric.some(([id])=>id===k)||typeof v!=='string'||!Object.hasOwn(managementStates,v)))return false;
   if(p.revision===0&&Object.keys(p.answers).length)return false;
   const expected=managementScore(p.answers),report=p.report;
   if(!report||report.rule!==1||report.coverage!==expected.coverage||report.score!==expected.score||
     report.needs_review!==expected.needsReview||!report.parts||Object.keys(report.parts).length!==expected.parts.length)return false;
   return expected.parts.every(x=>{
     const actual=report.parts[x.key];
     return !!actual&&actual.weight===x.weight&&actual.state===(x.state||null)&&actual.points===x.points;
   });
 }
 // Score sharing is explicit and never stores partner data locally.
 let sharePreview=null;
 const shareRead=$('cloudShareRead'),shareGrant=$('cloudShareGrant'),shareRevoke=$('cloudShareRevoke');
 const validShareDay=day=>validManagementDay(day)&&day<='2026-12-29';
 const shareUuid=id=>typeof id==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
 function validSharePreview(p,day,owner){
   if(!p||p.day!==day||!validCount(p.consent_version)||typeof p.partner_available!=='boolean'||
      (p.partner_available?(!shareUuid(p.partner_id)||p.partner_id===owner):p.partner_id!==null)||
      !(p.own_shared_revision===null||(p.partner_available&&p.consent_version>0&&Number.isSafeInteger(p.own_shared_revision)&&p.own_shared_revision>0)))return false;
   const q=p.partner_score;
   return q===null||(p.partner_available&&q?.rule===1&&Number.isSafeInteger(q.revision)&&q.revision>0&&
     Number.isFinite(q.score)&&q.score>=0&&q.score<=100&&Number.isInteger(q.score*2));
 }
 function savedScoreReady(day){
   const p=managementPreview;
   return validManagementPreview(p,day)&&p.revision>0&&p.report.score!==null&&managementRubric.every(([id])=>
     managementForm.querySelector('[data-cloud-management-field="'+id+'"]')?.value===(p.answers[id]||''));
 }
 function updateShareButtons(){
   const day=managementDay.value,p=sharePreview,available=!!user&&!!member&&validShareDay(day),ready=available&&validSharePreview(p,day,user?.id);
   shareRead.disabled=managementBusy||!available;
   shareGrant.disabled=managementBusy||!ready||!p.partner_available||!savedScoreReady(day)||p.own_shared_revision===managementPreview?.revision;
   shareRevoke.disabled=managementBusy||!ready;
 }

 // Read-only coverage is separate from scores and payout.
 const coverageRead=$('cloudCoverageRead');
 const coverageDates=[['2026-12-02','2026-12-08'],['2026-12-09','2026-12-15'],['2026-12-16','2026-12-22'],['2026-12-23','2026-12-29'],['2026-12-02','2026-12-29']];
 function validCoverage(p){
   const date=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
   if(!p||p.rule!==1||!date(p.as_of)||!Array.isArray(p.windows)||p.windows.length!==5)return false;
   const seen=new Map();
   return p.windows.every((w,i)=>{
     const [start,end]=coverageDates[i];
     if(!w||w.id!==i+1||w.start_day!==start||w.end_day!==end||!Array.isArray(w.days))return false;
     const expected=Math.max(0,Math.round((Date.parse(p.as_of<end?p.as_of:end)-Date.parse(start))/86400000)+1);
     if(w.days.length!==expected||w.observed_days!==expected)return false;
     let mutual=0,fair=0,fairMutual=0;
     for(let j=0;j<expected;j++){
       const d=w.days[j],day=new Date(Date.parse(start)+j*86400000).toISOString().slice(0,10);
       const isFair=day>='2026-12-05'&&day<='2026-12-09';
       if(!d||d.day!==day||typeof d.both_confirmed!=='boolean'||d.fair_observation!==isFair)return false;
       if(seen.has(day)&&seen.get(day)!==d.both_confirmed)return false;
       seen.set(day,d.both_confirmed);
       mutual+=Number(d.both_confirmed);fair+=Number(isFair);fairMutual+=Number(isFair&&d.both_confirmed);
     }
     return w.both_confirmed_days===mutual&&w.fair_observation_days===fair&&w.fair_both_confirmed_days===fairMutual;
   });
 }
 function clearCoverage(message='尚未读取云端比赛覆盖。'){
   if(!coverageRead)return;
   const details=$('cloudCoverageDetails');details.hidden=true;details.replaceChildren();
   $('cloudCoverageStatus').textContent=message;
 }
 function renderCoverage(p){
   const details=$('cloudCoverageDetails');details.replaceChildren();
   for(const w of p.windows){
     const section=document.createElement('details');
     const title=document.createElement('summary');
     title.textContent=(w.id===5?'28天大赛':'第'+w.id+'轮小赛')+' · '+w.start_day+' 至 '+w.end_day;
     const count=document.createElement('p');
     count.textContent=w.observed_days?'双方有效确认 '+w.both_confirmed_days+' 日 / 已到 '+w.observed_days+' 日':'尚未开始';
     const fair=document.createElement('p');
     fair.className='trend-meta';fair.textContent='公平观察：双方有效确认 '+w.fair_both_confirmed_days+' 日 / 已到 '+w.fair_observation_days+' 日';
     const list=document.createElement('ul');
     for(const d of w.days){
       const li=document.createElement('li');li.textContent=d.day+' · '+(d.both_confirmed?'双方有效确认':'尚无双方有效确认')+(d.fair_observation?' · 公平观察':'');list.append(li);
     }
     section.append(title,count,fair,list);details.append(section);
   }
   details.hidden=false;
   $('cloudCoverageStatus').textContent='服务器 UTC '+p.as_of+' 的只读快照。其他设备修改或撤回后请重新读取；不代表最终比分。';
 }
 if(coverageRead)coverageRead.onclick=async()=>{
   if(managementBusy||!user||!member)return;
   const current=managementContext(managementDay.value);
   setManagementBusy(true);clearCoverage('正在读取五个比赛窗口…');
   try{
     const {data,error}=await sb.rpc('cf_competition_confirmation_coverage');
     if(!current())return;if(error)throw error;
     if(!validCoverage(data))throw Error('unexpected competition coverage');
     renderCoverage(data);
   }catch(error){
     if(current())clearCoverage(['PGRST202','42883'].includes(error?.code)?'云端比赛覆盖服务尚未部署。':'云端比赛覆盖暂不可用，请重新读取。');
   }finally{if(current())setManagementBusy(false)}
 };

 // Explicit review of the exact server-issued pair; never store partner evidence locally.
 let confirmationPreview=null;
 const confirmationRead=$('cloudConfirmationRead'),confirmationAccept=$('cloudConfirmationAccept'),confirmationRevoke=$('cloudConfirmationRevoke');
 function validConfirmationPreview(p,day,owner){
   if(!p||p.day!==day||!validCount(p.version)||!['own_confirmed','partner_confirmed','both_confirmed'].every(k=>typeof p[k]==='boolean')||
      p.both_confirmed!==(p.own_confirmed&&p.partner_confirmed)||p.own_confirmed&&p.version===0)return false;
   if(p.pair_key===null)return p.scores===null&&!p.own_confirmed&&!p.partner_confirmed;
   const k=p.pair_key,m=k?.members,q=p.scores;
   if(k?.day!==day||k.rule!==1||!m||typeof m!=='object'||Array.isArray(m)||!q||typeof q!=='object'||Array.isArray(q))return false;
   const ids=Object.keys(m);
   return ids.length===2&&ids.includes(owner)&&Object.keys(q).length===2&&ids.every(id=>
     shareUuid(id)&&Number.isSafeInteger(m[id]?.revision)&&m[id].revision>0&&
     Number.isSafeInteger(m[id]?.consent_version)&&m[id].consent_version>0&&
     Object.hasOwn(q,id)&&Number.isFinite(q[id])&&q[id]>=0&&q[id]<=100&&Number.isInteger(q[id]*2));
 }
 function sameConfirmationPair(a,b){
   if(!a||!b||a.day!==b.day||a.rule!==b.rule)return false;
   const ids=Object.keys(a.members);
   return ids.length===Object.keys(b.members).length&&ids.every(id=>a.members[id].revision===b.members[id]?.revision&&a.members[id].consent_version===b.members[id]?.consent_version);
 }
 function updateConfirmationButtons(){
   if(!confirmationRead)return;
   const day=managementDay.value,p=confirmationPreview,available=!!user&&!!member&&validShareDay(day);
   const ready=available&&validConfirmationPreview(p,day,user?.id)&&p.pair_key!==null;
   confirmationRead.disabled=managementBusy||!available;
   confirmationAccept.disabled=managementBusy||!ready||p.own_confirmed;
   confirmationRevoke.disabled=managementBusy||!ready||!p.own_confirmed;
 }
 function clearConfirmation(message='尚未读取确认报告。'){
   confirmationPreview=null;clearCoverage();
   if(!confirmationRead)return;
   $('cloudConfirmationDetails').hidden=true;
   for(const id of ['cloudConfirmationOwn','cloudConfirmationPartner','cloudConfirmationResult'])$(id).textContent='';
   $('cloudConfirmationStatus').textContent=message;updateConfirmationButtons();
 }
 function renderConfirmation(p,message=''){
   confirmationPreview=p;
   if(p.pair_key===null){clearConfirmation((message?message+' ':'')+'双方尚未共享同一日期的完整评分，暂无可确认报告。');return;}
   const owner=user.id,partner=Object.keys(p.pair_key.members).find(id=>id!==owner);
   const describe=id=>p.scores[id]+'/100 · 评价版本 '+p.pair_key.members[id].revision+' · 授权版本 '+p.pair_key.members[id].consent_version;
   $('cloudConfirmationOwn').textContent='本人：'+describe(owner)+' · '+(p.own_confirmed?'已确认':'未确认');
   $('cloudConfirmationPartner').textContent='伴侣（账号尾号 '+partner.slice(-8)+'）：'+describe(partner)+' · '+(p.partner_confirmed?'已确认':'未确认');
   $('cloudConfirmationResult').textContent=p.both_confirmed?'双方已确认同一版本健康证据。':'尚未完成双方确认。';
   $('cloudConfirmationDetails').hidden=false;
   $('cloudConfirmationStatus').textContent=message||'请核对所选日期和双方已保存评分后，自主决定是否确认。';
   updateConfirmationButtons();
 }
 async function readConfirmation(day,current,message=''){
   clearConfirmation('正在读取双方确认报告…');
   try{
     const {data,error}=await sb.rpc('cf_management_confirmation_preview',{p_day:day});
     if(!current())return;if(error)throw error;
     if(!validConfirmationPreview(data,day,user.id))throw Error('unexpected confirmation preview');
     renderConfirmation(data,message);
   }catch(error){
     if(current())clearConfirmation((message?message+' ':'')+(['PGRST202','42883'].includes(error?.code)?'云端确认服务尚未部署。':'确认报告暂不可用，请重新读取。'));
   }
 }
 async function changeConfirmation(accept){
   const day=managementDay.value,p=confirmationPreview;
   if(managementBusy||!user||!member||!validShareDay(day)||!validConfirmationPreview(p,day,user.id)||
      !p.pair_key||p.own_confirmed===accept)return;
   const current=managementContext(day);setManagementBusy(true);clearConfirmation('正在核对本人确认…');
   try{
     const {data,error}=await sb.rpc('cf_set_management_confirmation',{p_day:day,p_version:p.version,p_pair_key:accept?p.pair_key:null});
     if(!current())return;if(error)throw error;
     if(!validConfirmationPreview(data,day,user.id)||data.version<Math.max(1,p.version)||data.own_confirmed!==accept||
        (accept&&(!sameConfirmationPair(p.pair_key,data.pair_key)||Object.keys(p.scores).some(id=>p.scores[id]!==data.scores[id]))))throw Error('unexpected confirmation response');
     renderConfirmation(data,accept?'本人已确认此版本健康证据。':'本人确认已撤回。');
   }catch(error){
     if(current())await readConfirmation(day,current,error?.code==='40001'?'报告或确认版本已变化，请核对后自行操作。':'未能确认操作结果，已请求读取；不会自动重试。');
   }finally{if(current())setManagementBusy(false)}
 }
 if(confirmationRead){
   confirmationRead.onclick=async()=>{
     const day=managementDay.value;
     if(managementBusy||!user||!member||!validShareDay(day))return;
     const current=managementContext(day);setManagementBusy(true);
     try{await readConfirmation(day,current)}finally{if(current())setManagementBusy(false)}
   };
   confirmationAccept.onclick=()=>changeConfirmation(true);
   confirmationRevoke.onclick=()=>changeConfirmation(false);
 }
 function clearShare(message='尚未读取授权状态。'){
   clearConfirmation();
   sharePreview=null;$('cloudShareDetails').hidden=true;$('cloudShareOwn').textContent='';$('cloudSharePartner').textContent='';
   $('cloudShareStatus').textContent=message;updateShareButtons();
 }
 function renderShare(p,message){
   sharePreview=p;
   const role=member.role==='男方'?'女方':'男方';
   $('cloudShareOwn').textContent=p.own_shared_revision===null?'本人：当前无有效共享':'本人：已共享评价版本 '+p.own_shared_revision;
   $('cloudSharePartner').textContent=!p.partner_available?'尚无已绑定伴侣。':
     role+'（账号尾号 '+p.partner_id.slice(-8)+'）：'+(p.partner_score===null?'暂无对方授权的完整评分':p.partner_score.score+'/100 · 版本 '+p.partner_score.revision);
   $('cloudShareDetails').hidden=false;$('cloudShareStatus').textContent=message||'已读取授权状态。仅共享完整的已保存评分。';updateShareButtons();
 }
 async function readShare(day,current,message=''){
   clearShare('正在读取授权状态…');
   try{
     const {data,error}=await sb.rpc('cf_management_share_preview',{p_day:day});
     if(!current())return;if(error)throw error;
     if(!validSharePreview(data,day,user.id))throw Error('unexpected share preview');
     renderShare(data,message);
   }catch(error){
     if(current())clearShare((message?message+' ':'')+(['PGRST202','42883'].includes(error?.code)?'云端授权服务尚未部署。':'授权状态暂不可用，请重新读取。'));
   }
 }
 shareRead.onclick=async()=>{
   const day=managementDay.value;
   if(managementBusy||!user||!member||!validShareDay(day))return;
   const current=managementContext(day);setManagementBusy(true);
   try{await readShare(day,current)}finally{if(current())setManagementBusy(false)}
 };
 async function changeShare(grant){
   const day=managementDay.value,p=sharePreview,m=managementPreview;
   if(managementBusy||!user||!member||!validShareDay(day)||!validSharePreview(p,day,user.id)||
      (grant&&(!p.partner_available||!savedScoreReady(day)||p.own_shared_revision===m.revision)))return;
   const current=managementContext(day);setManagementBusy(true);clearShare('正在确认本人授权…');
   try{
     const {data,error}=await sb.rpc('cf_set_management_share',{p_day:day,p_consent_version:p.consent_version,
       p_evidence_revision:grant?m.revision:null,p_recipient:grant?p.partner_id:null});
     if(!current())return;if(error)throw error;
     if(!validSharePreview(data,day,user.id)||data.consent_version<Math.max(1,p.consent_version)||
       (grant?(data.partner_id!==p.partner_id||data.own_shared_revision!==m.revision):data.own_shared_revision!==null))throw Error('unexpected consent response');
     renderShare(data,grant?'本人已授权共享该日评分。':'本人该日共享已撤回。');
   }catch(error){
     if(current())await readShare(day,current,error?.code==='40001'?'授权、评价或绑定账号已变化，请核对后自行操作。':'未能确认授权结果，已请求读取；不会自动重试。');
   }finally{if(current())setManagementBusy(false)}
 }
 shareGrant.onclick=()=>changeShare(true);
 shareRevoke.onclick=()=>changeShare(false);
 managementForm.addEventListener('change',()=>{updateShareButtons();clearConfirmation('评价表单已变化，请核对已保存报告。');});
 function clearManagementPreview(message){
   clearShare();
   managementPreview=null;managementForm.hidden=true;$('cloudManagementFields').replaceChildren();
   $('cloudManagementScore').textContent='';managementStatus.textContent=message;
 }
 function setManagementBusy(busy){
   managementBusy=busy;
   for(const el of managementPanelControls.querySelectorAll('button,input,select'))el.disabled=busy;
   updateShareButtons();updateConfirmationButtons();
   if(coverageRead)coverageRead.disabled=busy||!user||!member;
 }
 function resetManagementAccount(message,enabled=false){
   ++managementRequest;clearManagementPreview(message);managementPanelControls.hidden=!enabled;
   managementDay.max=managementUtcDay();managementDay.value=managementUtcDay();setManagementBusy(false);
 }
 function renderManagementPreview(p){
   managementPreview=p;
   const report=p.report;
   $('cloudManagementScore').textContent=report.score===null?'云端评分待评 · 有效覆盖 '+report.coverage+'/100':'云端健康管理评分 '+report.score+'/100';
   const fields=$('cloudManagementFields');fields.replaceChildren();
   for(const [id,label,weight,hint] of managementRubric){
     const part=report.parts[id],field=document.createElement('label');
     field.textContent=label+'（'+weight+'分） · '+(part.points===null?'待评':part.points+'分');
     const help=document.createElement('small');help.textContent=hint;field.append(help);
     const select=document.createElement('select');select.dataset.cloudManagementField=id;
     for(const [value,name] of [['','尚未记录'],...Object.entries(managementStates).map(([k,v])=>[k,v[0]])]){
       const option=document.createElement('option');option.value=value;option.textContent=name;select.append(option);
     }
     select.value=p.answers[id]||'';select.disabled=managementBusy;field.append(select);fields.append(field);
   }
   managementForm.hidden=false;updateShareButtons();
 }
 function managementContext(day){
   const request=++managementRequest,account=gameAccountVersion,owner=user?.id;
   return ()=>request===managementRequest&&account===gameAccountVersion&&!!owner&&user?.id===owner&&!!member&&managementDay.value===day;
 }
 function invalidateManagementDate(){
   ++managementRequest;clearManagementPreview('日期已变化，请读取所选日期。');setManagementBusy(false);
 }
 managementDay.addEventListener('input',invalidateManagementDate);
 managementDay.addEventListener('change',invalidateManagementDate);
 async function readCloudManagement(day,current,message=''){
   clearManagementPreview('正在读取本人云端评价…');
   try{
     const {data,error}=await sb.rpc('cf_management_preview',{p_day:day});
     if(!current())return;
     if(error)throw error;
     if(!validManagementPreview(data,day))throw Error('unexpected management preview');
     renderManagementPreview(data);window.dispatchEvent(new Event('cf-management-updated'));
     managementStatus.textContent=message||((data.revision?'已读取本人记录 · 版本 '+data.revision:'本人该日暂无云端评价')+(data.report.needs_review?' · 有待复核项目，暂不计算总分。':'。'));
   }catch(error){
     if(current())clearManagementPreview((message?message+' ':'')+(['PGRST202','42883'].includes(error?.code)?'云端评价服务尚未部署。':'云端评价暂不可用，未将错误当作零分；请重新读取。'));
   }
 }
 $('cloudManagementRead').onclick=async()=>{
   const day=managementDay.value;
   if(managementBusy||!user||!member||!validManagementDay(day))return;
   const current=managementContext(day);setManagementBusy(true);
   try{await readCloudManagement(day,current)}finally{if(current())setManagementBusy(false)}
 };
 managementForm.onsubmit=async e=>{
   e.preventDefault();
   const p=managementPreview,day=managementDay.value;
   if(managementBusy||!user||!member||!validManagementDay(day)||!validManagementPreview(p,day))return;
   const answers={};
   for(const [id] of managementRubric){
     const value=managementForm.querySelector('[data-cloud-management-field="'+id+'"]')?.value;
     if(value==='')continue;
     if(typeof value!=='string'||!Object.hasOwn(managementStates,value))return;
     answers[id]=value;
   }
   const current=managementContext(day);setManagementBusy(true);clearShare('评价保存后请重新读取授权状态。');managementStatus.textContent='正在保存本人云端评价…';
   try{
     const {data,error}=await sb.rpc('cf_save_management_evidence',{p_day:day,p_revision:p.revision,p_answers:answers});
     if(!current())return;
     if(error)throw error;
     if(!validManagementPreview(data,day)||data.revision<Math.max(1,p.revision)||
       Object.keys(data.answers).length!==Object.keys(answers).length||
       Object.entries(answers).some(([k,v])=>data.answers[k]!==v))throw Error('unexpected management save');
     renderManagementPreview(data);window.dispatchEvent(new Event('cf-management-updated'));managementStatus.textContent='本人云端评价已确认 · 版本 '+data.revision+'。未改变资源或比赛奖金。'+(data.report.needs_review?' 存在待复核项目。':'');
   }catch(error){
     if(current())await readCloudManagement(day,current,error?.code==='40001'?'另一设备已更新；已请求读取当前记录，请核对后自行修改。':'未能确认保存结果；已请求读取当前记录，不会自动重试。');
   }finally{if(current())setManagementBusy(false)}
 };

let allowLocalCheckin=false,dailyPhotoCache;
function publishDailyTaskBackend(value){
 if(!value){dailyPhotoCache?.clear();dailyPhotoCache=null;}
 window.cfDailyTaskBackend=value;
 window.cfSetDailyTaskBackend?.(value);
}
function connectDailyTaskBackend(owner,account){
 const active=()=>account===gameAccountVersion&&user?.id===owner&&!!member;
 dailyPhotoCache?.clear();
 const urls=createPhotoUrlCache({storage:sb.storage.from('cf-meal-photos'),active});
 const photos=createPhotoFileCache({owner,urlCache:urls,active});dailyPhotoCache=photos;
 const rpc=async(name,parameters)=>{
  if(!active())throw Error('账号已变化');
  const {data,error}=await sb.rpc(name,parameters);
  if(error||!active())throw error??Error('账号已变化');
  return data;
 };
 publishDailyTaskBackend({
  role:member.role,diaryOwner:owner,
  feedback:day=>rpc('cf_meal_feedback_read',{p_day:day}),
  async billing(){
   if(!active())throw Error('账号已变化');
   let result=await sb.functions.invoke('ai-billing',{body:{}});
   if(result.error?.context?.status===401&&active()){
    const refreshed=await sb.auth.refreshSession();if(refreshed.error||!active())throw refreshed.error||Error('账号已变化');
    result=await sb.functions.invoke('ai-billing',{body:{}});
   }
   if(result.error||!active())throw result.error||Error('账号已变化');return result.data;
  },
  energy:day=>rpc('cf_energy_read',{p_day:day}),
  async analyzeEnergy(day){if(!active())throw Error('账号已变化');const {data,error}=await sb.functions.invoke('daily-energy',{body:{day}});if(error||!active())throw error??Error('账号已变化');return data;},
  confirmMeal:(day,kind,hash)=>rpc('cf_meal_feedback_confirm',{p_day:day,p_kind:kind,p_hash:hash}),
  async analyzeMeal(day,kind){if(!active())throw Error('账号已变化');const {data,error}=await sb.functions.invoke('meal-feedback',{body:{day,kind}});if(error||!active())throw error??Error('账号已变化');return data;},
  profiles:()=>rpc('cf_pair_profiles'),
  saveProfile:(role,revision,name,avatar)=>rpc('cf_pair_profile_save',{p_role:role,p_revision:revision,p_name:name,p_avatar:avatar}),
  assessment:day=>rpc('cf_pair_management_day',{p_day:day}),
  messages:day=>rpc('cf_daily_messages_read',{p_day:day}),
  sendMessage:(day,body,nonce,replyTo)=>rpc('cf_daily_message_send',{p_day:day,p_body:body,p_nonce:nonce,p_reply_to:replyTo}),
  deleteMessage:id=>rpc('cf_daily_message_delete',{p_id:id}),
  read:month=>rpc('cf_daily_task_read',{p_month:month+'-01'}),
  records:month=>rpc('cf_daily_pair_records',{p_month:month+'-01'}),
  photo:(path,options)=>photos.get(path,options),
  async removePhoto(day,kind,path,expected){
   const result=await rpc('cf_daily_photo_remove',{p_day:day,p_kind:kind,p_path:path,p_expected:expected});
   await photos.invalidate(path);void cleanupPhotos();return result;
  },
  reports:month=>rpc('cf_daily_report_history',{p_month:month+'-01'}),
  async save(day,values,files){
   const meals=structuredClone(values.meals),weight=[...values.weightPhotos],uploaded=[],savedFiles=[];
   try{
   for(const [kind,group] of Object.entries(files)){
    const photos=kind==='weight'?weight:meals[kind].photos;
    for(const file of group){
     if(!active())throw Error('账号已变化');
     const path=owner+'/'+day+'/'+kind+'/'+crypto.randomUUID();
     const {error}=await sb.storage.from('cf-meal-photos').upload(path,file,{contentType:file.type});
     if(error)throw error;
     uploaded.push(path);photos.push(path);savedFiles.push({path,file});
    }
   }
   const result=await rpc('cf_daily_task_save_v3',{p_day:day,p_sessions:values.sleepSessions,p_sleep:values.sleep===''?null:Number(values.sleep),
    p_entries:meals,p_weight:weight,p_activity:values.activity,p_period:values.period||null});
   if(active())for(const item of savedFiles)try{await photos.seed(item.path,item.file);}catch{/* Upload already committed. */}
   return result;
   }catch(error){if(active()&&uploaded.length)await sb.storage.from('cf-meal-photos').remove(uploaded);throw error;}
  },
 });
}
const access=$('health-content');
const account=$('account');
let signupMode=false,pendingEmail='';
const confirmationRedirect=()=>location.origin+location.pathname;
// Cloud body measurements are display evidence only, never local pet credits.
function clearCloudMeasurements(source='pending'){
 cloudRows=[];
 $('history').replaceChildren();
 $('latest').textContent='云端体测暂未读取';
 window.cfSetCheckinProgress(source);
 window.cfRenderCloudTrend([]);
}
function showApp(unlocked){
 access.dataset.access=unlocked?'granted':'locked';
 account.classList.toggle('open',!unlocked);
 $('accountToggle').setAttribute('aria-expanded',String(!unlocked));
 $('authForm').hidden=Boolean(user)||Boolean(pendingEmail);
 $('verifyForm').hidden=Boolean(user)||!pendingEmail;
 $('bindForm').hidden=!user||unlocked;
 $('logout').hidden=!user;
}
function showEmailVerification(email,{sent=false}={}){
 pendingEmail=email;
 $('emailCode').value='';
 $('verifyEmail').textContent=email;
 $('authForm').hidden=true;
 $('verifyForm').hidden=false;
 msg(sent?'请查收验证邮件，填入验证码，或点邮件中的确认链接。':'这个邮箱还未验证。可用之前的邮件完成验证，也可以重发。');
 $('emailCode').focus();
}
let loginPending=null,loginCheckedAt=0;
function loginState(){
 if(loginPending)return loginPending;
 loginPending=readLoginState().finally(()=>{loginPending=null;loginCheckedAt=Date.now()});
 return loginPending;
}
async function readLoginState(){
 publishDailyTaskBackend(null);
 allowLocalCheckin=false;recoveryOptIn=false;
 const session=++gameAccountVersion;++gameReadVersion;setGameBusy(false);
 member=null;user=null;cloudRows=[];showApp(false);
 $('authForm').hidden=true;
 clearCloudMeasurements();resetManagementAccount('正在检查云端账号…');
 $('cloudPetActionStatus').textContent='';clearGamePreview('正在检查云端账号…');
 const saved=await connectionDeadline(Promise.resolve(sb.auth.getSession?.()));
 // A null persisted session is already the signed-out answer; do not add a network round trip.
 const {data,error}=typeof sb.auth.getSession==='function'
  ?{data:{user:saved?.data?.session?.user},error:saved?.error}
  :await sb.auth.getUser();
 if(session!==gameAccountVersion)return;
 user=data?.user;
 if(!user){
  showApp(false);
  msg(error&&error.name!=='AuthSessionMissingError'?'暂时无法登录，请检查网络后重试。':'登录后查看双方打卡。');
  return;
 }
 const linked=await sb.from('cf_members').select('role').eq('user_id',user.id).maybeSingle();
 if(session!==gameAccountVersion)return;
 member=linked.data;
 if(linked.error){showApp(false);$('bindForm').hidden=true;msg('暂时无法读取成员身份，请重新登录。');return;}
 if(!['男方','女方'].includes(member?.role)){
  showApp(false);
  const requested=user.user_metadata?.requested_role;
  const selected=['男方','女方'].includes(requested);
  $('bindRole').value=selected?requested:'';
  $('bindRoleField').hidden=selected;
  $('bindIdentity').hidden=!selected;
  $('bindIdentity').textContent=selected?'注册身份 · '+requested:'';
  msg('和另一位成员输入同一个六位数字。');return;
 }
 $('who').value=member.role;$('who').disabled=true;
 $('mode').textContent='云端同步 · '+member.role;
 showApp(true);msg('已登录 · '+member.role);resetManagementAccount('请选择日期并读取本人评价。',true);
 connectDailyTaskBackend(user.id,session);
 // Account controls are ready after the RLS member lookup, independently of optional legacy reads.
 void Promise.allSettled([refresh(),refreshGamePreview()]);
}
$('authForm').onsubmit=async event=>{
 event.preventDefault();
 const button=$('authSubmit'),email=$('email').value,password=$('password').value;
 button.disabled=true;msg(signupMode?'正在注册…':'正在登录…');
 try{
  if(signupMode){
   const {data,error}=await sb.auth.signUp({email,password,options:{
    emailRedirectTo:confirmationRedirect(),data:{requested_role:$('signupRole').value},
   }});
   if(error)throw error;
   $('password').value='';
   if(data.session)await loginState();
   else showEmailVerification(email,{sent:true});
  }else{
   const {error}=await sb.auth.signInWithPassword({email,password});
   if(error?.code==='email_not_confirmed'){showEmailVerification(email);return;}
   if(error)throw error;
   $('password').value='';await loginState();
  }
 }catch(error){msg(error.message||'暂时无法完成，请稍后重试。');}
 finally{button.disabled=false;}
};
function setSignupMode(register){
 signupMode=register;
 $('signupRoleField').hidden=!register;
 $('signupRole').required=register;
 $('password').autocomplete=register?'new-password':'current-password';
 $('signup').textContent=register?'返回登录':'注册账号';
 $('authSubmit').textContent=register?'注册':'登录';
}
$('signup').onclick=()=>{setSignupMode(!signupMode);msg(signupMode?'选择成员身份并验证邮箱。':'登录后查看双方打卡。');};
$('verifyForm').onsubmit=async event=>{
 event.preventDefault();
 const email=pendingEmail,button=$('verifySubmit');
 if(!email)return;
 button.disabled=true;msg('正在验证…');
 try{
  const {error}=await sb.auth.verifyOtp({email,token:$('emailCode').value.trim(),type:'email'});
  if(error)throw error;
  pendingEmail='';$('emailCode').value='';setSignupMode(false);await loginState();
 }catch(error){msg(error.code==='otp_expired'?'验证码已失效，请重发验证邮件。':'验证失败，请核对验证码后重试。');}
 finally{button.disabled=false;}
};
$('resendCode').onclick=async()=>{
 const email=pendingEmail,button=$('resendCode');
 if(!email)return;
 button.disabled=true;msg('正在请求验证邮件…');
 try{
  const {error}=await sb.auth.resend({type:'signup',email,options:{emailRedirectTo:confirmationRedirect()}});
  if(error)throw error;
  if(email===pendingEmail)msg('已请求发送验证邮件，请查看收件箱和垃圾邮件。');
 }catch(error){
  if(email===pendingEmail)msg(error.status===429?'发送过于频繁，请稍后再试。':'邮件发送失败，请检查邮箱后稍后重试。');
 }finally{button.disabled=false;}
};
$('backToLogin').onclick=()=>{
 pendingEmail='';$('emailCode').value='';$('password').value='';
 setSignupMode(false);showApp(false);msg('邮箱验证后可直接登录。');$('password').focus();
};
$('bindForm').onsubmit=async event=>{
 event.preventDefault();
 const button=event.currentTarget.querySelector('button');
 button.disabled=true;
 try{
  const {data,error}=await sb.rpc('cf_pair_member',{p_code:$('bindCode').value.trim()});
  if(error)throw error;
  if(data==='waiting'){msg('已提交，等对方输入同一数字后，再点检查配对。');return;}
  if(data==='email'){msg('请核对对方的注册邮箱。');return;}
  $('bindCode').value='';await loginState();
 }catch{msg('无法配对。请核对登录邮箱，或让对方先提交配对。');}
 finally{button.disabled=false;}
};
function clearAppSession(){
 publishDailyTaskBackend(null);allowLocalCheckin=false;recoveryOptIn=false;
 ++gameAccountVersion;++gameReadVersion;member=null;user=null;cloudRows=[];showApp(false);
 clearCloudMeasurements();resetManagementAccount('已退出云端评价。');
 setGameBusy(false);clearGamePreview('已退出云端档案预览。');
 msg('登录后查看双方打卡。');
}
sb.auth.onAuthStateChange?.(event=>{
 if(event==='SIGNED_OUT')clearAppSession();
});
$('logout').onclick=async()=>{
 clearAppSession();
 await sb.auth.signOut();location.reload();
};
let checkinReadVersion=0;
async function refresh(){
 const owner=user?.id,role=member?.role,account=gameAccountVersion;
 if(!owner||!role)return;
 const version=++checkinReadVersion;
 let data,error;
 try{({data,error}=await sb.from('cf_records').select('*').order('day',{ascending:false}));}
 catch(err){error=err;}
 if(account!==gameAccountVersion||version!==checkinReadVersion)return;
 if(error||!Array.isArray(data)){clearCloudMeasurements('cloud-error');msg(error?.message||'云端记录暂不可读取');return}
 cloudRows=data;
 const roleOf=r=>r.user_id===owner?role:role==='男方'?'女方':'男方';
 const el=$('history');
 el.replaceChildren();
 for(const r of data){
  const p=document.createElement('p');
  p.textContent=r.day+' · '+roleOf(r)+' · '+r.weight+'斤 · 体脂 '+(r.fat??'未填');
  el.append(p);
  for(const path of r.photos){
   const b=document.createElement('button');
   b.textContent='查看截图';
   b.onclick=async()=>{
    const {data,error}=await sb.storage.from('cf-images').download(path);
    if(account!==gameAccountVersion||!b.isConnected)return;
    if(error){alert(error.message);return}
    const img=document.createElement('img'),url=URL.createObjectURL(data);
    img.src=url;img.onload=img.onerror=()=>URL.revokeObjectURL(url);b.replaceWith(img);
   };
   el.append(b);
  }
 }
 const rows=data.map(r=>({who:roleOf(r),date:r.day,weight:r.weight,fat:r.fat,muscle:r.muscle,water:r.water,sleep:r.sleep,period:r.period,unwell:r.unwell}));
 window.cfSetCheckinProgress('cloud',rows);
 $('latest').textContent='云端打卡 '+data.length+' 条';
 window.cfRenderCloudTrend(rows);
}
window.cfRefreshCheckin=refresh;

$('form').addEventListener('submit',async e=>{
 if(!user&&allowLocalCheckin)return;e.preventDefault();e.stopImmediatePropagation();
 if(!user){$('status').textContent='账号状态尚未确认，请重试登录或刷新页面。';return}
 if(!member){$('status').textContent='请等待账号绑定';return}
 const button=$('form').querySelector('button');if(button.disabled)return;
 const owner=user.id,account=gameAccountVersion,day=$('date').value;
 const entry={who:member.role,date:day,notes:$('notes').value,period:$('period').checked,unwell:$('unwell').checked};
 for(const k of ['weight','fat','muscle','water','sleep'])entry[k]=$(k).value;
 // Fail closed before any upload or write, even if native form validation was bypassed.
 const invalid=typeof window.cfValidateMeasurement==='function'?window.cfValidateMeasurement(entry):'请更新页面后再保存体测。';
 if(invalid){$('status').textContent=invalid;return}
 const old=cloudRows.find(r=>r.user_id===owner&&r.day===day);
 if(old&&!confirm('更新当天记录并保留原截图？'))return;
 const files=Array.from($('photos').files),photos=[...(old?.photos||[])],uploaded=[];
 const current=()=>account===gameAccountVersion&&user?.id===owner&&!!member;
 const row={user_id:owner,day,photos,notes:entry.notes,period:entry.period,unwell:entry.unwell};
 for(const k of ['weight','fat','muscle','water','sleep'])row[k]=entry[k]===''?null:Number(entry[k]);
 button.disabled=true;$('photos').disabled=true;
 try{
  for(const f of files){
   if(!current())throw Error('账号已变化');
   const path=owner+'/'+day+'/'+crypto.randomUUID();
   const {error}=await sb.storage.from('cf-images').upload(path,f,{contentType:f.type});
   if(error)throw error;uploaded.push(path);photos.push(path);
  }
  if(!current())throw Error('账号已变化');
  const {error}=await sb.from('cf_records').upsert(row);if(error)throw error;
  uploaded.length=0;
  if(!current())return;
  $('photos').value='';$('preview').replaceChildren();if($('photoCount'))$('photoCount').textContent='尚未选择截图';$('status').textContent='云端保存成功';await refresh();
 }catch(err){
  if(uploaded.length&&current())await sb.storage.from('cf-images').remove(uploaded);
  if(current())$('status').textContent='保存失败：'+err.message;
 }finally{button.disabled=false;$('photos').disabled=false}
},true);
$('export').addEventListener('click',e=>{if(!user)return;e.stopImmediatePropagation();const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(cloudRows)],{type:'application/json'}));a.download='couplefit-cloud-records.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)},true);
async function cleanupPhotos(){
 const owner=user?.id,version=gameAccountVersion;if(!owner)return;
 const {data,error}=await sb.rpc('cf_daily_photo_cleanup_list');if(error||!Array.isArray(data))return;
 for(const path of data){
  if(version!==gameAccountVersion||user?.id!==owner)return;
  const {error:removeError}=await sb.storage.from('cf-meal-photos').remove([path]);
  if(!removeError&&version===gameAccountVersion)await sb.rpc('cf_daily_photo_cleanup_done',{p_path:path});
 }
}
function connectionDeadline(promise){return new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(new DOMException('连接恢复超时','TimeoutError')),15000);promise.then(value=>{clearTimeout(timer);resolve(value)},error=>{clearTimeout(timer);reject(error)});});}
installForegroundRecovery({recover:async()=>{
 boundedFetch.abortOverdue();sb.auth.startAutoRefresh?.();
 if(loginPending){await loginPending;return;}
 // Initial pageshow follows module startup; do not immediately re-verify the same account.
 if(Date.now()-loginCheckedAt<1000)return;
 if(typeof sb.auth.getSession!=='function'){window.dispatchEvent(new Event('cf-cloud-resumed'));return;}
 const {data,error}=await connectionDeadline(sb.auth.getSession());if(error)throw error;
 let session=data?.session;
 if(!session){if(user)clearAppSession();return;}
 if(session&&session.expires_at*1000<Date.now()+90000){const refreshed=await connectionDeadline(sb.auth.refreshSession());if(refreshed.error)throw refreshed.error;session=refreshed.data?.session;}
 const {data:verified,error:verifyError}=await connectionDeadline(sb.auth.getUser());
 if(verifyError&&verifyError.name!=='AuthSessionMissingError')throw verifyError;
 if(verified?.user?.id!==user?.id||(!member&&verified?.user)){await loginState();return;}
 if(!verified?.user){if(user)clearAppSession();return;}
 msg('已连接 · '+member.role);window.dispatchEvent(new Event('cf-cloud-resumed'));void cleanupPhotos();
 },onError:()=>{msg('暂时连接失败，记录与草稿已保留；网络恢复或回到前台后将重连。');}});
try{await loginState()}catch{msg('暂时连接失败，请重新连接。')}
