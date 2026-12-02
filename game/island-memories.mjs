/** Optional, local keepsakes based on observable farm events. No rewards. */
export const ISLAND_MEMORIES_KEY='couplefit-island-memories-v1';
export const ISLAND_MEMORY_EVENTS_KEY='couplefit-island-memory-events-v1';
export const MEMORIES=Object.freeze({
 first_hello:Object.freeze({title:'初次相伴',hint:'和团团互动一次。',story:'你与团团有了第一次相伴，小岛添了一份温柔。'}),
 garden_beginning:Object.freeze({title:'菜园的新芽',hint:'在菜园种下一株作物。',story:'种下一颗种子，小岛的菜园有了新开始。'}),
 harvest_day:Object.freeze({title:'一份收获',hint:'收获任意作物，或准备一份料理。',story:'把收获放进背包，留一份属于小岛的好心情。'})
});
const validState=s=>s&&s.schemaVersion===1&&Number.isSafeInteger(s.revision)&&s.revision>=0&&Array.isArray(s.saved)&&s.saved.length<=Object.keys(MEMORIES).length&&new Set(s.saved).size===s.saved.length&&s.saved.every(id=>Object.hasOwn(MEMORIES,id))&&Object.keys(s).sort().join(',')==='revision,saved,schemaVersion';
export function availableMemories(farm){
 if(!farm?.pet||!farm?.plots||!farm?.inventory)throw Error('农场状态不可用。');
 return {first_hello:farm.pet.interactions>0,garden_beginning:Object.keys(farm.plots).length>0,harvest_day:['carrot','strawberry','pumpkin'].some(id=>farm.inventory[id]>0)||Object.values(farm.dishes||{}).some(n=>n>0)};
}
export function createIslandMemories({storage=globalThis.localStorage}={}){
 if(!storage||typeof storage.getItem!=='function'||typeof storage.setItem!=='function')throw Error('手记存储不可用。');
 function read(){let raw;try{raw=storage.getItem(ISLAND_MEMORIES_KEY)}catch{throw Error('手记读取失败。')};if(raw===null)return {raw,state:{schemaVersion:1,revision:0,saved:[]}};
  let state;try{state=JSON.parse(raw)}catch{throw Error('手记格式异常，原内容已保留。')}if(!validState(state))throw Error('手记格式异常，原内容已保留。');return {raw,state};}
 function readEvents(){let raw;try{raw=storage.getItem(ISLAND_MEMORY_EVENTS_KEY)}catch{throw Error('手记事件读取失败。')};if(raw===null)return {raw,state:{schemaVersion:1,revision:0,saved:[]}};
  let state;try{state=JSON.parse(raw)}catch{throw Error('手记事件格式异常，原内容已保留。')}if(!validState(state))throw Error('手记事件格式异常，原内容已保留。');return {raw,state};}
 return Object.freeze({
  load(){const {state}=read(),events=readEvents().state;return {...state,saved:[...state.saved],observed:[...events.saved]}},
  observe(id){
   if(!Object.hasOwn(MEMORIES,id))throw Error('手记事件无效。');const snapshot=readEvents(),state=snapshot.state;if(state.saved.includes(id))return;
   if(state.revision===Number.MAX_SAFE_INTEGER)throw Error('手记版本已达上限。');const next={schemaVersion:1,revision:state.revision+1,saved:[...state.saved,id]};
   if(readEvents().raw!==snapshot.raw)throw Error('手记事件已变化，请重试。');
   try{storage.setItem(ISLAND_MEMORY_EVENTS_KEY,JSON.stringify(next))}catch{throw Error('手记事件未保存。')}
  },
  save(id,{farm,expectedRevision}={}){
   if(!Object.hasOwn(MEMORIES,id))throw Error('手记内容无效。');const snapshot=read(),state=snapshot.state;
   if(!Number.isSafeInteger(expectedRevision)||state.revision!==expectedRevision)throw Error('手记已变化，请重新查看。');
   if(state.saved.includes(id))return {...state,saved:[...state.saved]};
   if(!readEvents().state.saved.includes(id)&&!availableMemories(farm)[id])throw Error('这个瞬间还没有发生。');
   if(state.revision===Number.MAX_SAFE_INTEGER)throw Error('手记版本已达上限。');
   const next={schemaVersion:1,revision:state.revision+1,saved:[...state.saved,id]};
   if(read().raw!==snapshot.raw)throw Error('手记已变化，请重新查看。');
   try{storage.setItem(ISLAND_MEMORIES_KEY,JSON.stringify(next))}catch{throw Error('手记未保存，请检查设备空间。')};return {...next,saved:[...next.saved]};
  }
 });
}
