/** Explicit local identity mapping. Never reads cloud records or writes health data. */
export const WEIGHT_LINKS_KEY='couplefit-weight-links-v1';
const choices=['manual','male','female'];
const exact=(v,k)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).sort().join(',')===[...k].sort().join(',');
export function createWeightLinks({storage=globalThis.localStorage}={}){
 if(!storage||typeof storage.getItem!=='function'||typeof storage.setItem!=='function')throw Error('体重来源设置不可用。');
 function load(){
  const raw=storage.getItem(WEIGHT_LINKS_KEY);if(raw===null)return {schemaVersion:1,self:'manual',partner:'manual'};
  let value;try{value=JSON.parse(raw)}catch{throw Error('体重来源设置损坏，原数据已保留。')}
  if(!exact(value,['schemaVersion','self','partner'])||value.schemaVersion!==1||!choices.includes(value.self)||!choices.includes(value.partner)||(value.self!=='manual'&&value.self===value.partner))throw Error('体重来源设置不支持或已损坏，原数据已保留。');
  return {...value};
 }
 return Object.freeze({load,set(role,source){
  if(!['self','partner'].includes(role)||!choices.includes(source))throw Error('体重来源无效。');
  const data=load(),other=role==='self'?'partner':'self';
  if(source!=='manual'&&data[other]===source)throw Error('这份记录已关联另一位人物，请先解除关联。');
  data[role]=source;storage.setItem(WEIGHT_LINKS_KEY,JSON.stringify(data));return {...data};
 }});
}
const names={male:'男方',female:'女方'};
function validDate(date,today){
 if(typeof date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(date)||date>today)return false;
 const d=new Date(date+'T00:00:00Z');return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===date;
}
/** Read only the latest valid local record, never create the legacy database.
 * The record's weight is in 斤; return kilograms. Future or invalid entries are
 * ignored. IndexedDB and health records remain untouched. */
export async function readLatestLocalWeight(source,{indexedDB=globalThis.indexedDB,IDBKeyRange=globalThis.IDBKeyRange,today}={}){
 const who=names[source];if(!who)throw Error('体重来源无效。');
 if(!indexedDB||!IDBKeyRange)throw Error('本机健康记录不可用。');
 today??=new Date(Date.now()-new Date().getTimezoneOffset()*60000).toISOString().slice(0,10);
 if(!validDate(today,'9999-12-31'))throw Error('日期无效。');
 return new Promise((resolve,reject)=>{
  let absent=false,db,settled=false;const finish=(err,value)=>{if(settled)return;settled=true;db?.close();err?reject(err):resolve(value)};
  const request=indexedDB.open('couplefit');
  request.onupgradeneeded=()=>{absent=true;request.transaction.abort()};
  request.onerror=()=>absent?finish(null,null):finish(Error('无法读取本机健康记录。'));
  request.onsuccess=()=>{
   db=request.result;if(!db.objectStoreNames.contains('records')){finish(null,null);return}
   let tx;try{tx=db.transaction('records','readonly')}catch{finish(Error('无法读取本机健康记录。'));return}
   tx.onerror=()=>finish(Error('无法读取本机健康记录。'));tx.onabort=()=>finish(Error('无法读取本机健康记录。'));
   const store=tx.objectStore('records');
   const cursor=store.openKeyCursor(IDBKeyRange.bound(who+'0000-00-00',who+'9999-99-99'),'prev');
   cursor.onerror=()=>finish(Error('无法读取本机健康记录。'));
   cursor.onsuccess=()=>{
    const entry=cursor.result;if(!entry){finish(null,null);return}
    const key=entry.primaryKey,req=store.get(key);
    req.onerror=()=>finish(Error('无法读取本机健康记录。'));
    req.onsuccess=()=>{
     const row=req.result,raw=row?.weight;
     const numeric=typeof raw==='number'?raw:typeof raw==='string'&&/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(raw.trim())?Number(raw):NaN;
     if(row?.who===who&&key===who+row.date&&validDate(row.date,today)&&Number.isFinite(numeric)&&numeric>=20&&numeric<=600){finish(null,{weightKg:numeric/2,date:row.date});return}
     entry.continue();
    };
   };
  };
 });
}
