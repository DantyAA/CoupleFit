import {getPetGardenActivities, getPetFarmGifts} from './pet-adventures.mjs';
import {COOKING_RECIPES} from './farm-calendar-store.mjs';
import {createKitchenIcon,KITCHEN_ATLAS_URL,KITCHEN_ART_FRAMES} from './cooperative-kitchen-art.mjs';
import {CROPS} from './overworld-systems.mjs';
import {ISLAND_MEMORIES_KEY,ISLAND_MEMORY_EVENTS_KEY,MEMORIES,availableMemories} from './island-memories.mjs';
import {createPetOutingPreference,PET_OUTING_DESTINATIONS,PET_OUTING_PREFERENCE_KEY} from './pet-outing-preference.mjs';
import {createPetPortrait,readPetPortraitFrame} from './pet-portrait.mjs';
import {createPetSound} from './pet-sound.mjs';
import {enablePetStroke} from './pet-stroke.mjs';
import {createAccountGrowthView} from './pet-account-growth-view.mjs';
import {createFarmWishView} from './pet-farm-wish.mjs';
import pondArt from '../assets/2d/farm-pond.webp';
import cottageArt from '../assets/2d/cottage.webp';
import seedlingArt from '../assets/2d/seedling.webp';
import carrotArt from '../assets/2d/inventory-carrot.webp';
import strawberryArt from '../assets/2d/inventory-strawberry.webp';
import pumpkinArt from '../assets/2d/inventory-pumpkin.webp';
import soupArt from '../assets/2d/inventory-carrot-soup.webp';
import jamArt from '../assets/2d/inventory-strawberry-jam.webp';
import catPortraitArt from '../assets/2d/silver-cat.png';
import originalCatSheet from '../assets/2d/silver-cat-blink.webp';
import tailSwishArt from '../assets/2d/silver-cat-tail-swish.webp';
import foodBowlArt from '../assets/2d/pet-food-bowl.webp';

const ACTIVITY_ART={'pond-walk':pondArt,'kitchen-walk':cottageArt,'garden-walk':seedlingArt,'farm-gift':carrotArt};
const VISIT_LABELS={'pond-walk':'一起去池塘','kitchen-walk':'一起去厨房','garden-walk':'一起去菜园','water-time':'去看待浇水作物','harvest-time':'去看成熟作物'};
const OUTING_NAMES={'pond-walk':'池塘','kitchen-walk':'厨房','garden-walk':'菜园'};
const GIFT_ART={carrot:carrotArt,strawberry:strawberryArt,pumpkin:pumpkinArt,carrot_soup:soupArt,strawberry_jam:jamArt};
const PLATED_SOUP_ART=Object.freeze({url:KITCHEN_ATLAS_URL,frame:KITCHEN_ART_FRAMES.food_plated});
const CARE_WELCOME={
  pet:'团团还记得上次的温柔抚摸。',
  feed:'上次的陪伴里，团团吃了几口。',
  play:'上次的陪伴里，团团玩了一会儿。',
  gift:'上次的陪伴，留下了一份农场礼物。'
};
const ROOM_INVENTORY_ITEMS = Object.values(CROPS).flatMap(({seed,produce})=>[seed,produce]);
const ROOM_DISHES = Object.keys(COOKING_RECIPES);
const isRecord = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const hasFields = (value,fields) => isRecord(value) && Object.keys(value).length === fields.length &&
  fields.every(field => Object.hasOwn(value,field));
const isCount = value => Number.isSafeInteger(value) && value >= 0;
const hasCounts = (value,fields) => hasFields(value,fields) && fields.every(field=>isCount(value[field]));

