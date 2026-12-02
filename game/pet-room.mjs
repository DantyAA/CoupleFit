import {getPetGardenActivities} from './pet-adventures.mjs';

/** A local care view; the caller owns persistence and action results. */
export function openPetRoom({catUrl, catSheetUrl, state, onAction, onVisitPlot, onClose}={}) {
  const opener = document.activeElement;
  const shade = document.createElement('div');
  shade.className = 'pet-room-shade';
  const dialog = document.createElement('section');
  dialog.className = 'pet-room';
  dialog.setAttribute('role','dialog');
  dialog.setAttribute('aria-modal','true');
  dialog.setAttribute('aria-labelledby','pet-room-title');
  const header = document.createElement('header');
  header.className = 'pet-room-header';
  const heading = document.createElement('div');
  const eyebrow = document.createElement('p');
  eyebrow.className = 'pet-room-eyebrow'; eyebrow.textContent = 'OUR LITTLE COMPANION';
  const title = document.createElement('h2'); title.id = 'pet-room-title'; title.textContent = '和团团待一会儿';
  heading.append(eyebrow,title);
  const close = document.createElement('button'); close.type = 'button'; close.className = 'pet-room-close';
  close.textContent = '×'; close.setAttribute('aria-label','关闭宠物照护');
  header.append(heading,close);
  const portrait = document.createElement('div'); portrait.className = 'pet-room-portrait';
  if (catSheetUrl) {
    const sprite = document.createElement('div');sprite.className='pet-room-cat-sprite';
    sprite.setAttribute('role','img');sprite.setAttribute('aria-label','银渐层团团的近景');
    sprite.style.backgroundImage=`url(${JSON.stringify(catSheetUrl)})`;portrait.append(sprite);
  } else if (catUrl) {
    const image = document.createElement('img'); image.src = catUrl; image.alt = '团团的近景'; image.decoding = 'async';
    portrait.append(image);
  }
  const description = document.createElement('p'); description.className = 'pet-room-description';
  description.textContent = '陪它安静地玩一会儿，随时都可以回来。';
  const feedback = document.createElement('p'); feedback.className='pet-room-feedback'; feedback.setAttribute('role','status'); feedback.setAttribute('aria-live','polite');
  feedback.textContent = state?.pet?.lastAction ? '团团记得你们的陪伴。' : '团团正在等你陪伴。';
  const buttons = document.createElement('div'); buttons.className = 'pet-room-actions';
  const pat = document.createElement('button'); pat.type='button'; pat.className='pet-room-action'; pat.textContent='轻轻摸摸';
  const feed = document.createElement('button'); feed.type='button'; feed.className='pet-room-action pet-room-action-secondary'; feed.textContent='喂一点点';
  const play = document.createElement('button'); play.type='button'; play.className='pet-room-action pet-room-action-secondary'; play.textContent='陪团团玩';
  const gift = document.createElement('button'); gift.type='button'; gift.className='pet-room-action pet-room-action-secondary'; gift.textContent='送收获礼物';
  buttons.append(pat,feed,play,gift);
  const note = document.createElement('p'); note.className='pet-room-note'; note.textContent='基础照护免费 · 健康积分尚未接通';
  const activities = document.createElement('section'); activities.className='pet-room-activities';
  activities.setAttribute('aria-label','农场陪伴提示');
  function renderActivities(current) {
    activities.replaceChildren();
    const heading=document.createElement('h3');heading.textContent='和团团的农场时光';activities.append(heading);
    for(const item of getPetGardenActivities(current).activities){
      const row=document.createElement('p');const label=document.createElement('strong');label.textContent=item.title;
      const hint=document.createElement('span');hint.textContent=item.hint;row.append(label,hint);
      if(item.available&&typeof onVisitPlot==='function'&&['garden-walk','harvest-time'].includes(item.id)){
        const visit=document.createElement('button');visit.type='button';visit.className='pet-room-visit';visit.textContent=item.id==='harvest-time'?'去看成熟作物':'一起去菜园';
        visit.addEventListener('click',()=>{if(busy||closed)return;try{if(onVisitPlot(item.id)!==false)dismiss()}catch(error){feedback.textContent=error.message||'暂时无法前往菜园。'}});row.append(visit);
      }
      activities.append(row);
    }
  }
  renderActivities(state);
  dialog.append(header,portrait,description,feedback,buttons,activities,note); shade.append(dialog); document.body.append(shade);
  let closed = false, busy = false;
  function dismiss() {
    if (closed) return;
    closed = true; document.removeEventListener('keydown',onKeydown); shade.remove();
    if (opener && typeof opener.focus === 'function' && opener.isConnected) opener.focus();
    if (typeof onClose === 'function') onClose();
  }
  function onKeydown(event) {
    if (event.key === 'Escape') { event.preventDefault(); dismiss(); return; }
    if (event.key !== 'Tab') return;
    const focusable = Array.from(dialog.querySelectorAll('button:not(:disabled)'));
    if (!focusable.length) { event.preventDefault(); return; }
    const first = focusable[0], last = focusable[focusable.length-1];
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  }
  async function act(kind) {
    if (busy || closed) return;
    if (typeof onAction !== 'function') { feedback.textContent='照护功能暂不可用。'; return; }
    busy=true; pat.disabled=true; feed.disabled=true; play.disabled=true; gift.disabled=true;
    try {
      const nextState=await onAction(kind);
      if (!closed && nextState) renderActivities(nextState);
      if (!closed) feedback.textContent = kind === 'pet' ? '团团收到了你的温柔抚摸。' : kind === 'gift' ? '农场的收获变成了一份陪伴礼物。' : kind === 'play' ? '你陪团团玩了一会儿。' : '团团享受了一次照护时光。';
    } catch (error) {
      if (!closed) feedback.textContent = error.message || '这次照护没有保存成功，请稍后再试。';
    } finally {busy=false; if(!closed){pat.disabled=false;feed.disabled=false;play.disabled=false;gift.disabled=false;}}
  }
  close.addEventListener('click',dismiss);
  shade.addEventListener('click',event=>{if(event.target===shade)dismiss();});
  pat.addEventListener('click',()=>act('pet')); feed.addEventListener('click',()=>act('feed'));
  play.addEventListener('click',()=>act('play'));
  gift.addEventListener('click',()=>act('gift'));
  document.addEventListener('keydown',onKeydown); close.focus();
  return Object.freeze({close:dismiss});
}
