/** Contextual planter controls; all inventory and growth belong to farm store. */
import {INDOOR_POT_SEED_CATALOG} from './indoor-pot-host.mjs';
import {CROPS} from './overworld-systems.mjs';
import './cooperative-kitchen-controls.css';
const el=(tag,text)=>{const e=document.createElement(tag);if(text)e.textContent=text;return e;};
export function mountIndoorPotControls({scene,load,onAction}={}){
 if(!scene?.events||typeof load!=='function'||typeof onAction!=='function')throw TypeError('Planter scene and transaction callbacks required');
 const panel=el('section');panel.className='cooperative-kitchen-panel';panel.dataset.indoorPotPanel='';panel.hidden=true;panel.setAttribute('aria-label','室内种植');
 const header=el('header'),title=el('strong','窗边的小花盆'),close=el('button','收起'),content=el('div'),status=el('p');content.className='cooperative-kitchen-content';status.className='cooperative-kitchen-feedback';status.setAttribute('role','status');close.type='button';header.append(title,close);panel.append(header,content,status);document.body.append(panel);
 let view=null,id=null,busy=false,disposed=false,valid=false,request=0;
 function dismiss(){id=null;panel.hidden=true;}
 function button(label,command,disabled=false){const b=el('button',label);b.type='button';b.disabled=busy||!valid||disabled;b.onclick=()=>perform(command);return b;}
 function render(){
  if(disposed)return;const furniture=view?.room?.furniture?.find(f=>f.id===id&&f.kind==='planter');
  if(!furniture||!scene.canInteractWithFurniture?.(id)){dismiss();return;}
  panel.hidden=false;panel.setAttribute('aria-busy',String(busy));content.replaceChildren();
  const pot=view.ledger?.pots?.[id],command=type=>({type,furnitureId:id});
  if(!pot){content.append(el('p','把已摆放的花盆整理成可种植的盆土。'),button('整理盆土',command('register')));return;}
  const crop=pot.soil?.crop,spec=crop&&INDOOR_POT_SEED_CATALOG[crop.seedId],name=spec?CROPS[spec.cropId].name:'作物';
  if(pot.bush){const age=Math.max(0,((view.ledger?.lastDay??0)-pot.bush.datePlanted));content.append(el('p',`盆栽茶树 · ${age<20?'生长中，20日龄成熟':'已成熟，每月22–28日产茶叶'} · 鲜茶叶 ${view.inventory?.teaLeaf??0}`),button('轻摇采茶',command('harvest')));return;}
  if(crop){content.append(el('p',`${name} · ${pot.soil.state===1?'盆土湿润':'盆土干燥'}`),button('浇水',command('water'),pot.soil.state===1),button('收获',command('harvest')));}
  else if(pot.bush||pot.heldObject)content.append(el('p','花盆里已有植物或等待收取的产物。'),button('收取',command('harvest')));
  else {content.append(el('p','室内盆栽不受季节限制。播种消耗背包种子，浇水后随游戏日成长。'));
   for(const [seed,s]of Object.entries(INDOOR_POT_SEED_CATALOG)){const n=view.inventory?.[seed]??0;content.append(button(`种${CROPS[s.cropId].name} · ${n}`,{...command('plant'),seedItemId:seed},n<1));}
   const seedlings=view.inventory?.teaSapling??0;content.append(button(`种茶苗 · ${seedlings}`,{...command('plant'),seedItemId:'teaSapling'},seedlings<1),button('购入茶苗 · 25经营币',command('buyTeaSapling')),el('small','茶树不需浇水；茶苗/茶叶临时沿用绿叶图示。'));
   content.append(button('湿润盆土',command('water'),pot.soil?.state===1));
  }
 }
 async function refresh(next){const token=++request;try{const fresh=next??await load();if(disposed||token!==request)return;view=fresh;valid=true;scene.renderIndoorPots?.(view);render();}catch(e){if(disposed||token!==request)return;valid=false;status.textContent=e.message||'室内种植暂时无法读取。';render();}}
 async function perform(command){if(disposed||busy||!valid||!view)return;busy=true;status.textContent='';render();try{const next=await onAction(command,{farmRevision:view.farmRevision,potRevision:view.potRevision,roomRevision:view.room.revision});if(disposed)return;await refresh(next);status.textContent='已保存。';scene.events.emit('interior-pot-feedback',{furnitureId:command.furnitureId,type:command.type});}catch(e){if(!disposed){await refresh();status.textContent=e.message||'操作未保存。';}}finally{busy=false;render();}}
 async function interact({item}={}){if(disposed||item?.kind!=='planter')return;scene.events.emit('interior-kitchen-dismiss');scene.events.emit('interior-furniture-dismiss');await refresh();if(disposed)return;id=item.id;status.textContent='';render();}
 const changed=()=>refresh(),invalidate=()=>{request++;valid=false;dismiss();};close.onclick=dismiss;
 scene.events.on('interior-pot-interact',interact);scene.events.on('interior-pot-dismiss',dismiss);scene.events.on('interior-render',changed);window.addEventListener('blur',invalidate);refresh();
 return Object.freeze({refresh,close(){if(disposed)return;disposed=true;request++;panel.remove();scene.events.off('interior-pot-interact',interact);scene.events.off('interior-pot-dismiss',dismiss);scene.events.off('interior-render',changed);window.removeEventListener('blur',invalidate);}});
}
