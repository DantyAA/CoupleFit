import {KITCHEN_RECIPES,KITCHEN_STAGES,KITCHEN_PROCESS_STEPS} from './cooperative-kitchen.mjs';
import {KITCHEN_STATIONS} from './interior-kitchen-stations.mjs';
import {getInteriorSurfaceSlots} from './interior-decorations.mjs';
import {createKitchenIcon} from './cooperative-kitchen-art.mjs';
import './cooperative-kitchen-controls.css';

const element=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text)e.textContent=text;return e;};
const messages={HANDS_FULL:'先放下手中的食材。',OCCUPIED:'这里已经放着物品。',BUSY:'这道工序还在进行。',WRONG_STAGE:'食材阶段不符合，请按清洗、切配、烹煮、装盘的顺序操作。',EMPTY_STATION:'工作台上没有可拿取的食材。',HAND_OCCUPIED:'先放下手中的食材。',STATION_OCCUPIED:'工作台上已经有物品。',TOO_FAR:'请先走近工作台。',JOB_RUNNING:'这道工序还在进行。',INSUFFICIENT_INGREDIENTS:'胡萝卜不足，先去农场收获。',REVISION_CONFLICT:'厨房已经变化，已重新读取。',TABLE_OCCUPIED:'这个位置已经有物品。'};

/** Contextual controls only. All food, timers and inventory changes belong to
 * the caller's locked farm transaction; this view never writes storage. */
