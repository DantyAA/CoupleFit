import {Calendar,dayGridPlugin,interactionPlugin} from './assets/third-party/fullcalendar/calendar.mjs';
import {displayName,displayAvatar,MEMBER_DISPLAY_ORDER} from './pair-profiles.mjs';
import {shanghaiClock} from './health-daily-tasks.mjs';
const roles=MEMBER_DISPLAY_ORDER,localDay=date=>[date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-');
const el=(tag,text,className)=>{const n=document.createElement(tag);if(text)n.textContent=text;if(className)n.className=className;return n;};
export function createJournalCalendar({mount,monthInput,onMonth,onPick}){
 let records=[],reports=[],own='男方',selected=shanghaiClock().day,member=own,available=false;
 const card=el('section',null,'journal-calendar-card'),caption=el('div',null,'journal-calendar-caption');
 caption.append(el('p','点一天，看记录；点头像，看看 TA。')); 
 const calendarEl=el('div',null,'journal-calendar-grid'),legend=el('p',null,'journal-calendar-legend');
 const selection=el('div',null,'journal-selection'),heading=el('h2'),time=el('time');heading.append(time);
 const tabs=el('div',null,'journal-member-tabs');tabs.setAttribute('role','group');tabs.setAttribute('aria-label','切换查看成员');
 for(const role of roles){const button=el('button');button.type='button';button.dataset.journalMember=role;const image=new Image(44,44);image.alt='';const name=el('span',null,'journal-member-name');const frame=el('span',null,'pair-avatar');frame.style.setProperty('--avatar-size','42px');frame.append(image);button.append(frame,name);button.onclick=()=>{member=role;paintSelection();onPick(selected,member);};tabs.append(button);}
 const selectionHeader=el('div',null,'journal-selection-heading'),pickAgain=el('button','换一天','journal-pick-date');pickAgain.type='button';pickAgain.setAttribute('aria-label','返回日历选择日期');pickAgain.onclick=()=>{card.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});calendarEl.querySelector('[data-journal-date=\"'+selected+'\"]')?.focus({preventScroll:true});};selectionHeader.append(heading,pickAgain);selection.append(selectionHeader,tabs);card.append(caption,calendarEl,legend,selection);mount.before(card);
 const rowsOn=day=>[...records,...reports].filter(row=>row.day===day);
 const mark=button=>{
  const day=button.dataset.journalDate,present=roles.filter(role=>rowsOn(day).some(row=>row.member===role));
  button.classList.toggle('is-selected',day===selected);button.setAttribute('aria-pressed',String(day===selected));
  button.disabled=day>shanghaiClock().day||day<'2026-12-07';
  button.setAttribute('aria-label',day+(present.length?'，'+present.map(displayName).join('、')+'有记录':'，暂无记录'));
  const dots=button.querySelector('.journal-date-marks');dots.replaceChildren();
  for(const role of present){const dot=el('i');dot.dataset.member=role;dot.setAttribute('aria-hidden','true');dots.append(dot);}
 };
 function paintSelection(){
  time.dateTime=selected;const date=new Date(selected+'T12:00:00');time.textContent=date.toLocaleDateString('zh-CN',{month:'long',day:'numeric',weekday:'long'});
  for(const button of tabs.children){const role=button.dataset.journalMember;button.querySelector('img').src=displayAvatar(role);button.querySelector('.pair-avatar').dataset.avatarType=displayAvatar(role).startsWith('data:')?'custom':'default';button.querySelector('.journal-member-name').textContent=displayName(role)+(role===own?' · 我':'');button.setAttribute('aria-pressed',String(role===member));button.setAttribute('aria-label','查看'+displayName(role)+'的记录');button.disabled=!available;}
  for(const [selector,label]of [['.fc-prev-button','上一月'],['.fc-next-button','下一月']]){const button=calendarEl.querySelector(selector);if(button){button.setAttribute('aria-label',label);button.title=label;}}
  legend.replaceChildren(...roles.map(role=>{const label=el('span',displayName(role)),dot=el('i');dot.dataset.member=role;label.prepend(dot);return label;}));
  for(const button of calendarEl.querySelectorAll('[data-journal-date]'))mark(button);
 }
 const calendar=new Calendar(calendarEl,{
  plugins:[dayGridPlugin,interactionPlugin],initialView:'dayGridMonth',initialDate:selected,locale:'zh-cn',firstDay:1,
  headerToolbar:{left:'prev',center:'title',right:'next'},titleFormat:{year:'numeric',month:'long'},buttonText:{prev:'‹',next:'›'},
  height:'auto',fixedWeekCount:false,showNonCurrentDates:false,dayHeaderContent:arg=>'日一二三四五六'[arg.date.getDay()],
  validRange:()=>({start:'2026-12-01',end:localDay(new Date(new Date(shanghaiClock().day+'T12:00:00').getFullYear(),new Date(shanghaiClock().day+'T12:00:00').getMonth()+1,1))}),
  dayCellContent:arg=>{
   const day=localDay(arg.date),button=el('button',null,'journal-date');button.type='button';button.dataset.journalDate=day;
   button.append(el('span',String(arg.date.getDate())),el('span',null,'journal-date-marks'));mark(button);
   button.onclick=()=>{selected=day;member=own;paintSelection();onPick(selected,member);selection.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});};
   return {domNodes:[button]};
  },
  datesSet:arg=>{const requested=localDay(arg.view.currentStart).slice(0,7);if(monthInput.value!==requested){monthInput.value=requested;onMonth();}},
 });
 calendar.render();
 function update({newRecords=[],newReports=[],role=own,month=monthInput.value}){
  records=newRecords;reports=newReports;own=roles.includes(role)?role:'男方';available=true;
  if(!selected.startsWith(month)){const days=[...new Set([...records,...reports].map(r=>r.day))].filter(day=>day.startsWith(month)).sort();selected=month===shanghaiClock().day.slice(0,7)?shanghaiClock().day:days.at(-1)||month+'-01';member=own;}
  calendar.gotoDate(month+'-01');paintSelection();onPick(selected,member);
 }
 return {
  update,
  reset(role){own=roles.includes(role)?role:'男方';member=own;selected=shanghaiClock().day;records=[];reports=[];available=false;paintSelection();},
  show(){calendar.updateSize();},
  profiles(){paintSelection();},
 };
}
