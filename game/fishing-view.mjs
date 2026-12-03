import fishImage from '../assets/2d/inventory-fish.webp';
import {FISH,fishingOdds} from './fishing-store.mjs';

/** A small presentational fishing panel. The caller owns timing, persistence,
 * opening/closing, and supplies the latest state via render().
 */
export function createFishingView({onCast, onReel, onCancel, onClose, onRelease}) {
  const element = document.createElement('section');
  element.className = 'fishing-view';
  element.setAttribute('aria-label', '池塘钓鱼');

  const scene = document.createElement('div');
  scene.className = 'fishing-view__scene';
  scene.setAttribute('aria-hidden', 'true');
  scene.innerHTML = '<span class="fishing-view__reeds fishing-view__reeds--left"></span><span class="fishing-view__reeds fishing-view__reeds--right"></span><span class="fishing-view__waterline fishing-view__waterline--one"></span><span class="fishing-view__waterline fishing-view__waterline--two"></span><span class="fishing-view__float"><span></span></span>';

  const angler = document.createElement('span');
  angler.className = 'fishing-view__angler'; angler.setAttribute('aria-hidden', 'true'); scene.append(angler);
  const catchArt = document.createElement('img');
  catchArt.className = 'fishing-view__catch'; catchArt.src = fishImage; catchArt.alt = ''; catchArt.hidden = true; scene.append(catchArt);

  const body = document.createElement('div');
  body.className = 'fishing-view__body';
  const eyebrow = document.createElement('span');
  eyebrow.className = 'fishing-view__eyebrow';
  eyebrow.textContent = '池畔时光';
  const title = document.createElement('h3');
  title.className = 'fishing-view__title';
  const description = document.createElement('p');
  description.className = 'fishing-view__description';
  const status = document.createElement('div');
  status.className = 'fishing-view__status';
  status.setAttribute('role', 'status');
  status.setAttribute('aria-live', 'polite');
  status.append(title, description);

  const controls = document.createElement('div');
  controls.className = 'fishing-view__controls';
  const action = document.createElement('button');
  action.type = 'button';
  action.className = 'fishing-view__action';
  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'fishing-view__close';
  close.textContent = '离开池塘';
  close.addEventListener('click', () => onClose?.());
  close.hidden = typeof onClose !== 'function';
  controls.append(action, close);
  const cancel = document.createElement('button');
  cancel.type = 'button';
  cancel.className = 'fishing-view__cancel';
  cancel.textContent = '收起鱼竿';
  cancel.addEventListener('click', () => onCancel?.());
  const challenge=document.createElement('div');challenge.className='fishing-view__challenge';challenge.hidden=true;
  const challengeHint=document.createElement('p');challengeHint.textContent='在绿色水域收线，稳稳拉近鱼儿。';
  const track=document.createElement('div');track.className='fishing-view__challenge-track';track.setAttribute('aria-hidden','true');
  const target=document.createElement('span');target.className='fishing-view__challenge-target';
  const marker=document.createElement('span');marker.className='fishing-view__challenge-marker';track.append(target,marker);
  const challengeButton=document.createElement('button');challengeButton.type='button';challengeButton.textContent='收线';
  const relaxedButton=document.createElement('button');relaxedButton.type='button';relaxedButton.className='fishing-view__relaxed';relaxedButton.textContent='轻松收线';
  relaxedButton.setAttribute('aria-label','轻松收线，无需时机操作');
  const progress=document.createElement('div');progress.className='fishing-view__progress';progress.setAttribute('role','progressbar');progress.setAttribute('aria-label','收线进度');progress.setAttribute('aria-valuemin','0');progress.setAttribute('aria-valuemax','3');
  const progressFill=document.createElement('span');progress.append(progressFill);
  const challengeStatus=document.createElement('p');challengeStatus.setAttribute('role','status');challengeStatus.setAttribute('aria-live','polite');
  challenge.append(challengeHint,track,progress,challengeButton,relaxedButton,challengeStatus);
  const album=document.createElement('details');album.className='fishing-view__album';
  const summary=document.createElement('summary');summary.textContent='看看鱼篓与放生记录';album.append(summary);
  const albumNote=document.createElement('p');albumNote.textContent='可以选择把鱼送回池塘；放生不会产生奖励。';album.append(albumNote);
  const weatherHint=document.createElement('p');weatherHint.className='fishing-view__weather';album.append(weatherHint);
  const collection=document.createElement('p');collection.className='fishing-view__collection';album.append(collection);
  const rows=new Map();for(const [id,info] of Object.entries(FISH)){const row=document.createElement('div');row.className='fishing-view__fish-row';const label=document.createElement('span');const badge=document.createElement('span');badge.className='fishing-view__fish-badge';const release=document.createElement('button');release.type='button';release.textContent='放生';release.setAttribute('aria-label',`放生一条${info.name}`);release.addEventListener('click',()=>onRelease?.(id));row.append(label,badge,release);album.append(row);rows.set(id,{label,badge,release})}
  body.append(eyebrow, status, controls, challenge, cancel, album);
  element.append(scene, body);

  let phase = 'idle', challengeActive=false, challengeStart=0, challengePosition=0, difficulty=1, challengeProgress=0, animationId=0, lastCatchAt=-Infinity;
  function stopChallenge(){challengeActive=false;challenge.hidden=true;if(animationId)cancelAnimationFrame(animationId);animationId=0;}
  function updateProgress(){progress.setAttribute('aria-valuenow',String(challengeProgress));progressFill.style.width=`${challengeProgress/3*100}%`;}
  function animateChallenge(now){
    if(!challengeActive||!element.isConnected){animationId=0;return;}
    challengePosition=(Math.sin((now-challengeStart)/(650-difficulty*90))+1)/2;
    marker.style.left=`${challengePosition*100}%`;
    animationId=requestAnimationFrame(animateChallenge);
  }
  action.addEventListener('click', () => {
    if (phase === 'ready' && !challengeActive) {
      challengeActive=true;challengeStart=performance.now();challengePosition=.5;challengeProgress=0;lastCatchAt=-Infinity;updateProgress();challenge.hidden=false;challengeStatus.textContent='稳稳收线 0 / 3';
      const halfWidth=(.38-difficulty*.05)/2;target.style.left=`${(0.5-halfWidth)*100}%`;target.style.width=`${halfWidth*200}%`;
      action.disabled=true;animationId=requestAnimationFrame(animateChallenge);
    }
    else if (phase === 'idle' || phase === 'caught' || phase === 'missed') onCast?.();
  });
  challengeButton.addEventListener('click',()=>{
    if(!challengeActive||phase!=='ready')return;
    if(performance.now()-lastCatchAt<350)return;
    lastCatchAt=performance.now();
    const halfWidth=(.38-difficulty*.05)/2;
    if(challengePosition>=.5-halfWidth&&challengePosition<=.5+halfWidth){
      challengeProgress++;updateProgress();
      if(challengeProgress>=3){stopChallenge();onReel?.();}
      else challengeStatus.textContent=`鱼儿靠近了一些 · 稳稳收线 ${challengeProgress} / 3`;
    }else challengeStatus.textContent=`线有点松，再试一次 · 稳稳收线 ${challengeProgress} / 3`;
  });
  relaxedButton.addEventListener('click',()=>{if(challengeActive&&phase==='ready'){stopChallenge();onReel?.()}});

  function render(state = {}) {
    phase = state.phase || 'idle';
    difficulty=FISH[state.pendingFish]?.difficulty||1;
    if(phase!=='ready')stopChallenge();
    element.dataset.phase = phase;
    catchArt.hidden = phase !== 'caught';
    const copy = {
      idle: ['找一处安静的水边', '抛下鱼线，等一份小惊喜。', '抛竿'],
      waiting: ['鱼线已入水', '静静等一等，鱼儿来了会提醒你。', '等待鱼儿'],
      ready: ['鱼儿咬钩了！', '准备好后试着收线。', '开始收线'],
      caught: [state.catchName ? `钓到了${state.catchName}！` : '收获了一条鱼！', '小小的池塘，也藏着惊喜。', '再抛一竿'],
      missed: ['鱼儿游走了', '别着急，下一次再试试看。', '再抛一竿'],
    }[phase] || ['池畔时光', '', '抛竿'];
    if (title.textContent !== copy[0]) title.textContent = copy[0];
    const detail = state.message || copy[1];
    if (description.textContent !== detail) description.textContent = detail;
    if (action.textContent !== copy[2]) action.textContent = copy[2];
    action.disabled = phase === 'waiting' || challengeActive || Boolean(state.disabled);
    challengeButton.disabled=Boolean(state.disabled);
    relaxedButton.disabled=Boolean(state.disabled);
    cancel.hidden = typeof onCancel !== 'function' || (phase !== 'waiting' && phase !== 'ready');
    cancel.disabled = Boolean(state.disabled);
    const seenFish=new Set();for(const [id,row] of rows){const count=state.inventory?.[id]??0,released=state.released?.[id]??0,seen=count>0||released>0;if(seen)seenFish.add(id);row.label.textContent=seen?`${FISH[id].name} · 鱼篓 ${count} · 已放生 ${released}`:'尚未发现的鱼';row.badge.textContent=seen?'已遇见':'待发现';row.release.setAttribute('aria-label',seen?`放生一条${FISH[id].name}`:'尚未发现，不能放生');row.release.disabled=Boolean(state.disabled)||count<1||typeof onRelease!=='function'}
    collection.textContent=`池塘图鉴 · 已遇见 ${seenFish.size} / ${rows.size} 种`;
    const season=state.season||'spring',weather=state.weather||'clear',odds=fishingOdds(weather,season),seasonName={spring:'春',summer:'夏',autumn:'秋',winter:'冬'}[season];scene.dataset.season=season;
    weatherHint.textContent=`${seasonName}季${weather==='rain'?'小雨天':'晴天'} · 下次抛竿：${Object.entries(odds).map(([id,chance])=>`${seenFish.has(id)?FISH[id].name:'未发现的鱼'} ${chance}%`).join(' · ')}。`;
  }
  render();
  return {element, render};
}
