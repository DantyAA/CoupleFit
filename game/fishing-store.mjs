/** Local fishing prototype. This store is independent of the farm inventory.
 * The caller supplies the clock. localStorage has no atomic compare-and-swap: this
 * revision check detects stale snapshots but cannot guarantee cross-tab exclusion.
 */
export const FISHING_SAVE_KEY = 'couplefit-fishing-v1';
export const FISHING_SAVE_V2_KEY = 'couplefit-fishing-v2';
export const FISH = Object.freeze({
  silverMinnow: Object.freeze({name:'银光小鱼',difficulty:1}),
  goldenCarp: Object.freeze({name:'金斑鲤',difficulty:2}),
  moonGoby: Object.freeze({name:'月纹虾虎鱼',difficulty:3}),
  reedPerch: Object.freeze({name:'苇叶鲈',difficulty:2}),
  blossomDace: Object.freeze({name:'花溪鲮',difficulty:2}),
  starlightEel: Object.freeze({name:'星光鳗',difficulty:3}),
});
const SEASON_ODDS=Object.freeze({spring:[30,22,10,13,20,5],summer:[28,25,10,20,10,7],autumn:[25,24,18,18,5,10],winter:[25,20,25,12,3,15]});
export function fishingOdds(weather='clear',season='spring') {
  if(!['clear','rain'].includes(weather))fail('INVALID_WEATHER','天气无效，请重新打开池塘。');
  if(!Object.hasOwn(SEASON_ODDS,season))fail('INVALID_SEASON','季节无效，请重新打开池塘。');
  const weights=[...SEASON_ODDS[season]];
  if(weather==='rain'){weights[0]-=8;weights[2]+=3;weights[3]+=2;weights[5]+=3;}
  return Object.fromEntries(Object.keys(FISH).map((id,i)=>[id,weights[i]]));
}
export class FishingError extends Error {
  constructor(code, message, cause) { super(message, {cause}); this.name='FishingError'; this.code=code; }
}
const fail=(code,message)=>{throw new FishingError(code,message);};
const integer=n=>Number.isSafeInteger(n) && n>=0;
const exact=(v,keys)=>v && typeof v==='object' && !Array.isArray(v) && Object.keys(v).sort().join(',')===[...keys].sort().join(',');
const clone=v=>JSON.parse(JSON.stringify(v));
const initial=()=>({schemaVersion:1,revision:0,inventory:{silverMinnow:0,goldenCarp:0,moonGoby:0},pending:null});
function expandFishCounts(counts){
  if(!counts||typeof counts!=='object'||Array.isArray(counts)||Object.keys(counts).some(id=>!Object.hasOwn(FISH,id))||!Object.values(counts).every(integer))fail('CORRUPT_SAVE','钓鱼存档格式异常，原内容已保留。');
  for(const id of ['silverMinnow','goldenCarp','moonGoby'])if(!Object.hasOwn(counts,id))fail('CORRUPT_SAVE','钓鱼存档格式异常，原内容已保留。');
  for(const id of Object.keys(FISH))if(!Object.hasOwn(counts,id))counts[id]=0;
  return counts;
}
function validate(s) {
  if(s && Number.isSafeInteger(s.schemaVersion) && s.schemaVersion!==1) fail('UNSUPPORTED_SCHEMA','钓鱼存档版本不支持，原内容已保留。');
  if(s?.inventory)expandFishCounts(s.inventory);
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
  const read=(key=FISHING_SAVE_KEY)=>{try{return storage.getItem(key);}catch(cause){throw new FishingError('STORAGE_READ','读取钓鱼存档失败。',cause);}};
  function snapshot() {
    const rawV2=read(FISHING_SAVE_V2_KEY), raw=read();
    if(rawV2!==null){
      let v;try{v=JSON.parse(rawV2)}catch(cause){throw new FishingError('CORRUPT_SAVE','钓鱼存档无法解析，原内容已保留。',cause)}
      if(v&&Number.isSafeInteger(v.schemaVersion)&&v.schemaVersion!==2)fail('UNSUPPORTED_SCHEMA','钓鱼存档版本不支持，原内容已保留。');
      if(!exact(v,['schemaVersion','revision','inventory','pending','released','legacy'])||v.schemaVersion!==2||(typeof v.legacy!=='string'&&v.legacy!==null))fail('CORRUPT_SAVE','钓鱼存档格式异常，原内容已保留。');
      expandFishCounts(v.released);
      if(v.legacy!==raw)fail('LEGACY_CHANGED','旧钓鱼存档发生变化，已暂停修改，请检查存档。');
      validate({schemaVersion:1,revision:v.revision,inventory:v.inventory,pending:v.pending});
      return {raw,rawV2,state:v};
    }
    if(raw===null) return {raw,rawV2,state:validate(initial())};
    let state; try {state=JSON.parse(raw);}catch(cause){throw new FishingError('CORRUPT_SAVE','钓鱼存档无法解析，原内容已保留。',cause);}
    return {raw,rawV2,state:validate(state)};
  }
  function roll() {const n=random(); if(typeof n!=='number' || !Number.isFinite(n) || n<0 || n>=1) fail('INVALID_RANDOM','随机结果无效。'); return n;}
  return Object.freeze({
    load(){return clone(snapshot().state);},
    commit(command,{expectedRevision,now,weather='clear',season='spring'}={}) {
      const snap=snapshot(), state=snap.state;
      if(!integer(expectedRevision) || expectedRevision!==state.revision) fail('REVISION_CONFLICT','钓鱼存档已更新，请重新读取。');
      if(!((exact(command,['type'])&&['cast','reel','cancel'].includes(command.type))||(exact(command,['type','fish'])&&command.type==='release'&&Object.hasOwn(FISH,command.fish)))) fail('INVALID_COMMAND','未知钓鱼操作。');
      if((command.type==='cast' || command.type==='reel') && !integer(now)) fail('INVALID_TIME','钓鱼时间无效。');
      if(state.revision===Number.MAX_SAFE_INTEGER) fail('REVISION_LIMIT','钓鱼存档已达到版本上限。');
      if(command.type==='release'){
        if(state.inventory[command.fish]<1)fail('NO_FISH','鱼篓中没有这条鱼。');
        if(state.schemaVersion===1){state.schemaVersion=2;state.released=Object.fromEntries(Object.keys(FISH).map(key=>[key,0]));state.legacy=snap.raw;}
        if(state.released[command.fish]===Number.MAX_SAFE_INTEGER)fail('RELEASE_LIMIT','放生记录已达到上限。');
        state.inventory[command.fish]--;state.released[command.fish]++;
      } else if(command.type==='cast') {
        const odds=fishingOdds(weather,season);
        if(state.pending!==null) fail('ALREADY_CAST','鱼竿已经抛出。');
        // Compare in RNG units: multiplying .57 by 100 can round below 57
        // and incorrectly select the previous fish at an advertised boundary.
        const choice=roll();let cumulative=0,fish;
        for(const [id,weight] of Object.entries(odds)){cumulative+=weight;if(choice<cumulative/100){fish=id;break}}
        if(!fish)fail('INVALID_RANDOM','无法选择鱼种。');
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
      state.revision++; validate({schemaVersion:1,revision:state.revision,inventory:state.inventory,pending:state.pending});
      if(read()!==snap.raw||read(FISHING_SAVE_V2_KEY)!==snap.rawV2) fail('REVISION_CONFLICT','钓鱼存档已更新，请重新读取。');
      try {storage.setItem(state.schemaVersion===2?FISHING_SAVE_V2_KEY:FISHING_SAVE_KEY,JSON.stringify(state));} catch(cause) {throw new FishingError('STORAGE_WRITE','钓鱼存档保存失败。',cause);}
      return clone(state);
    }
  });
}
