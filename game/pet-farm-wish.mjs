import {withFarmWriteLock} from './farm-write-lock.mjs';
import {MEMORIES} from './island-memories.mjs';

export const FARM_WISH_KEY = 'couplefit-farm-pet-wish-v1';
const wishes = Object.freeze({
  garden: Object.freeze({
    title:'种下一点期待',
    memories:Object.freeze(['first_hello','garden_beginning']),
    story:'团团陪你留住了初次相伴和菜园的新芽。'
  }),
  harvest: Object.freeze({
    title:'带一份收获回家',
    memories:Object.freeze(['garden_beginning','harvest_day']),
    story:'手记把菜园第一株新芽和一份农场收获留在了一起。'
  }),
});
const availableWish = id => typeof id === 'string' && Object.hasOwn(wishes,id);

export function createFarmWishBook(storage) {
  function read() {
    const raw=storage.getItem(FARM_WISH_KEY);
    if (raw===null) return {version:1,revision:0,active:null,finished:[]};
    const state=JSON.parse(raw);
    if (state?.version!==1 || !Number.isSafeInteger(state.revision) || state.revision<0 ||
        (state.active!==null && !availableWish(state.active)) ||
        !Array.isArray(state.finished) || !state.finished.every(availableWish) ||
        new Set(state.finished).size!==state.finished.length || state.finished.includes(state.active)) {
      throw Error('心愿册资料异常，原内容已保留。');
    }
    return state;
  }

  return Object.freeze({
    read,
    apply({type,id,expectedRevision,readMemories}) {
      const state=read();
      if (state.revision!==expectedRevision) throw Error('心愿已在其他页面更新，请再看一次。');
      if (state.revision===Number.MAX_SAFE_INTEGER) throw Error('心愿册版本已达上限。');
      if (type==='choose') {
        if (!availableWish(id) || state.finished.includes(id)) throw Error('这个心愿已完成或暂不可用。');
        if (state.active===id) return state;
        state.active=id;
      } else if (type==='pause') {
        if (state.active===null) return state;
        state.active=null;
      } else if (type==='finish') {
        if (state.active===null || state.active!==id) throw Error('请先打开要保存的心愿。');
        const saved=readMemories();
        if (!wishes[id].memories.every(memory=>saved.includes(memory))) throw Error('还差一个真实的陪伴瞬间。');
        state.finished.push(id);
        state.active=null;
      } else {
        throw TypeError('Invalid farm wish action');
      }
      state.revision++;
      storage.setItem(FARM_WISH_KEY,JSON.stringify(state));
      return state;
    },
  });
}

export function createFarmWishView({journal,openJournal}) {
  const element=document.createElement('details');
  element.className='pet-room-wishes';
  const summary=document.createElement('summary');
  summary.textContent='团团的农场心愿';
  const body=document.createElement('div');
  const status=document.createElement('p');
  status.setAttribute('role','status');
  element.append(summary,body,status);
  let book;
  let busy=false;
  let closed=false,operationGeneration=0;
  const invalidate=()=>{operationGeneration++;};
  const onVisibility=()=>{if(document.hidden)invalidate();};

  function readMemories() {
    return journal.load().saved;
  }

  function button(text,onClick) {
    const control=document.createElement('button');
    control.type='button';
    control.disabled=busy;
    control.textContent=text;
    control.onclick=onClick;
    return control;
  }

  async function act(type,id,revision) {
    if (busy || closed) return;
    const generation=++operationGeneration;
    busy=true;
    refresh('');
    try {
      const next = await withFarmWriteLock(()=>{
        if (closed || generation!==operationGeneration || !element.isConnected || document.hidden) throw Error('心愿操作已取消。');
        return book.apply({type,id,expectedRevision:revision,readMemories});
      });
      if (!closed && generation===operationGeneration && element.isConnected) status.textContent=next.finished.includes(id)
        ? '已留在本机心愿册。' : type==='pause' ? '想起来时可以继续。' : '心愿已选好。';
    } catch (error) {
      if (!closed && element.isConnected) status.textContent=error.message || '心愿暂时无法保存。';
    } finally {
      busy=false;
      if (!closed && element.isConnected) refresh();
    }
  }

  function refresh(message) {
    if (closed) return;
    if (message!==undefined) status.textContent=message;
    if (body.contains(document.activeElement)) summary.focus({preventScroll:true});
    body.replaceChildren();
    try {
      book ??= createFarmWishBook(window.localStorage);
      const state=book.read();
      const saved=readMemories();
      function text(tag, value) {
        const node=document.createElement(tag);
        node.textContent=value;
        return node;
      }
      for (const [id,wish] of Object.entries(wishes)) {
        const card=document.createElement('article');
        card.append(text('strong',wish.title));
        if (state.finished.includes(id)) {
          card.append(text('p',wish.story));
        } else if (state.active===id) {
          const list=document.createElement('ul');
          for (const memory of wish.memories) {
            const label=MEMORIES[memory].title;
            list.append(text('li',saved.includes(memory)?`${label} · 已收进手记`:`${label} · 待收进手记`));
          }
          card.append(list);
          if (wish.memories.every(memory=>saved.includes(memory))) {
            card.append(button('写进心愿册',()=>act('finish',id,state.revision)));
          } else {
            card.append(button('查看陪伴手记',openJournal));
          }
          card.append(button('稍后继续',()=>act('pause',id,state.revision)));
        } else {
          const detail=wish.memories.map(memory=>MEMORIES[memory].title).join('、');
          card.append(text('p',`从手记收集${detail}。`));
          card.append(button(state.active?'换成这项心愿':'选这个心愿',()=>act('choose',id,state.revision)));
        }
        body.append(card);
      }
    } catch (error) {
      status.textContent='本机心愿册暂时不可用。';
    }
  }

  function onStorage(event) {
    if (event.key===null || event.key===FARM_WISH_KEY) refresh('');
  }

  window.addEventListener('storage',onStorage);
  window.addEventListener('blur',invalidate);
  document.addEventListener('visibilitychange',onVisibility);
  return Object.freeze({element,refresh,close(){closed=true;invalidate();window.removeEventListener('storage',onStorage);window.removeEventListener('blur',invalidate);document.removeEventListener('visibilitychange',onVisibility)}});
}