function copyRoomSnapshot(snapshot) {
  // Accept the farm host's view projection only, and detach queued data from the caller.
  if(!hasFields(snapshot,['schemaVersion','revision','inventory','dishes','plots','pet']) ||
      snapshot.schemaVersion!==1 || !isCount(snapshot.revision) || !hasCounts(snapshot.inventory,ROOM_INVENTORY_ITEMS) ||
      !hasCounts(snapshot.dishes,ROOM_DISHES) || !isRecord(snapshot.plots)) return null;
  const {pet,plots}=snapshot;
  if(!hasFields(pet,['affection','interactions','lastAction']) || !isCount(pet.affection) || pet.affection>100 ||
      !isCount(pet.interactions) || (pet.lastAction!==null &&
      (typeof pet.lastAction!=='string' || !Object.hasOwn(CARE_WELCOME,pet.lastAction)))) return null;
  const entries=Object.entries(plots);
  if(entries.length>1000 || !entries.every(([id,plot]) =>
    /^[a-zA-Z0-9_-]{1,40}$/.test(id) && !['__proto__','constructor','prototype'].includes(id) &&
    hasFields(plot,['crop','watered','wateredToday']) && typeof plot.crop==='string' && Object.hasOwn(CROPS,plot.crop) &&
    isCount(plot.watered) && plot.watered<=CROPS[plot.crop].waters && typeof plot.wateredToday==='boolean'
  )) return null;
  return {...snapshot,inventory:{...snapshot.inventory},dishes:{...snapshot.dishes},pet:{...pet},
    plots:Object.fromEntries(entries.map(([id,plot])=>[id,{...plot}]))};
}

function roomWelcome(pet){
  if(pet?.interactions>0&&Object.hasOwn(CARE_WELCOME,pet.lastAction))return CARE_WELCOME[pet.lastAction];
  return '来陪团团待一会儿吧。';
}

