import {createWorldStore} from './save-store.mjs';

/** Local narrative progression only. No currencies, health data, backend awards or
 * cloud claims. Call recordWorldCommit only AFTER the world save succeeds. Its
 * errors concern this separate wish book, never the already-saved world action.
 * Keep failed immutable {before,after,command} packets in FIFO order. Do not
 * process a later wish event first: lastWorldRevision deliberately rejects old
 * history. A tab crash between the world write and wish write cannot be repaired
 * from only the latest world snapshot; this module has no durable cross-key
 * transaction/outbox and load() never invents missing events. A browser-memory
 * retry queue improves live retries but does not provide crash recovery.
 * expectedRevision is optimistic only: localStorage has no atomic multi-tab CAS.
 */
export const PET_WISHES_KEY = 'couplefit-pet-wishes-v1';
export const PET_WISH_CATALOG = Object.freeze([
  {id:'moonberry-picnic',title:'第一次月莓野餐',intro:'种下一点期待，再把收获分享给团团。随时开始，也可以以后再说。',
    choices:[{id:'sunny',label:'把日光写进纪念页'},{id:'shady',label:'把树荫写进纪念页'}],
    objectives:{plant:1,harvest:1,feed:1,pet:1},keepsake:'月莓野餐页',
    endings:{sunny:'你在纪念页上选了日光的颜色。种植、收获、分享月莓和温柔的抚摸，成为团团的第一篇野餐回忆。',shady:'你在纪念页上选了树荫的颜色。种植、收获、分享月莓和温柔的抚摸，成为团团的第一篇野餐回忆。'}},
  {id:'little-garden',title:'一小片自己的花园',intro:'让三次种植与三次收获，写成一张不会过期的花园记录。',
    choices:[{id:'neat',label:'喜欢整整齐齐'},{id:'free',label:'喜欢自在生长'}],
    objectives:{plant:3,harvest:3,pet:1},keepsake:'花园手记',
    endings:{neat:'你把“整整齐齐”留在手记里。三次种植、三次收获，还有陪团团的那次抚摸，都已记下。',free:'你把“自在生长”留在手记里。三次种植、三次收获，还有陪团团的那次抚摸，都已记下。'}},
  {id:'quiet-company',title:'不用赶时间的陪伴',intro:'两次抚摸与一次分享果实，就足够留下新的一页。没有连续签到，也不会因为离开而失去进度。',
    choices:[{id:'nearby',label:'写下：愿意待在你身边'},{id:'space',label:'写下：也给彼此一点空间'}],
    objectives:{pet:2,feed:1},keepsake:'陪伴便笺',
    endings:{nearby:'你在便笺上写下“愿意待在你身边”。两次抚摸和一次分享果实，留下了安静的陪伴记录。',space:'你在便笺上写下“也给彼此一点空间”。两次抚摸和一次分享果实，留下了安静的陪伴记录。'}}
].map(w=>Object.freeze({...w,objectives:Object.freeze(w.objectives),choices:Object.freeze(w.choices.map(Object.freeze)),endings:Object.freeze(w.endings)})));
const catalog = new Map(PET_WISH_CATALOG.map(w=>[w.id,w]));
const clone = value => JSON.parse(JSON.stringify(value));
const integer = n => Number.isSafeInteger(n)&&n>=0;
const exact = (o,keys) => o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).sort().join(',')===[...keys].sort().join(',');
const canonical = v => JSON.stringify(v,(_,value)=>value&&typeof value==='object'&&!Array.isArray(value)?Object.fromEntries(Object.keys(value).sort().map(k=>[k,value[k]])):value);
export class PetWishError extends Error {constructor(code,message,cause){super(message,{cause});this.name='PetWishError';this.code=code;}}
const fail=(code,message)=>{throw new PetWishError(code,message);};
function definition(id,choice){const w=catalog.get(id);if(!w||!w.choices.some(c=>c.id===choice))fail('INVALID_CHOICE','这个心愿或选项不存在。');return w;}
function initial(at){return{schemaVersion:1,revision:0,updatedAt:at,lastWorldRevision:0,deferred:false,active:null,chapters:[]};}
function validate(data){
  if(data?.schemaVersion!==1)fail('UNSUPPORTED_SCHEMA','心愿册版本暂不支持，原始内容已保留。');
  const validReceipt=e=>exact(e,['worldRevision','kind','plotId','at'])&&integer(e.worldRevision)&&e.worldRevision>0
    &&['plant','harvest','feed','pet'].includes(e.kind)&&integer(e.at)
    &&(['plant','harvest'].includes(e.kind)?/^plot-[123]$/.test(e.plotId):e.plotId===null);
  const validEvents=events=>Array.isArray(events)&&events.every(validReceipt)
    &&new Set(events.map(e=>e.worldRevision)).size===events.length
    &&events.every(e=>e.worldRevision<=data.lastWorldRevision);
  try{
    if(!exact(data,['schemaVersion','revision','updatedAt','lastWorldRevision','deferred','active','chapters'])
      ||!integer(data.revision)||!integer(data.updatedAt)||!integer(data.lastWorldRevision)||typeof data.deferred!=='boolean'
      ||!Array.isArray(data.chapters)||data.chapters.length>catalog.size
      ||(data.active!==null&&(!data.active||typeof data.active!=='object'||Array.isArray(data.active))))throw new Error('Invalid book');
    for(const chapter of data.chapters){
      const w=definition(chapter.wishId,chapter.choice);
      if(!exact(chapter,['wishId','choice','completedAt','events'])||!integer(chapter.completedAt)||!validEvents(chapter.events)
        ||Object.entries(w.objectives).some(([kind,count])=>chapter.events.filter(e=>e.kind===kind).length!==count)
        ||chapter.events.length!==Object.values(w.objectives).reduce((a,b)=>a+b,0))throw new Error('Invalid chapter');
    }
    if(new Set(data.chapters.map(c=>c.wishId)).size!==data.chapters.length
      ||data.chapters.some((c,i)=>c.wishId!==PET_WISH_CATALOG[i].id))throw new Error('Invalid chapter order');
    if(data.active){
      const active=data.active,w=definition(active.wishId,active.choice);
      if(!exact(active,['wishId','choice','startedAt','paused','events'])||!integer(active.startedAt)||typeof active.paused!=='boolean'
        ||!validEvents(active.events)||active.wishId!==PET_WISH_CATALOG[data.chapters.length]?.id
        ||active.events.some(e=>!(e.kind in w.objectives))
        ||Object.entries(w.objectives).some(([kind,count])=>active.events.filter(e=>e.kind===kind).length>count))throw new Error('Invalid active wish');
    }
    const all=[...data.chapters.flatMap(c=>c.events),...(data.active?.events||[])];
    if(new Set(all.map(e=>e.worldRevision)).size!==all.length)throw new Error('Reused receipt');
  }catch(cause){throw new PetWishError('CORRUPT_BOOK','心愿册格式异常，原始内容已保留。',cause);}
  return data;
}
function snapshot(data){
  const result=clone(data);
  result.offer=!result.active&&PET_WISH_CATALOG[result.chapters.length]?clone(PET_WISH_CATALOG[result.chapters.length]):null;
  if(result.active){const w=catalog.get(result.active.wishId);result.active.definition=clone(w);
    result.active.progress=Object.fromEntries(Object.keys(w.objectives).map(kind=>[kind,result.active.events.filter(e=>e.kind===kind).length]));
    result.active.ready=Object.entries(w.objectives).every(([kind,count])=>result.active.progress[kind]>=count);}
  result.chapters=result.chapters.map(c=>({...c,title:catalog.get(c.wishId).title,keepsake:catalog.get(c.wishId).keepsake,story:catalog.get(c.wishId).endings[c.choice]}));
  return result;
}
function verifyWorldCommit({before,after,command}={}){
  try{
    if(!before||!after||after.revision!==before.revision+1)throw new Error('World revision not committed');
    let raw=JSON.stringify(before);
    const proof=createWorldStore({storage:{getItem:()=>raw,setItem:(_,value)=>{raw=value;}},now:()=>after.updatedAt});
    const expected=proof.commit(command,{expectedRevision:before.revision});
    if(canonical(expected)!==canonical(after))throw new Error('World transition mismatch');
    return{worldRevision:after.revision,kind:command.type,plotId:command.plotId||null,at:after.updatedAt};
  }catch(cause){throw new PetWishError('INVALID_WORLD_EVENT','这条心愿事件不是有效的已保存游戏操作；原游戏存档不会被更改。',cause);}
}
export function createPetWishBook({storage,now=()=>Date.now()}={}){
  if(storage===undefined){try{storage=globalThis.localStorage;}catch(cause){throw new PetWishError('STORAGE_UNAVAILABLE','本机心愿册不可用。',cause);}}
  if(!storage||typeof storage.getItem!=='function'||typeof storage.setItem!=='function')fail('STORAGE_UNAVAILABLE','本机心愿册不可用。');
  const time=()=>{const at=now();if(!integer(at)||at>8_640_000_000_000_000)fail('INVALID_CLOCK','设备时间不可用。');return at;};
  const rawRead=()=>{try{return storage.getItem(PET_WISHES_KEY);}catch(cause){throw new PetWishError('STORAGE_READ','心愿册读取失败；不会改动游戏存档。',cause);}};
  const decode=raw=>{if(raw===null)return initial(time());let data;try{data=JSON.parse(raw);}catch(cause){throw new PetWishError('CORRUPT_BOOK','心愿册无法解析，原始内容已保留。',cause);}return validate(data);};
  const mutate=(operation,{expectedRevision}={})=>{
    const raw=rawRead(),data=decode(raw);
    if(expectedRevision!==undefined&&(!integer(expectedRevision)||expectedRevision!==data.revision))fail('REVISION_CONFLICT','心愿册已更新，请重新读取；原游戏操作不受影响。');
    if(operation(data)===false)return snapshot(data);
    data.revision+=1;data.updatedAt=time();validate(data);
    if(rawRead()!==raw)fail('REVISION_CONFLICT','心愿册已更新，请重试记录；原游戏操作不受影响。');
    try{storage.setItem(PET_WISHES_KEY,JSON.stringify(data));}catch(cause){throw new PetWishError('STORAGE_WRITE','心愿册保存失败；已保存的游戏进度不受影响，请重试心愿记录。',cause);}
    return snapshot(data);
  };
  return Object.freeze({
    load(){return snapshot(decode(rawRead()));},
    start(wishId,choice,{worldRevision,...options}={}){
      definition(wishId,choice);
      if(!integer(worldRevision))fail('INVALID_WORLD_REVISION','开始心愿时需要当前游戏存档版本。');
      return mutate(data=>{
        if(wishId!==PET_WISH_CATALOG[data.chapters.length]?.id)fail('WISH_LOCKED','先完成当前心愿，之后的章节会保留。');
        if(worldRevision<data.lastWorldRevision)fail('WORLD_REWOUND','游戏版本早于心愿记录，请先核实本机存档。');
        data.lastWorldRevision=worldRevision;data.deferred=false;
        if(data.active){data.active.paused=false;data.active.choice=choice;}
        else data.active={wishId,choice,startedAt:time(),paused:false,events:[]};
      },options);
    },
    defer(options){return mutate(data=>{data.deferred=true;if(data.active)data.active.paused=true;},options);},
    recordWorldCommit(packet,options){
      const receipt=verifyWorldCommit(packet);
      return mutate(data=>{
        const existing=[...data.chapters.flatMap(c=>c.events),...(data.active?.events||[])].find(e=>e.worldRevision===receipt.worldRevision);
        if(existing){if(canonical(existing)!==canonical(receipt))fail('EVENT_CONFLICT','同一游戏版本对应了不同事件，请核实本机存档。');return false;}
        if(!data.active||data.active.paused)return false;
        if(receipt.worldRevision<=data.lastWorldRevision)return false;
        const w=catalog.get(data.active.wishId),required=w.objectives[receipt.kind];
        if(!required||data.active.events.filter(e=>e.kind===receipt.kind).length>=required)return false;
        data.active.events.push(receipt);data.lastWorldRevision=receipt.worldRevision;
      },options);
    },
    claim(options){return mutate(data=>{
      if(!data.active)return false; // idempotent claim retry; never awards resources.
      const w=catalog.get(data.active.wishId);
      if(Object.entries(w.objectives).some(([kind,count])=>data.active.events.filter(e=>e.kind===kind).length<count))fail('WISH_NOT_READY','还没有完成这篇回忆的真实互动，可以慢慢来。');
      data.chapters.push({wishId:data.active.wishId,choice:data.active.choice,completedAt:time(),events:clone(data.active.events)});
      data.active=null;data.deferred=false;
    },options);}
  });
}
