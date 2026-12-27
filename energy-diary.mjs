
function el(tag,cls,text){
 const n=document.createElement(tag);n.className=cls;
 if(text!=null)n.textContent=text;
 return n;
}
const mid=r=>r?Math.round((r[0]+r[1])/2):null;
export function balanceDisplay(e){
 const total=mid(e.total),intake=mid(e.intake);
 if(!e.complete||!e.balance||!total)return {title:!e.complete?'餐次未齐':'等待消耗',value:'—',ratio:0,tone:'idle'};
 const surplus=e.balance[1]<0,deficit=e.balance[0]>0;
 return {title:surplus?'估算盈余':deficit?'估算缺口':'区间重叠',value:surplus||deficit?Math.abs(mid(e.balance)):'—',
 ratio:Math.min(1,intake/total),tone:surplus?'over':deficit?'under':'uncertain'};
}
export function paintDiary(host,e,meals,goals={}){
 const key=JSON.stringify([e.intake,e.total,e.complete,e.balance,e.exercise,meals.map(m=>[m.skipped,m.range,m.result?.macros]),goals]);
 if(host.diaryKey===key&&host.childElementCount)return;
 host.diaryKey=key;
 const d=balanceDisplay(e),main=el('div','diary-dial');
 const target=goals.kcal;
 if(target&&e.intake){
  const delta=target-mid(e.intake);
  d.title=delta<0?'已超出 (千卡)':e.complete?'还可以吃 (千卡)':'剩余 (已记录)';
  d.value=Math.abs(delta);d.ratio=Math.min(1,mid(e.intake)/target);d.tone=delta<0?'over':'under';
 }
 function stat(title,value){
  const s=el('div','diary-stat');s.append(el('span','',title),el('b','',value??'—'));return s;
 }
 const ring=stat(d.title,d.value);
 ring.classList.add('diary-ring');ring.dataset.tone=d.tone;
 ring.style.setProperty('--fill',d.ratio*360+'deg');
 ring.append(el('small','',target?'目标 '+target:e.total?'全天 '+mid(e.total)+' 千卡':'千卡'));
 main.append(stat(e.complete?'饮食摄入':'已记摄入',mid(e.intake)),ring,stat('运动消耗',mid(e.exercise)));
 const bars=el('div','diary-bars');
 const active=meals.filter(m=>!m.skipped&&m.range);
 for(const [key,label] of Object.entries({carbs:'碳水化合物',protein:'蛋白质',fat:'脂肪'})){
  const item=el('div','diary-bar');
  const grams=active.map(m=>m.result?.macros?.[key]);
  const known=grams.length&&grams.every(Number.isFinite);
  const value=known?Math.round(grams.reduce((a,b)=>a+b,0)):null;
  const line=el('i','');
  const percent=goals[key]&&known?value/goals[key]:known&&mid(e.intake)?value*(key==='fat'?9:4)/mid(e.intake):0;
  line.style.setProperty('--portion',Math.min(100,percent*100)+'%');
  item.append(el('span','',label),line,el('b','',(value??'—')+(goals[key]?' / '+goals[key]:'')+' 克'));bars.append(item);
 }
 host.replaceChildren(main,bars);
}
function foodIcon(name){
 const icon=el('span','food-icon',[[/饭|米|粥/,'🍚'],[/鱼|虾/,'🐟'],[/茶|咖啡|拿铁/,'☕'],[/牛奶|酸奶/,'🥛'],[/鸡蛋|煎蛋/,'🍳'],[/面包|吐司/,'🍞'],[/面|粉/,'🍜'],[/牛肉|猪|排/,'🥩'],[/鸡|鸭/,'🍗'],[/汉堡/,'🍔'],[/苹果/,'🍎'],[/香蕉/,'🍌'],[/蔬|菜|瓜/,'🥗']].find(([re])=>re.test(name))?.[1]||'🍲');
 icon.setAttribute('aria-hidden','true');return icon;
}
export function foodLines(result){
 const wrap=el('span','diary-foods');
 for(const item of result?.items||[]){
  const row=el('span','diary-food'),amount=Number.isFinite(item.minKcal)&&Number.isFinite(item.maxKcal)?mid([item.minKcal,item.maxKcal]):null;
  row.append(foodIcon(item.name),el('span','',item.name),el('small','',item.portion),el('b','',amount===null?'—':amount+' 千卡'));
  wrap.append(row);
 }
 if(!wrap.childElementCount&&result?.foods?.length)wrap.append(el('small','',result.foods.join('、')));
 return wrap;
}
export function weekDays(day){
 const date=new Date(day+'T00:00:00Z');
 const start=+date-(date.getUTCDay()+6)%7*86400000;
 return Array.from({length:7},(_,i)=>new Date(start+i*86400000).toISOString().slice(0,10));
}
export function activitySummary(rows,member,day){
 const week=weekDays(day),strength=new Set(),seen=new Set();
 let minutes=0,today=0;
 for(const row of rows){
  if(row.member!==member||!week.includes(row.day)||row.day>day||seen.has(row.day))continue;
  seen.add(row.day);
  for(const line of (row.activity||'').split('\n')){
   const match=/^(中等强度快走|中等强度骑行|高强度跑步|力量训练) (\d{1,3}) 分钟$/.exec(line.trim());
   if(!match||!Number(match[2]))continue;
   if(match[1]==='力量训练'){strength.add(row.day);continue;}
   const value=Number(match[2])*(match[1]==='高强度跑步'?2:1);
   minutes+=value;if(row.day===day)today+=value;
  }
 }
 return {minutes,strength:strength.size,suggested:Math.max(0,Math.min(30-today,150-minutes))};
}