/** A local care view; the caller owns persistence and action results. */
export function openPetRoom({catUrl, catSheetUrl, state, healthCatView, healthPetSource, memoryJournal, onAction, onVisitPlot, onClose}={}) {
  const opener = document.activeElement;
  let currentState = state;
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
  const portrait = document.createElement('button'); portrait.type='button';portrait.className = 'pet-room-portrait';portrait.setAttribute('aria-label','抚摸团团');
  let catSprite=null;
  let tailSwishReady=false;
  if (catSheetUrl) {
    const sprite = document.createElement('div');sprite.className='pet-room-cat-sprite';
    sprite.setAttribute('role','img');sprite.setAttribute('aria-label','银渐层团团的近景');
    sprite.style.setProperty('--pet-room-cat-sheet',`url(${JSON.stringify(catSheetUrl)})`);
    portrait.append(sprite);catSprite=sprite;
    if(catSheetUrl===originalCatSheet){
      const swish=new Image();
      swish.onload=()=>{tailSwishReady=true;};
      swish.src=tailSwishArt;
    }
  } else {
    const image = document.createElement('img'); image.src = catUrl || catPortraitArt; image.alt = '团团的近景'; image.decoding = 'async';
    image.draggable = false;
    portrait.append(image);
  }
  const placedGift = document.createElement('span');
  placedGift.className = 'pet-room-placed-gift';
  placedGift.setAttribute('aria-hidden','true');
  placedGift.hidden = true;
  portrait.append(placedGift);
  const portraitStage = document.createElement('div');
  portraitStage.className = 'pet-room-portrait-stage';
  const playBall = document.createElement('button');
  playBall.type = 'button';
  playBall.className = 'pet-room-play-ball';
  playBall.setAttribute('aria-label','拨动小布球');
  playBall.hidden = true;
  const foodBowl = document.createElement('img');
  foodBowl.className = 'pet-room-food-bowl';
  foodBowl.src = foodBowlArt;
  foodBowl.alt = '';
  foodBowl.draggable = false;
  foodBowl.hidden = true;
  portraitStage.append(portrait,playBall,foodBowl);
  const reducePlayMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let placedGiftArt = null;
  const photo = createPetPortrait({catUrl:catUrl || catPortraitArt,catSheetUrl,
    getCatFrame:()=>readPetPortraitFrame(catSprite),getGiftArt:()=>placedGiftArt,
    getBowlArt:()=>foodBowl.hidden?null:foodBowlArt});
  const purr = createPetSound();
  photo.firstElementChild.after(purr.button);
  photo.append(purr.status);
  const description = document.createElement('p'); description.className = 'pet-room-description';
  const fallbackWelcome=roomWelcome(state.pet);
  const welcomeText=document.createTextNode(fallbackWelcome);
  const welcomeMemory=document.createElement('button');welcomeMemory.type='button';welcomeMemory.className='pet-room-photo-button';
  welcomeMemory.textContent='翻看手记';welcomeMemory.hidden=true;
  description.append(welcomeText,' ',welcomeMemory);
  const strokeHint = document.createElement('p');strokeHint.className='pet-room-stroke-hint';strokeHint.id='pet-room-stroke-hint';
  strokeHint.textContent='也可以在团团身上横滑，轻轻抚摸。';
  portrait.setAttribute('aria-describedby',strokeHint.id);
  const bond=document.createElement('section');bond.className='pet-room-bond';bond.setAttribute('aria-label','团团的陪伴记录');
  const bondText=document.createElement('p');bondText.className='pet-room-bond-text';
  const bondMeter=document.createElement('meter');bondMeter.min=0;bondMeter.max=100;bondMeter.setAttribute('aria-label','团团的亲密度');
  const bondNote=document.createElement('small');bondNote.textContent='慢慢陪伴即可，不来时也不会扣除。';bond.append(bondText,bondMeter,bondNote);
  function renderBond(current){bondText.textContent=`亲密 ${current.pet.affection} / 100 · 相伴 ${current.pet.interactions} 次`;bondMeter.value=current.pet.affection}
  renderBond(state);
  const feedback = document.createElement('p'); feedback.className='pet-room-feedback'; feedback.setAttribute('role','status'); feedback.setAttribute('aria-live','polite');
  const buttons = document.createElement('div'); buttons.className = 'pet-room-actions';
  const pat = document.createElement('button'); pat.type='button'; pat.className='pet-room-action'; pat.textContent='轻轻摸摸';
  const feed = document.createElement('button'); feed.type='button'; feed.className='pet-room-action pet-room-action-secondary'; feed.textContent='喂一点点';
  const play = document.createElement('button'); play.type='button'; play.className='pet-room-action pet-room-action-secondary'; play.textContent='陪团团玩';
  const gift = document.createElement('button'); gift.type='button'; gift.className='pet-room-action pet-room-action-secondary'; gift.textContent='送收获礼物';
  buttons.append(pat,feed,play,gift);
  const giftLabel=document.createElement('label');giftLabel.className='pet-room-gift-label';giftLabel.textContent='选择农场礼物';
  const giftSelect=document.createElement('select');giftSelect.setAttribute('aria-label','选择农场礼物');giftSelect.setAttribute('aria-describedby','pet-room-gift-details');giftLabel.append(giftSelect);
  const giftPreview=document.createElement('p');giftPreview.className='pet-room-gift-preview';
  const giftArt=document.createElement('img');giftArt.alt='';giftArt.hidden=true;
  const giftHint=document.createElement('span');giftHint.id='pet-room-gift-details';
  giftPreview.append(giftArt,giftHint);
  let availableGifts=[];
  const selectedGift=()=>availableGifts.find(item=>item.id===giftSelect.value);
  function updateGiftHint(){
    const item=selectedGift();
    const art=item&&GIFT_ART[item.id];
    if(art)giftArt.src=art;
    giftArt.hidden=!art;
    giftHint.textContent=item
      ? `${item.name} · 背包有 ${item.count} 份。本次${item.kind==='picnic'?'准备野餐':'布置礼物'}会使用 1 份。`
      : '选一份农场收获布置小屋，或带一份料理去野餐。';
    gift.disabled=!item;
  }
  function renderGiftChoices(current){
    availableGifts=getPetFarmGifts(current);
    const previous=giftSelect.value;giftSelect.replaceChildren();
    const placeholder=document.createElement('option');placeholder.value='';placeholder.textContent='请选择一份农场礼物';giftSelect.append(placeholder);
    for(const item of availableGifts){
      const option=document.createElement('option');
      option.value=item.id;
      option.textContent=item.kind==='picnic'?`${item.name} · 野餐 ${item.count} 份`:`${item.name} · ${item.count} 个`;
      giftSelect.append(option);
    }
    if(giftSelect.options.length===1)placeholder.textContent='暂时没有可送的收获';
    giftSelect.value=Array.from(giftSelect.options).some(option=>option.value===previous)?previous:'';
    updateGiftHint();
  }
  giftSelect.addEventListener('change',updateGiftHint);
  renderGiftChoices(state);

  const growth=document.createElement('section');growth.className='pet-room-growth';growth.setAttribute('aria-label','健康手帐的猫咪成长');
  const growthTitle=document.createElement('h3');growthTitle.textContent='健康手帐的猫咪成长';
  const growthStatus=document.createElement('p');growthStatus.setAttribute('role','status');
  const growthToggle=document.createElement('button');growthToggle.type='button';growthToggle.className='pet-room-visit';
  const growthLink=document.createElement('a');growthLink.className='pet-room-growth-link';growthLink.href='../index.html';growthLink.textContent='打开健康手帐';growthLink.hidden=true;
  const growthNote=document.createElement('small');growthNote.textContent='仅在本机显示手帐小猫的名字和经验。';growth.append(growthTitle,growthStatus,growthToggle,growthLink,growthNote);
  let growthEnabled=false;
  function renderGrowth(){growthLink.hidden=true;try{
    if(!healthCatView)throw Error('本机成长资料暂时不可用。');
    const {enabled,profile}=healthCatView.read();growthEnabled=enabled;
    growthStatus.textContent=enabled?(profile?`${profile.name} · Lv.${profile.level} · 经验 ${profile.xp}`:'手帐中暂时没有可显示的小猫。'):'选择显示后，才会读取本机手帐的小猫资料。';
    growthToggle.textContent=enabled?'隐藏手帐成长':'显示手帐成长';growthToggle.disabled=false;
   }catch(error){growthStatus.textContent=error.message||'本机成长资料暂时不可用。';growthEnabled=false;try{growthEnabled=healthCatView?.readEnabled()===true}catch{}growthToggle.textContent=growthEnabled?'隐藏手帐成长':'显示手帐成长';growthToggle.disabled=!growthEnabled}}
  growthToggle.addEventListener('click',()=>{try{healthCatView.setEnabled(!growthEnabled);renderGrowth()}catch(error){
    growthStatus.textContent=error.message||'设置未保存。';
    growthLink.hidden=error.code!=='MISSING_CAT';
  }});
  renderGrowth();
  const accountGrowth=healthPetSource?createAccountGrowthView(healthPetSource):null;
  const note = document.createElement('p'); note.className='pet-room-note'; note.textContent='基础照护免费 · 健康积分尚未接通';
  const activities = document.createElement('section'); activities.className='pet-room-activities';
  activities.setAttribute('aria-label','农场陪伴提示');
  const outingPreferenceLabel=document.createElement('label');outingPreferenceLabel.className='pet-room-outing-preference';
  outingPreferenceLabel.textContent='下次想先去哪儿';
  const outingPreferenceSelect=document.createElement('select');outingPreferenceSelect.setAttribute('aria-describedby','pet-outing-preference-status');
  for(const id of ['',...PET_OUTING_DESTINATIONS]){
    const option=document.createElement('option');option.value=id;option.textContent=OUTING_NAMES[id]||'不设偏好';
    outingPreferenceSelect.append(option);
  }
  outingPreferenceLabel.append(outingPreferenceSelect);
  const outingPreferenceStatus=document.createElement('p');outingPreferenceStatus.id='pet-outing-preference-status';outingPreferenceStatus.setAttribute('role','status');
  let outingPreference;
  try{outingPreference=createPetOutingPreference()}catch{/* Optional device preference. */}
  let confirmedOuting='';
  function refreshOutingPreference(){
    let storedOuting;
    try{storedOuting=outingPreference?.read()}catch{/* Keep the last confirmed choice visible. */}
    const readable=storedOuting!==undefined;
    if(readable)confirmedOuting=storedOuting;
    outingPreferenceSelect.value=confirmedOuting;
    outingPreferenceSelect.disabled=!readable;
    outingPreferenceStatus.textContent=readable?'':'暂时无法读取本机出游偏好。';
  }
  refreshOutingPreference();
  const outingAtOpen=confirmedOuting;
  outingPreferenceSelect.addEventListener('change',()=>{
    try{
      outingPreference.write(outingPreferenceSelect.value);
      confirmedOuting=outingPreferenceSelect.value;
      outingPreferenceStatus.textContent=confirmedOuting?'已记下。下次打开时，可前往的偏好地点会排在最前面。':'已清除出游偏好。';
    }catch{
      refreshOutingPreference();
      outingPreferenceStatus.textContent='这次没能在本机保存出游偏好。';
    }
  });
  function onRoomStorage(event){
    if(event.key===null||event.key==='cf-love-pet-v2'||event.key==='couplefit-health-cat-view-v1')renderGrowth();
    if(event.key===null||event.key===PET_OUTING_PREFERENCE_KEY)refreshOutingPreference();
    if(event.key===null||event.key===ISLAND_MEMORIES_KEY||event.key===ISLAND_MEMORY_EVENTS_KEY)refreshJournal();
  }
  function onRoomFocus(){renderGrowth();refreshOutingPreference();refreshJournal()}
  function onRoomVisibility(){if(!document.hidden)onRoomFocus()}
  window.addEventListener('storage',onRoomStorage);window.addEventListener('focus',onRoomFocus);
  document.addEventListener('visibilitychange',onRoomVisibility);
  function startVisit(id,status=feedback){
    if(busy||closed)return;
    try{
      if(onVisitPlot(id)!==false)dismiss();
      else status.textContent='暂时无法前往目的地。';
    }catch(error){
      status.textContent=error.message||'暂时无法前往目的地。';
    }
  }
  function activityRow(item){
    const row=document.createElement('article');row.className='pet-room-activity';
    const art=document.createElement('img');art.className='pet-room-activity-art';art.src=ACTIVITY_ART[item.id];art.alt='';art.decoding='async';
    const content=document.createElement('div');content.className='pet-room-activity-content';
    const label=document.createElement('strong');label.textContent=item.title;
    const hint=document.createElement('span');hint.textContent=item.hint;
    content.append(label,hint);row.append(art,content);
    return {row,content};
  }
  function renderActivities(current) {
    activities.replaceChildren();
    const heading=document.createElement('h3');heading.textContent='和团团的农场时光';activities.append(heading);
    const byId=Object.fromEntries(getPetGardenActivities(current).activities.map(item=>[item.id,item]));
    const giftActivity=byId['farm-gift'];
    if(giftActivity.available){
      const {row,content}=activityRow({...giftActivity,hint:'每次送出一份礼物，亲密度最多增加 2 点。'});
      row.classList.add('pet-room-activity--suggested');
      const choose=document.createElement('button');choose.type='button';choose.className='pet-room-visit';choose.textContent='选择一份礼物';
      choose.addEventListener('click',()=>{
        const reduceMotion=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        giftSelect.scrollIntoView({block:'center',behavior:reduceMotion?'instant':'smooth'});
        giftSelect.focus({preventScroll:true});
      });
      content.append(choose);activities.append(row);
    }

    const outings=document.createElement('section');outings.className='pet-room-outings';outings.setAttribute('aria-label','和团团一起出门');
    const outingTitle=document.createElement('h4');outingTitle.textContent='和团团一起出门';outings.append(outingTitle);
    const destinations=byId[outingAtOpen]?.available
      ? [outingAtOpen,...PET_OUTING_DESTINATIONS.filter(id=>id!==outingAtOpen)]
      : PET_OUTING_DESTINATIONS;
    for(const id of destinations){
      const item=byId[id];
      const {row,content}=activityRow(item);
      const routes=id==='garden-walk'?[item,byId['harvest-time'],byId['water-time']]:[item];
      for(const route of routes.slice(1).filter(route=>route.available)){
        const hint=document.createElement('span');hint.textContent=route.hint;content.append(hint);
      }
      if(typeof onVisitPlot==='function'&&routes.some(route=>route.available)){
        const actions=document.createElement('div');actions.className='pet-room-outing-actions';
        const status=document.createElement('span');status.className='pet-room-outing-status';status.setAttribute('role','status');
        for(const route of routes.filter(route=>route.available)){
          const visit=document.createElement('button');visit.type='button';visit.className='pet-room-visit';visit.textContent=VISIT_LABELS[route.id];
          visit.addEventListener('click',()=>startVisit(route.id,status));actions.append(visit);
        }
        content.append(actions,status);
      }
      outings.append(row);
    }
    if(typeof onVisitPlot==='function')outings.append(outingPreferenceLabel,outingPreferenceStatus);
    activities.append(outings);
    if(byId['shared-moment'].available){
      const moment=document.createElement('p');moment.textContent=byId['shared-moment'].hint;activities.append(moment);
    }
  }
  renderActivities(state);
  const journal=document.createElement('section');journal.className='pet-room-journal';journal.setAttribute('aria-label','小岛陪伴手记');
  journal.tabIndex=-1;
  const wish=memoryJournal?createFarmWishView({
    journal:memoryJournal,
    openJournal(){
      refreshJournal();
      journal.scrollIntoView({block:'start'});
      journal.focus({preventScroll:true});
    },
  }):null;
  let journalBusy=false, journalRefreshPending=false, welcomeArticle=null;
  function updateWelcome(article){
    welcomeArticle=article;
    const title=MEMORIES[article?.dataset.memory]?.title;
    welcomeText.textContent=title?`最近收进手记的是《${title}》。`:fallbackWelcome;
    if(title){
      welcomeMemory.setAttribute('aria-label',`查看手记：${title}`);
    }else if(document.activeElement===welcomeMemory){
      (portrait.disabled?close:portrait).focus({preventScroll:true});
    }
    welcomeMemory.hidden=!title;
  }
  welcomeMemory.onclick=()=>{
    const selected=welcomeArticle?.dataset.memory;
    refreshJournal();
    if(!welcomeArticle?.isConnected||welcomeArticle.dataset.memory!==selected)return;
    welcomeArticle.scrollIntoView({block:'center'});
    welcomeArticle.focus({preventScroll:true});
  };
  function refreshJournal(){
    if(!memoryJournal||closed)return;
    if(busy||journalBusy){
      journalRefreshPending=true;
      updateWelcome(null);
      return;
    }
    if(journal.contains(document.activeElement))journal.focus({preventScroll:true});
    renderJournal(currentState);
  }
  function renderJournal(current,message=''){
    journalRefreshPending=false;
    journal.replaceChildren();const heading=document.createElement('h3');heading.textContent='小岛陪伴手记';journal.append(heading);
    const status=document.createElement('p');status.setAttribute('role','status');status.textContent=message||'记录真实发生的瞬间，随时都可以回来看看。';journal.append(status);
    let latestArticle=null;
    try{if(!memoryJournal)throw Error('本机手记暂不可用。');const saved=memoryJournal.load(),available=availableMemories(current);for(const id of saved.observed)available[id]=true;
      for(const [id,item] of Object.entries(MEMORIES)){const card=document.createElement('article');card.dataset.memory=id;const title=document.createElement('strong');title.textContent=item.title;const text=document.createElement('p');const done=saved.saved.includes(id);text.textContent=done?item.story:item.hint;card.append(title,text);
        if(done&&id===saved.saved.at(-1)){
          card.tabIndex=-1;
          latestArticle=card;
        }
        if(!done){const button=document.createElement('button');button.type='button';button.textContent=available[id]?'保存这个瞬间':'尚未发生';button.disabled=!available[id]||journalBusy;button.setAttribute('aria-label',`保存这个瞬间：${item.title}`);button.onclick=async()=>{
          if(journalBusy||closed)return;
          journalBusy=true;
          if(journal.contains(document.activeElement))journal.focus({preventScroll:true});
          renderJournal(currentState,'正在保存…');
          let message;
          try{await memoryJournal.save(id,saved.revision);message='已收进本机手记。'}
          catch(error){message=error.message||'手记未保存。'}
          finally{
            journalBusy=false;
            if(!closed&&!flushRefresh(message))renderJournal(currentState,message);
          }
        };card.append(button)}
        if(!done&&!available[id]&&id==='first_hello'&&typeof onAction==='function'){
          const greet=document.createElement('button');greet.type='button';greet.className='pet-room-memory-guide';
          greet.textContent='摸摸团团';greet.disabled=journalBusy;
          greet.onclick=async()=>{
            if(busy||closed||journalBusy||pat.disabled)return;
            greet.disabled=true;
            await act('pet');
            if(closed)return;
            if(status.isConnected){
              status.textContent=feedback.textContent;
              greet.disabled=pat.disabled;
            }else{
              journal.querySelector('[data-memory="first_hello"] button')?.focus({preventScroll:true});
            }
          };
          card.append(greet);
        }
        if(!done&&!available[id]&&id==='harvest_day'&&typeof onVisitPlot==='function'&&getPetGardenActivities(current).garden.ready>0){
          const visit=document.createElement('button');visit.type='button';visit.className='pet-room-memory-guide';
          visit.textContent='去菜园找一份收获';visit.disabled=journalBusy;
          visit.onclick=()=>startVisit('harvest-time',status);
          card.append(visit);
        }
        journal.append(card);
      }
    }catch(error){latestArticle=null;status.textContent=error.message||'手记暂时无法读取。'}
    finally {updateWelcome(latestArticle);wish?.refresh();}
  }
  renderJournal(state);
  dialog.append(header,portraitStage,description,strokeHint,photo,bond,feedback,buttons,giftLabel,giftPreview,activities,journal,growth,note);
  if(wish)journal.before(wish.element);
  if(accountGrowth)growth.after(accountGrowth.element);
  shade.append(dialog); document.body.append(shade);
  let closed = false, busy = false;
  let pendingRefresh = null;
  const currentRevision = () => Number.isSafeInteger(currentState.revision)?currentState.revision:-1;

  function renderRoomState(snapshot,journalMessage){
    const active=document.activeElement;
    const activityFocused=activities.contains(active);
    const memory=journal.contains(active)?active.closest('article')?.dataset.memory:null;
    const label=(activityFocused||memory)?active.getAttribute('aria-label')||active.textContent:null;
    currentState=snapshot;
    renderBond(snapshot);
    renderActivities(snapshot);
    renderGiftChoices(snapshot);
    renderJournal(snapshot,journalMessage);

    if(active===gift&&gift.disabled&&!giftSelect.disabled){
      giftSelect.focus({preventScroll:true});
    }else if(activityFocused||memory){
      const scope=activityFocused?activities:journal.querySelector(`[data-memory="${memory}"]`);
      const buttons=[...(scope?.querySelectorAll('button:not(:disabled)')||[])];
      const matching=buttons.find(button=>(button.getAttribute('aria-label')||button.textContent)===label);
      const target=active.isConnected&&!active.disabled?active:matching||buttons[0]||(activityFocused?close:journal);
      if(document.activeElement!==target)target.focus({preventScroll:true});
    }
  }
  function applyRefresh(snapshot,journalMessage){
    try{
      renderRoomState(snapshot,journalMessage);
      return true;
    }catch{
      return false;
    }
  }
  function takePendingRefresh(result){
    if(journalBusy||!pendingRefresh)return result;
    const pending=pendingRefresh;
    pendingRefresh=null;
    const resultRevision=Number.isSafeInteger(result?.revision)?result.revision:-1;
    return pending.revision>Math.max(currentRevision(),resultRevision)?pending:result;
  }
  function flushRefresh(journalMessage){
    if(closed||busy||journalBusy)return false;
    const snapshot=takePendingRefresh();
    return snapshot?applyRefresh(snapshot,journalMessage):false;
  }

  // Reopen the room after replacing the farm with an earlier revision.
  function refresh(value){
    if(closed)return false;
    let snapshot;
    try{snapshot=copyRoomSnapshot(value)}catch{return false;}
    if(!snapshot||snapshot.revision<=Math.max(currentRevision(),pendingRefresh?.revision??-1))return false;
    if(!busy&&!journalBusy)return applyRefresh(snapshot);
    pendingRefresh=snapshot;
    return true;
  }

  function reactCat(reaction) {
    if (!catSprite) return;
    delete catSprite.dataset.reaction;
    catSprite.classList.toggle('pet-room-cat-with-tail',reaction==='play'&&tailSwishReady);
    void catSprite.offsetWidth;
    catSprite.dataset.reaction = reaction;
  }
  function stopBallRoll() {
    delete playBall.dataset.rolling;
  }
  function finishBallRoll(event) {
    if (event.animationName === 'pet-room-ball-roll') stopBallRoll();
  }
  function rollBall() {
    playBall.hidden = false;
    stopBallRoll();
    if (!reducePlayMotion.matches) {
      void playBall.offsetWidth;
      playBall.dataset.rolling = '';
    }
    reactCat('play');
  }
  playBall.onclick = () => {
    if (closed || busy || playBall.hidden || playBall.hasAttribute('data-rolling')) return;
    rollBall();
    feedback.textContent = '你拨了拨小布球。';
  };
  playBall.addEventListener('animationend',finishBallRoll);
  reducePlayMotion.addEventListener?.('change',stopBallRoll);
  function dismiss() {
    if (closed) return;
    pendingRefresh=null;
    playBall.onclick = null;
    playBall.removeEventListener('animationend',finishBallRoll);
    reducePlayMotion.removeEventListener?.('change',stopBallRoll);
    stopBallRoll();
    stopStroke();
    purr.close();
    closed = true; wish?.close(); accountGrowth?.close(); document.removeEventListener('keydown',onKeydown);window.removeEventListener('storage',onRoomStorage);window.removeEventListener('focus',onRoomFocus);document.removeEventListener('visibilitychange',onRoomVisibility);shade.remove();
    if (opener && typeof opener.focus === 'function' && opener.isConnected) opener.focus();
    if (typeof onClose === 'function') onClose();
  }
  function onKeydown(event) {
    if (event.key === 'Escape') { event.preventDefault(); dismiss(); return; }
    if (event.key !== 'Tab') return;
    const focusable = Array.from(dialog.querySelectorAll('button:not(:disabled),select:not(:disabled),summary,a[href]')).filter(element => element.getClientRects().length);
    if (!focusable.length) { event.preventDefault(); return; }
    const first = focusable[0], last = focusable[focusable.length-1];
    if (!dialog.contains(document.activeElement)) {
      event.preventDefault();
      (event.shiftKey ? last : first).focus();
      return;
    }
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  }
  async function act(kind) {
    if (busy || closed) return;
    if (typeof onAction !== 'function') { feedback.textContent='照护功能暂不可用。'; return; }
    const giftItem=kind==='gift'?selectedGift():undefined;
    if(kind==='gift'&&!giftItem){feedback.textContent='先去菜地收获，再选择一份礼物。';return}
    const picnic=giftItem?.kind==='picnic';
    const actionControl = document.activeElement;
    busy=true; portrait.disabled=true;pat.disabled=true; feed.disabled=true; play.disabled=true; gift.disabled=true;giftSelect.disabled=true;
    let refreshFailed=false;
    try {
      const nextState=await onAction(kind,giftItem?.id);
      if (!closed) {
        try {
          if (kind !== 'play') {
            if (document.activeElement === playBall) close.focus({preventScroll:true});
            playBall.hidden = true;
            stopBallRoll();
          }
          const snapshot=takePendingRefresh(nextState);
          if(snapshot&&(!Number.isSafeInteger(snapshot.revision)||snapshot.revision>=currentRevision())){
            renderRoomState(snapshot);
          }
          if(giftItem){
            const platedSoup=giftItem.id==='carrot_soup';
            const art=platedSoup?PLATED_SOUP_ART:GIFT_ART[giftItem.id];
            placedGift.style.backgroundImage=typeof art==='string'?`url(${JSON.stringify(art)})`:'';
            placedGift.replaceChildren();
            if(platedSoup)placedGift.append(createKitchenIcon('food_plated',{size:48}));
            placedGift.hidden=!art;
            placedGiftArt = art || null;
          }
          foodBowl.hidden = kind !== 'feed';
          if (kind === 'play') rollBall();
          else reactCat(picnic ? 'picnic' : kind);
          feedback.textContent = kind === 'pet' ? '团团收到了你的温柔抚摸。' : giftItem ? picnic?`准备了${giftItem.name}，记录了一次陪伴。`:`${giftItem.name}变成了一份陪伴礼物。` : kind === 'play' ? '你陪团团玩了一会儿。' : '团团低头吃了几口。';
        } catch(error) {
          refreshFailed=true;
          feedback.textContent='照护已保存，画面暂未更新。请关闭后重新打开查看。';
        }
      }
    } catch (error) {
      if (!closed) feedback.textContent = error.message || '这次照护没有保存成功，请稍后再试。';
    } finally {
      busy=false;
      if(!closed){
        portrait.disabled=refreshFailed;pat.disabled=refreshFailed;feed.disabled=refreshFailed;play.disabled=refreshFailed;giftSelect.disabled=refreshFailed;
        if(refreshFailed)gift.disabled=true;
        else updateGiftHint();
        if(!flushRefresh()&&journalRefreshPending)refreshJournal();
        if(!dialog.contains(document.activeElement)&&[portrait,pat,feed,play,gift].includes(actionControl)){
          let target = actionControl;
          if(target.disabled)target=target===gift&&!giftSelect.disabled?giftSelect:close;
          target.focus({preventScroll:true});
        }
      }
    }
  }
  close.addEventListener('click',dismiss);
  shade.addEventListener('click',event=>{if(event.target===shade)dismiss();});
  const stopStroke = enablePetStroke(portrait,()=>act('pet'),{strokeArea:catSprite || portrait});
  catSprite?.addEventListener('animationend', event => {
    if (event.animationName.startsWith('cat-care-')) delete catSprite.dataset.reaction;
  });
  pat.addEventListener('click',()=>act('pet')); feed.addEventListener('click',()=>act('feed'));
  play.addEventListener('click',()=>act('play'));
  gift.addEventListener('click',()=>act('gift'));
  document.addEventListener('keydown',onKeydown); close.focus();
  return Object.freeze({close:dismiss,refresh});
}
