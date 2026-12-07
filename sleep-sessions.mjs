const minute=s=>/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(s||'')?Date.parse(s+':00+08:00')/60000:NaN;
export function summarizeSleep(sessions,day){
 if(!Array.isArray(sessions)||sessions.length>13)throw Error('最多记录一段主要睡眠和12段小睡。');
 const lo=Date.parse(day+'T00:00:00+08:00')/60000-1440,hi=lo+2880;
 const sorted=sessions.map(s=>({...s,a:minute(s.start),b:minute(s.end)})).sort((a,b)=>a.a-b.a);
 if(sorted.filter(s=>s.kind==='night').length>1)throw Error('只保留一段主要睡眠。');
 let minutes=0,napMinutes=0;
 for(let i=0;i<sorted.length;i++){const s=sorted[i];if(!['night','nap'].includes(s.kind)||!Number.isFinite(s.a)||!Number.isFinite(s.b)||s.a>=s.b||s.a<lo||s.b>hi)throw Error('请填写完整的入睡、起床时间，结束需晚于开始；只记录昨日至今日的睡眠。');if(i&&s.a<sorted[i-1].b)throw Error('睡眠时间有重叠，请调整后再保存。');minutes+=s.b-s.a;if(s.kind==='nap')napMinutes+=s.b-s.a;}
 if(minutes>1440)throw Error('合计睡眠不能超过24小时。');
 return {hours:sorted.some(s=>s.kind==='night')?Math.round(minutes/60*100)/100:null,minutes,napMinutes};
}
export function createSleepEditor({day,changed}){
 const $=id=>document.getElementById(id),start=$('sleepStart'),end=$('sleepEnd'),naps=$('sleepNaps'),status=$('sleepSummary');let legacy=null,edited=false;
 const read=()=>{const entries=[];if(start.value||end.value)entries.push({kind:'night',start:start.value,end:end.value});for(const row of naps.children)entries.push({kind:'nap',start:row.querySelector('[data-start]').value,end:row.querySelector('[data-end]').value});return entries;};
 const paint=()=>{try{const entries=read(),r=summarizeSleep(entries,day());$('taskSleep').value=entries.length?(r.hours??''):!edited&&legacy!=null?legacy:'';status.textContent=entries.length?`已记录 ${Math.floor(r.minutes/60)} 小时 ${r.minutes%60} 分钟（小睡 ${r.napMinutes} 分钟）`+(r.hours===null?' · 主要睡眠待补充':''):legacy!=null&&!edited?`原有记录 ${legacy} 小时，补充时间后可分析作息。`:'填写时间后自动合计，跨午夜请核对日期。';status.dataset.error='false';}catch(e){$('taskSleep').value='';status.textContent=e.message;status.dataset.error='true';}};
 const edit=()=>{edited=true;paint();changed();};
 function addNap(value={}){const row=document.createElement('div');row.className='sleep-nap';const name=document.createElement('strong');name.textContent='小睡';row.append(name);for(const [key,label]of [['start','开始'],['end','结束']]){const l=document.createElement('label');l.textContent=label;const input=document.createElement('input');input.type='datetime-local';input.setAttribute('data-'+key,'');input.setAttribute('aria-label','小睡'+label+'时间');input.value=value[key]||'';input.addEventListener('input',edit);l.append(input);row.append(l);}const remove=document.createElement('button');remove.type='button';remove.textContent='移除小睡';remove.onclick=()=>{row.remove();edit();};row.append(remove);naps.append(row);}
 start.addEventListener('input',edit);end.addEventListener('input',edit);$('addSleepNap').onclick=()=>{if(naps.children.length>=12)return;addNap();edit();};
 return {set(tasks={}){edited=false;legacy=tasks.sleep??null;start.value='';end.value='';naps.replaceChildren();for(const s of tasks.sleepSessions||[]){if(s.kind==='night'){start.value=s.start;end.value=s.end;}else if(s.kind==='nap')addNap(s);}paint();},value(){const s=read();summarizeSleep(s,day());return edited||s.length?s:null;}};
}
