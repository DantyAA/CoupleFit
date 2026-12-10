export const REQUIRED_TASKS = Object.freeze({
  sleep: '睡眠',
  meals: '三餐记录',
  weight: '体重与体脂截图',
});
export const MEMBERS = ['男方', '女方'];
export const MEALS = Object.freeze({breakfast:'早餐',lunch:'午餐',dinner:'晚餐'});
export const FOOD_ENTRIES=Object.freeze({...MEALS,snack:'加餐与饮品'});
const PENALTY_YUAN = 10;
const datePattern = /^\d{4}-\d{2}-\d{2}$/;
const formatter = new Intl.DateTimeFormat('en-CA', {
  timeZone:'Asia/Shanghai', year:'numeric', month:'2-digit', day:'2-digit',
  hour:'2-digit', minute:'2-digit', hourCycle:'h23',
});

export function shanghaiClock(now = new Date()) {
  const {year,month,day,hour,minute} = Object.fromEntries(formatter.formatToParts(now).map(p=>[p.type,p.value]));
  const localDay = [year,month,day].join('-');
  const early = Number(hour)<5;
  const checkinDay = early ? new Date(Date.parse(localDay+'T00:00:00Z')-86400000).toISOString().slice(0,10) : localDay;
  return {day:checkinDay,afterCutoff:early||Number(hour)>=23,time:hour+':'+minute};
}

export function normalizeDailyTasks(values) {
  const sleep = values.sleep === '' || values.sleep == null ? null : Number(values.sleep);
  const meals = Object.fromEntries(Object.keys(FOOD_ENTRIES).map(key=>{
    const meal=values.meals?.[key];
    return [key,{
      photos:Array.isArray(meal?.photos)?meal.photos.filter(photo=>typeof photo==='string'&&photo).slice(0,3):[],
      notes:typeof meal?.notes==='string'?meal.notes.trim().slice(0,400):'',
      skipped:meal?.skipped===true,
      ...(meal?.caloriesReady===true?{caloriesReady:true}:{})
    }];
  }));
  const condition = ['normal','tired','unwell'].includes(values.condition) ? values.condition : null;
  const activity = typeof values.activity==='string' ? values.activity.trim().slice(0,500) : '';
  const period=['on','off'].includes(values.period)?values.period:null;
  const weightPhotos=Array.isArray(values.weightPhotos)?values.weightPhotos.filter(photo=>typeof photo==='string'&&photo).slice(0,3):[];
  return {sleep:Number.isFinite(sleep)&&sleep>=0&&sleep<=24?sleep:null, meals, weightPhotos, condition, activity, period};
}

export function evaluateDailyTasks(values = {}) {
  const tasks = normalizeDailyTasks(values);
  const missingMeals=Object.keys(MEALS).filter(key=>!tasks.meals[key].skipped&&!tasks.meals[key].photos.length&&!tasks.meals[key].caloriesReady);
  const missing = Object.keys(REQUIRED_TASKS).filter(field=>field==='meals'?missingMeals.length>0:
    field==='weight'?!tasks.weightPhotos.length:tasks[field]===null);
  return {tasks, missing, missingMeals, amount:missing.length*PENALTY_YUAN};
}

export function summarizeDailyMonth({month,startDay,splitDay,clock,entries}) {
  const summaries = MEMBERS.map(member=>({member,amount:0,missingCount:0,days:[]}));
  if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)||!datePattern.test(startDay??''))return summaries;
  const first=new Date(month+'-01T00:00:00Z');
  for(let day=first;day.toISOString().slice(0,7)===month;day.setUTCDate(day.getUTCDate()+1)){
    const id=day.toISOString().slice(0,10);
    if(id<startDay||id>clock.day||(id===clock.day&&!clock.afterCutoff))continue;
    for(const summary of summaries){
      const saved=entries(summary.member,id);
      let result=evaluateDailyTasks(saved??{});
      if(splitDay&&id<splitDay){
        const missing=['sleep','meals','condition'].filter(field=>field==='meals'?!saved?.photos?.length:result.tasks[field]===null);
        result={missing,amount:missing.length*PENALTY_YUAN};
      }
      if(!result.missing.length)continue;
      summary.days.push({day:id,...result});
      summary.missingCount+=result.missing.length;
      summary.amount+=result.amount;
    }
  }
  return summaries;
}
