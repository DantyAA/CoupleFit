export const REQUIRED_TASKS = Object.freeze({
  sleep: '睡眠',
  meals: '饮食照片',
  condition: '身体感受',
});
export const MEMBERS = ['男方', '女方'];
const PENALTY_YUAN = 10;
const datePattern = /^\d{4}-\d{2}-\d{2}$/;
const formatter = new Intl.DateTimeFormat('en-CA', {
  timeZone:'Asia/Shanghai', year:'numeric', month:'2-digit', day:'2-digit',
  hour:'2-digit', minute:'2-digit', hourCycle:'h23',
});

export function shanghaiClock(now = new Date()) {
  const {year,month,day,hour,minute} = Object.fromEntries(formatter.formatToParts(now).map(p=>[p.type,p.value]));
  return {day: `${year}-${month}-${day}`, afterCutoff:Number(hour)>=23, time:`${hour}:${minute}`};
}

export function normalizeDailyTasks(values) {
  const sleep = values.sleep === '' || values.sleep == null ? null : Number(values.sleep);
  const photos = Array.isArray(values.photos) ? values.photos.filter(photo=>typeof photo==='string'&&photo).slice(0,9) : [];
  const mealNotes = typeof values.mealNotes==='string' ? values.mealNotes.trim().slice(0,1000) : '';
  const condition = ['normal','tired','unwell'].includes(values.condition) ? values.condition : null;
  const activity = typeof values.activity==='string' ? values.activity.trim().slice(0,500) : '';
  return {sleep:Number.isFinite(sleep)&&sleep>=0&&sleep<=24?sleep:null, photos, mealNotes, condition, activity};
}

export function evaluateDailyTasks(values = {}) {
  const tasks = normalizeDailyTasks(values);
  const missing = Object.keys(REQUIRED_TASKS).filter(field=>field==='meals'?!tasks.photos.length:tasks[field]===null);
  return {tasks, missing, amount:missing.length*PENALTY_YUAN};
}

export function summarizeDailyMonth({month,startDay,clock,entries}) {
  const summaries = MEMBERS.map(member=>({member,amount:0,missingCount:0,days:[]}));
  if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)||!datePattern.test(startDay??''))return summaries;
  const first=new Date(month+'-01T00:00:00Z');
  for(let day=first;day.toISOString().slice(0,7)===month;day.setUTCDate(day.getUTCDate()+1)){
    const id=day.toISOString().slice(0,10);
    if(id<startDay||id>clock.day||(id===clock.day&&!clock.afterCutoff))continue;
    for(const summary of summaries){
      const result=evaluateDailyTasks(entries(summary.member,id)??{});
      if(!result.missing.length)continue;
      summary.days.push({day:id,...result});
      summary.missingCount+=result.missing.length;
      summary.amount+=result.amount;
    }
  }
  return summaries;
}