export function mountKitchenControls({scene,load,onAction}={}){
 if(!scene?.events||typeof load!=='function'||typeof onAction!=='function')throw TypeError('Kitchen scene and transaction callbacks required');
 const root=element('section','cooperative-kitchen-panel');root.hidden=true;root.setAttribute('aria-label','厨房操作');root.dataset.kitchenPanel='';
 const hand=element('section','cooperative-kitchen-hand');hand.hidden=true;hand.setAttribute('aria-label','手持食材');
 const title=element('header',''),heading=element('strong','','厨房'),close=element('button','','收起');close.type='button';close.setAttribute('aria-label','收起厨房操作');title.append(heading,close);
 const content=element('div','cooperative-kitchen-content'),feedback=element('p','cooperative-kitchen-feedback');feedback.setAttribute('role','status');feedback.setAttribute('aria-live','polite');root.append(title,content,feedback);document.body.append(hand,root);
 let view=null,activeId=null,busy=false,closed=false,generation=0,selectedSlot=0,readOnly=true;
 const held=()=>view?.kitchen?.items.find(i=>i.location.type==='hand'&&i.location.actorId===view.actorId);
 const say=text=>{feedback.textContent=text;feedback.hidden=!text;};
 const button=(label,command,disabled=false)=>{const b=element('button','',label);b.type='button';b.disabled=busy||readOnly||disabled;b.onclick=()=>perform(command);return b;};
 function renderHand(){
  hand.replaceChildren();const item=held();hand.hidden=!item;if(!item)return;
  hand.append(createKitchenIcon(`food_${item.stage}`,{size:30}),element('span','',`手持 · ${KITCHEN_STAGES[item.stage]}`));
  if(item.stage==='raw')hand.append(button('收回食材',{action:'returnIngredients'}));
  if(item.stage==='plated')hand.append(button('收入背包',{action:'storeDish'}));
 }
 function positionHand(){hand.style.bottom=root.hidden?'12px':`${root.getBoundingClientRect().height+28}px`;}
 function render(){
  if(closed)return;renderHand();const furniture=view?.room.furniture.find(f=>f.id===activeId);
  if(!furniture||!scene.canInteractWithFurniture(activeId)){root.hidden=true;activeId=null;positionHand();return;}
  const kitchen=view.kitchen,items=kitchen?.items??[],myHand=held();root.hidden=false;root.setAttribute('aria-busy',String(busy));content.replaceChildren();
  if(furniture.kind==='table'){
   heading.textContent='把料理端上桌';
   const slots=element('div','cooperative-kitchen-slots');
   const positions=getInteriorSurfaceSlots(furniture).sort((a,b)=>a.y-b.y||a.x-b.x);
   positions.forEach(({slot},index)=>{const item=items.find(i=>i.location.type==='table'&&i.location.furnitureId===activeId&&i.location.slot===slot),decoration=(view.room.surfaceItems??[]).some(i=>i.furnitureId===activeId&&i.slot===slot);const b=element('button','');b.type='button';b.setAttribute('aria-pressed',String(selectedSlot===slot));b.dataset.kitchenSlot=String(slot);b.disabled=busy;
    if(item)b.append(createKitchenIcon('food_plated',{size:34}));b.append(element('span','',['左上','右上','左下','右下'][index]),element('small','',item?'胡萝卜汤':decoration?'摆着小物':'空位'));b.onclick=()=>{selectedSlot=slot;render();};slots.append(b);});
   const food=items.find(i=>i.location.type==='table'&&i.location.furnitureId===activeId&&i.location.slot===selectedSlot),decorated=(view.room.surfaceItems??[]).some(i=>i.furnitureId===activeId&&i.slot===selectedSlot);
   content.append(slots,button('端上桌',{action:'serve',furnitureId:activeId,slot:selectedSlot},myHand?.stage!=='plated'||!!food||decorated),button('端回手中',{action:'takeServed',furnitureId:activeId,slot:selectedSlot},!food||!!myHand));
  }else{
   heading.textContent=KITCHEN_STATIONS[furniture.kind]?.name??'厨房工作台';
   const item=items.find(i=>i.location.type==='station'&&i.location.furnitureId===activeId),job=kitchen?.jobs.find(j=>j.stationId===activeId),step=KITCHEN_PROCESS_STEPS[furniture.kind];
   const status=element('div','cooperative-kitchen-station');status.append(createKitchenIcon(furniture.kind,{size:52}));
   if(item)status.append(createKitchenIcon(`food_${item.stage}`,{size:36}),element('span','',KITCHEN_STAGES[item.stage]));else status.append(element('span','','工作台空着，可以放入食材。'));content.append(status);
   if(job){const progress=element('progress','');progress.max=step.durationMs;progress.value=step.durationMs-job.remainingMs;progress.setAttribute('aria-label',`${step.label}进度`);content.append(element('p','',`${step.label}中 · 还需 ${Math.ceil(job.remainingMs/1000)} 秒`),progress);}
   const actions=element('div','cooperative-kitchen-actions');actions.append(button('放到工作台',{action:'put',furnitureId:activeId},!myHand||!!item),button('拿到手中',{action:'take',furnitureId:activeId},!item||!!myHand||!!job));
   if(step)actions.append(button(`开始${step.label}`,{action:'start',furnitureId:activeId},!item||item.stage!==step.input||!!job));content.append(actions);
   if(!myHand)content.append(button(`取 ${KITCHEN_RECIPES.carrot_soup.amount} 根胡萝卜`,{action:'takeIngredients',recipe:'carrot_soup'},view.inventory.carrot<KITCHEN_RECIPES.carrot_soup.amount));
   const hint=element('small','cooperative-kitchen-hint');hint.textContent='清洗 → 切配 → 烹煮 → 装盘。可在空工作台暂存，再交给另一位成员处理。当前场景仍是本机游玩。';content.append(hint);
  }
  positionHand();
 }
 async function refresh(next){
  const token=generation;try{next=next??await load();if(closed||token!==generation)return;view=next;readOnly=false;scene.renderKitchen?.(view);render();}catch(e){if(closed||token!==generation)return;readOnly=true;say(e.message||'厨房暂时无法读取。');render();}
 }
 async function perform(command){
  if(closed||busy||readOnly||!view)return;const token=generation,expected={farmRevision:view.farmRevision,kitchenRevision:view.kitchenRevision};busy=true;say('');render();
  try{const next=await onAction(command,expected);if(closed||token!==generation)return;await refresh(next);if(command.action==='start')scene.events.emit('interior-kitchen-feedback',{furnitureId:command.furnitureId});say(command.action==='storeDish'?'料理已收入背包。':command.action==='returnIngredients'?'原料已放回背包。':'操作已保存。');}
  catch(e){if(!closed&&token===generation){await refresh();say(messages[e.code]||e.message||'操作未保存，请重试。');}}
  finally{busy=false;if(!closed)render();}
 }
 function dismiss(){activeId=null;root.hidden=true;positionHand();}
 function interact({item}={}){
  if(closed||!item||!view||!scene.canInteractWithFurniture(item.id))return;
  if(item.kind==='table'&&!view.kitchen?.items.some(i=>i.location.type==='table'&&i.location.furnitureId===item.id)&&held()?.stage!=='plated')return;
  activeId=item.id;selectedSlot=0;scene.events.emit('interior-furniture-dismiss');say('');render();
 }
 function roomChanged(){refresh();}
 function stateChanged(next){if(closed||!next)return;view=next;readOnly=false;render();}
 function invalidate(){generation++;dismiss();}
 const visibility=()=>{if(document.hidden)invalidate();};close.onclick=dismiss;
 scene.events.on('interior-kitchen-interact',interact);scene.events.on('interior-kitchen-dismiss',dismiss);scene.events.on('interior-kitchen-state',stateChanged);scene.events.on('interior-render',roomChanged);window.addEventListener('blur',invalidate);document.addEventListener('visibilitychange',visibility);
 refresh();
 return Object.freeze({refresh,close(){if(closed)return;closed=true;generation++;root.remove();hand.remove();scene.events.off('interior-kitchen-interact',interact);scene.events.off('interior-kitchen-dismiss',dismiss);scene.events.off('interior-kitchen-state',stateChanged);scene.events.off('interior-render',roomChanged);window.removeEventListener('blur',invalidate);document.removeEventListener('visibilitychange',visibility);}});
}
