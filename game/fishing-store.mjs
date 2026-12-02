/** Local fishing prototype. This store is independent of the farm inventory.
 * The caller supplies the clock. localStorage has no atomic compare-and-swap: this
 * revision check detects stale snapshots but cannot guarantee cross-tab exclusion.
 */
export const FISHING_SAVE_KEY = 'couplefit-fishing-v1';
export const FISH = Object.freeze({
  silverMinnow: Object.freeze({name:'银光小鱼', weight:60}),
  goldenCarp: Object.freeze({name:'金斑鲤', weight:30}),
  moonGoby: Object.freeze({name:'月纹虾虎鱼', weight:10}),
});
export class FishingError extends Error {
  constructor(code, message, cause) { super(message, {cause}); this.name='FishingError'; this.code=code; }
}
const fail=(code,message)=>{throw new FishingError(code,message);};
const integer=n=>Number.isSafeInteger(n) && n>=0;
const exact=(v,keys)=>v && typeof v==='object' && !Array.isArray(v) && Object.keys(v).sort().join(',')===[...keys].sort().join(',');
const clone=v=>JSON.parse(JSON.stringify(v));
const initial=()=>({schemaVersion:1,revision:0,inventory:{silverMinnow:0,goldenCarp:0,moonGoby:0},pending:null});
function validate(s) {
  if(s && Number.isSafeInteger(s.schemaVersion) && s.schemaVersion!==1) fail('UNSUPPORTED_SCHEMA','钓鱼存档版本不支持，原内容已保留。');
  if(!exact(s,['schemaVersion','revision','inventory','pending']) || s.schemaVersion!==1 || !integer(s.revision)
    || !exact(s.inventory,Object.keys(FISH)) || !Object.values(s.inventory).every(integer)
    || (s.pending!==null && (!exact(s.pending,['fish','castAt','readyAt']) || !Object.hasOwn(FISH,s.pending.fish)
       || !integer(s.pending.castAt) || !integer(s.pending.readyAt) || s.pending.readyAt<s.pending.castAt)))
    fail('CORRUPT_SAVE','钓鱼存档格式异常，原内容已保留。');
  return s;
}
export function createFishingStore({storage,random=Math.random}={}) {
  if(storage===undefined) { try {storage=globalThis.localStorage;} catch(cause) {throw new FishingError('STORAGE_UNAVAILABLE','本机存档不可用。',cause);} }
  if(!storage || typeof storage.getItem!=='function' || typeof storage.setItem!=='function' || typeof random!=='function') fail('STORAGE_UNAVAILABLE','本机存档不可用。');
  const read=()=>{try{return storage.getItem(FISHING_SAVE_KEY);}catch(cause){throw new FishingError('STORAGE_READ','读取钓鱼存档失败。',cause);}};
  function snapshot() {
    const raw=read(); if(raw===null) return {raw,state:initial()};
    let state; try {state=JSON.parse(raw);}catch(cause){throw new FishingError('CORRUPT_SAVE','钓鱼存档无法解析，原内容已保留。',cause);}
    return {raw,state:validate(state)};
  }
  function roll() {const n=random(); if(typeof n!=='number' || !Number.isFinite(n) || n<0 || n>=1) fail('INVALID_RANDOM','随机结果无效。'); return n;}
  return Object.freeze({
    load(){return clone(snapshot().state);},
    commit(command,{expectedRevision,now}={}) {
      const snap=snapshot(), state=snap.state;
      if(!integer(expectedRevision) || expectedRevision!==state.revision) fail('REVISION_CONFLICT','钓鱼存档已更新，请重新读取。');
      if(!exact(command,['type']) || !['cast','reel','cancel'].includes(command.type)) fail('INVALID_COMMAND','未知钓鱼操作。');
      if((command.type==='cast' || command.type==='reel') && !integer(now)) fail('INVALID_TIME','钓鱼时间无效。');
      if(state.revision===Number.MAX_SAFE_INTEGER) fail('REVISION_LIMIT','钓鱼存档已达到版本上限。');
      if(command.type==='cast') {
        if(state.pending!==null) fail('ALREADY_CAST','鱼竿已经抛出。');
        const choice=roll()*100;
        const fish=choice<60?'silverMinnow':choice<90?'goldenCarp':'moonGoby';
        const delay=2500+Math.floor(roll()*2001);
        if(now>Number.MAX_SAFE_INTEGER-delay) fail('INVALID_TIME','钓鱼时间无效。');
        state.pending={fish,castAt:now,readyAt:now+delay};
      } else {
        if(state.pending===null) fail('NO_CAST','请先抛竿。');
        if(command.type==='reel') {
          if(now<state.pending.castAt) fail('INVALID_TIME','钓鱼时间无效。');
          if(now<state.pending.readyAt) fail('NOT_READY','再等等，鱼儿还没咬钩。');
          const fish=state.pending.fish;
          if(state.inventory[fish]===Number.MAX_SAFE_INTEGER) fail('INVENTORY_LIMIT','鱼篓已达到上限。');
          state.inventory[fish]++;
        }
        state.pending=null;
      }
      state.revision++; validate(state);
      if(read()!==snap.raw) fail('REVISION_CONFLICT','钓鱼存档已更新，请重新读取。');
      try {storage.setItem(FISHING_SAVE_KEY,JSON.stringify(state));} catch(cause) {throw new FishingError('STORAGE_WRITE','钓鱼存档保存失败。',cause);}
      return clone(state);
    }
  });
}
