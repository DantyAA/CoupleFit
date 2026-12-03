import {createItemGrabMenu} from './ported/inventory/item-grab-menu.mjs';
import './storage-chest-view.css';
import carrot from '../assets/2d/inventory-carrot.webp';
import strawberry from '../assets/2d/inventory-strawberry.webp';
import pumpkin from '../assets/2d/inventory-pumpkin.webp';
import jam from '../assets/2d/inventory-strawberry-jam.webp';
import fish from '../assets/2d/inventory-fish.webp';
import soup from '../assets/2d/inventory-carrot-soup.webp';
import wood from '../assets/2d/inventory-wood.webp';
import {unqualifiedItemId} from './ported/items/item.mjs';
const qualityNames={0:'普通',1:'银品质',2:'金品质',4:'铱品质'};
function presentation(item){const id=unqualifiedItemId(item);const entry={carrot:['胡萝卜',carrot],strawberry:['草莓',strawberry],pumpkin:['南瓜',pumpkin],strawberry_preserve:['草莓果酱',jam],strawberryJam:['草莓果酱',jam],carrotSoup:['胡萝卜汤',soup],driftwood:['枯木',wood]}[id];return{name:item.displayName??item.name??item.internalName??entry?.[0]??id,image:entry?.[1]??(item.fishType||item.category===-4?fish:null),quality:qualityNames[item.quality]??`品质 ${item.quality}`};}
/** Snapshot-only storage UI. The parent re-renders after one authoritative
 * transaction; this component never removes items optimistically. */
export function createStorageChestView({chest,bank,message='',onAction}){
 if(!chest||!Array.isArray(chest.items)||!bank||!Array.isArray(bank.slots))throw Error('CHEST_VIEW_SNAPSHOTS_REQUIRED');
 const menu=createItemGrabMenu({containerItems:chest.items,playerItems:bank.slots,containerCapacity:36,playerCapacity:bank.capacity,showOrganizeButton:true},{viewport:{width:window.innerWidth,height:window.innerHeight}}).state;
 const root=document.createElement('div');root.className='storage-chest-view';root.dataset.chestId=chest.id;
 const status=document.createElement('p');status.className='storage-chest-message';status.setAttribute('role','status');status.textContent=message||'选中物品，再选择存入或取出。';root.append(status);const organize=document.createElement('button');organize.type='button';organize.textContent='整理箱内物品';organize.addEventListener('click',()=>onAction?.({type:'organize'}));root.append(organize);
 let selected=null,busy=false;
 const actionBar=document.createElement('div');actionBar.className='storage-chest-actions';actionBar.hidden=true;actionBar.setAttribute('aria-live','polite');
 const label=document.createElement('span'),one=document.createElement('button'),all=document.createElement('button');one.type=all.type='button';actionBar.append(label,one,all);
 const buttons=[];
 function select(type,slot,item,button){
  if(busy)return;selected={type,slot,item};for(const b of buttons)b.setAttribute('aria-pressed',String(b===button));
  const p=presentation(item);label.textContent=`${p.name} · ${p.quality}`;one.textContent=type==='deposit'?'存入 1':'取出 1';all.textContent=type==='deposit'?'全部存入':'全部取出';all.disabled=item.count===1;actionBar.hidden=false;
 }
 async function submit(count){
  if(!selected||busy||typeof onAction!=='function')return;busy=true;one.disabled=all.disabled=true;root.setAttribute('aria-busy','true');
  try{await onAction({type:selected.type,slot:selected.slot,count});}
  catch(error){status.textContent=error?.message||'操作未完成，请重新打开箱子。';}
  finally{busy=false;one.disabled=false;all.disabled=selected.item.count===1;root.removeAttribute('aria-busy');}
 }
 one.addEventListener('click',()=>submit(1));all.addEventListener('click',()=>submit(selected?.item.count));
 function section(title,items,capacity,type){
  const section=document.createElement('section'),heading=document.createElement('h3'),grid=document.createElement('div');heading.textContent=title;grid.className='storage-chest-grid';grid.setAttribute('role','group');grid.setAttribute('aria-label',title);section.append(heading,grid);root.append(section);
  for(let slot=0;slot<capacity;slot++){
   const item=items[slot]??null,button=document.createElement('button');button.type='button';button.className='storage-chest-slot';button.dataset.storageSlot=String(slot);button.dataset.storageSide=type==='deposit'?'bank':'chest';button.setAttribute('aria-pressed','false');
   if(item){
    const p=presentation(item);button.setAttribute('aria-label',`${p.name}，${p.quality}，${item.count}个`);
    const art=document.createElement('span');art.className='storage-chest-art';
    if(p.image){const image=document.createElement('img');image.src=p.image;image.alt='';image.draggable=false;art.append(image);}else{art.classList.add('storage-chest-art--unknown');art.textContent=p.name.slice(0,1);}
    const name=document.createElement('span');name.className='storage-chest-name';name.textContent=p.name;
    const count=document.createElement('span');count.className='storage-chest-count';count.textContent=String(item.count);
    const quality=document.createElement('span');quality.className='storage-chest-quality';quality.textContent=p.quality;
    button.append(art,name,count,quality);button.addEventListener('click',()=>select(type,slot,item,button));
   }else{button.classList.add('storage-chest-slot--empty');button.disabled=true;button.setAttribute('aria-label',`空格 ${slot+1}`);}
   buttons.push(button);grid.append(button);
  }
 }
 section('橡木储物箱 · 36格',menu.container.actualInventory,menu.container.capacity,'withdraw');root.append(actionBar);section('随身背包',menu.player.actualInventory,Math.max(24,menu.player.capacity),'deposit');
 return root;
}
