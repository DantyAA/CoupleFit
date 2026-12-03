import {createItemGrabMenu} from './ported/inventory/item-grab-menu.mjs';
import {createMenuWithInventory,menuWithInventoryLayout} from './ported/inventory/menu-with-inventory.mjs';
import './storage-chest-view.css';
import carrot from '../assets/2d/inventory-carrot.webp';
import strawberry from '../assets/2d/inventory-strawberry.webp';
import pumpkin from '../assets/2d/inventory-pumpkin.webp';
import jam from '../assets/2d/inventory-strawberry-jam.webp';
import fish from '../assets/2d/inventory-fish.webp';
import soup from '../assets/2d/inventory-carrot-soup.webp';
import wood from '../assets/2d/inventory-wood.webp';
import {unqualifiedItemId} from './ported/items/item.mjs';
import {EXPLORATION_ITEMS} from './exploration-rules.mjs';
import {createChestKitIcon} from './storage-chest-art.mjs';
const qualityNames={0:'普通',1:'银品质',2:'金品质',4:'铱品质'};
function presentation(item){const id=unqualifiedItemId(item);const entry={carrot:['胡萝卜',carrot],strawberry:['草莓',strawberry],pumpkin:['南瓜',pumpkin],strawberry_preserve:['草莓果酱',jam],strawberryJam:['草莓果酱',jam],carrotSoup:['胡萝卜汤',soup],driftwood:['枯木',wood]}[id];return{name:item.displayName??item.name??item.internalName??entry?.[0]??id,image:entry?.[1]??(item.fishType||item.category===-4?fish:null),quality:qualityNames[item.quality]??`品质 ${item.quality}`};}
/** Snapshot-only storage UI. The parent re-renders after one authoritative
 * transaction; this component never removes items optimistically. */
export function createStorageChestView({chest,bank,materials={},message='',onAction}){
 if(!chest||!Array.isArray(chest.items)||!bank||!Array.isArray(bank.slots))throw Error('CHEST_VIEW_SNAPSHOTS_REQUIRED');
 const viewport={width:window.innerWidth,height:window.innerHeight},playerRows=bank.capacity%3===0?3:1;
 const base=createMenuWithInventory({viewport,playerItems:bank.slots,capacity:bank.capacity,maxItems:bank.capacity,rows:playerRows});
 const menu=createItemGrabMenu({layout:menuWithInventoryLayout(base.state),containerItems:chest.items,playerItems:bank.slots,containerCapacity:36,playerCapacity:bank.capacity,playerRows,showOrganizeButton:true},{viewport}).state;
 const root=document.createElement('div');root.className='storage-chest-view';root.dataset.chestId=chest.id;
 const status=document.createElement('p');status.className='storage-chest-message';status.setAttribute('role','status');status.textContent=message||'选中物品，再选择存入或取出。';root.append(status);const organize=document.createElement('button');organize.type='button';organize.textContent='整理箱内物品';organize.addEventListener('click',()=>dispatch({type:'organize'}));root.append(organize);
 let selected=null,busy=false,targetMode=null;
 const actionBar=document.createElement('div');actionBar.className='storage-chest-actions';actionBar.hidden=true;actionBar.setAttribute('aria-live','polite');
 const label=document.createElement('span'),one=document.createElement('button'),all=document.createElement('button'),toMaterials=document.createElement('button');one.type=all.type=toMaterials.type='button';toMaterials.textContent='取回采集袋';toMaterials.hidden=true;toMaterials.onclick=()=>selected&&dispatch({type:'withdrawMaterial',slot:selected.slot,count:selected.item.count});actionBar.append(label,one,all,toMaterials);
 const buttons=[],moveControls=document.createElement('div');moveControls.className='storage-chest-move-controls';moveControls.hidden=true;
 const modeButtons=[];for(const [mode,text]of[['all','移动整组 / 交换'],['half','拆出一半'],['one','移动 1 个']]){const button=document.createElement('button');button.type='button';button.textContent=text;button.dataset.chestMoveMode=mode;button.addEventListener('click',()=>{if(!selected||busy)return;targetMode=mode;status.textContent='请选择箱内目标格；相同物品会合并，整组可交换不同物品。';refreshTargets();});moveControls.append(button);modeButtons.push(button);}
 const cancel=document.createElement('button');cancel.type='button';cancel.textContent='取消移动';cancel.addEventListener('click',()=>{targetMode=null;refreshTargets();status.textContent='已取消移动。';});moveControls.append(cancel);actionBar.append(moveControls);
 function refreshTargets(){for(const b of buttons){const target=targetMode!==null&&b.dataset.storageSide==='chest'&&Number(b.dataset.storageSlot)!==selected?.slot;b.classList.toggle('storage-chest-slot--target',target);b.disabled=busy||b.dataset.empty==='true'&&!target;}}
 async function dispatch(command){if(busy||typeof onAction!=='function')return;busy=true;root.setAttribute('aria-busy','true');for(const button of root.querySelectorAll('button'))button.disabled=true;try{await onAction(command);}catch(error){status.textContent=error?.message||'操作未完成，请重新打开箱子。';}finally{busy=false;root.removeAttribute('aria-busy');organize.disabled=false;one.disabled=all.disabled=false;all.disabled=selected?.item.count===1;for(const button of [...modeButtons,cancel])button.disabled=false;refreshTargets();}}
 function slotClick(type,slot,item,button){if(busy)return;if(type==='withdraw'&&targetMode!==null&&selected?.type==='withdraw'){if(slot===selected.slot)return;const command={type:'transferSlots',fromSlot:selected.slot,toSlot:slot,mode:targetMode};targetMode=null;dispatch(command);return;}if(item)select(type,slot,item,button);}

 function select(type,slot,item,button){
  if(busy)return;targetMode=null;selected={type,slot,item};refreshTargets();moveControls.hidden=type!=='withdraw';for(const b of buttons)b.setAttribute('aria-pressed',String(b===button));
  const p=presentation(item);label.textContent=`${p.name} · ${p.quality}`;one.textContent=type==='deposit'?'存入 1':'取出 1';all.textContent=type==='deposit'?'全部存入':'全部取出';all.disabled=item.count===1;actionBar.hidden=false;
  toMaterials.hidden=type!=='withdraw'||!Object.hasOwn(EXPLORATION_ITEMS,unqualifiedItemId(item))||item.quality!==0;
 }
 async function submit(count){if(selected)await dispatch({type:selected.type,slot:selected.slot,count});}
 one.addEventListener('click',()=>submit(1));all.addEventListener('click',()=>submit(selected?.item.count));
 function section(title,items,capacity,type){
  const section=document.createElement('section'),heading=document.createElement('h3'),grid=document.createElement('div');heading.textContent=title;grid.className='storage-chest-grid';grid.setAttribute('role','group');grid.setAttribute('aria-label',title);section.append(heading,grid);root.append(section);
  for(let slot=0;slot<capacity;slot++){
   const item=items[slot]??null,button=document.createElement('button');button.type='button';button.className='storage-chest-slot';button.dataset.storageSlot=String(slot);button.dataset.storageSide=type==='deposit'?'bank':'chest';button.setAttribute('aria-pressed','false');
   if(item){
    const p=presentation(item);button.setAttribute('aria-label',`${p.name}，${p.quality}，${item.count}个`);
    const art=document.createElement('span');art.className='storage-chest-art';
    if(unqualifiedItemId(item)==='storage_chest_kit')art.append(createChestKitIcon(44));else if(p.image){const image=document.createElement('img');image.src=p.image;image.alt='';image.draggable=false;art.append(image);}else{art.classList.add('storage-chest-art--unknown');art.textContent=p.name.slice(0,1);}
    const name=document.createElement('span');name.className='storage-chest-name';name.textContent=p.name;
    const count=document.createElement('span');count.className='storage-chest-count';count.textContent=String(item.count);
    const quality=document.createElement('span');quality.className='storage-chest-quality';quality.textContent=p.quality;
    button.append(art,name,count,quality);button.addEventListener('click',()=>slotClick(type,slot,item,button));
   }else{button.classList.add('storage-chest-slot--empty');button.disabled=true;button.dataset.empty='true';button.setAttribute('aria-label',`空格 ${slot+1}`);button.addEventListener('click',()=>slotClick(type,slot,null,button));}
   buttons.push(button);grid.append(button);
  }
 }
 const available=Object.entries(materials).filter(([id,n])=>Object.hasOwn(EXPLORATION_ITEMS,id)&&Number.isSafeInteger(n)&&n>0);
 if(available.length){const panel=document.createElement('details'),summary=document.createElement('summary'),select=document.createElement('select'),oneMaterial=document.createElement('button'),allMaterials=document.createElement('button');summary.textContent='存放采集材料';select.setAttribute('aria-label','采集袋材料');for(const[id,n]of available){const option=document.createElement('option');option.value=id;option.textContent=`${EXPLORATION_ITEMS[id].name} ×${n}`;select.append(option);}oneMaterial.type=allMaterials.type='button';oneMaterial.textContent='存入材料 1';allMaterials.textContent='存入全部该材料';oneMaterial.onclick=()=>dispatch({type:'depositMaterial',itemId:select.value,count:1});allMaterials.onclick=()=>dispatch({type:'depositMaterial',itemId:select.value,count:materials[select.value]});panel.append(summary,select,oneMaterial,allMaterials);root.append(panel);}
 section('橡木储物箱 · 36格',menu.container.actualInventory,menu.container.capacity,'withdraw');root.append(actionBar);section('随身背包',menu.player.actualInventory,Math.max(24,menu.player.capacity),'deposit');
 return root;
}
