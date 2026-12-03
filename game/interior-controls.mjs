import {INTERIOR_ITEM_NAMES} from './interior-item-names.mjs';
import {createProjectFurnitureItemProvider} from './project-furniture-item-provider.mjs';
import {createProjectRoomFinishItemProvider} from './project-room-finish-item-provider.mjs';
import {createProjectItemRegistry} from './project-item-registry.mjs';
/** Compact controls for the real Phaser cottage scene. Scene traversal remains
 * active outside these controls; the main adapter owns every lock and write.
 * Inventory and materials are replaced only by validated callback snapshots.
 */
import {INTERIOR_CATALOG,INTERIOR_WALL_FINISHES,INTERIOR_FLOOR_FINISHES,applyInteriorLayout,validateInteriorLayout} from './interior-layout.mjs';
import {createKitchenIcon} from './cooperative-kitchen-art.mjs';
import {KITCHEN_STATIONS} from './interior-kitchen-stations.mjs';
import {INTERIOR_FISH_TANK_RECIPES} from './interior-fish-tanks.mjs';
import fishTankArt from '../assets/2d/fishing/family-aquarium.webp';
import {INTERIOR_RECIPES} from './building-store.mjs';
import {INTERIOR_DECORATIONS,INTERIOR_DECORATION_RECIPES,getInteriorSurfaceSlots} from './interior-decorations.mjs';
import {createDecorationIcon} from './interior-decoration-art.mjs';
import {createGardenIcon} from './garden-art.mjs';
import {validateGarden} from './garden-rules.mjs';
import atlasUrl from '../assets/2d/interiors/cottage-furniture-atlas-v1.webp';
import './interior-controls.css';

const furnitureRegistry=createProjectItemRegistry({typeDefinitions:[createProjectFurnitureItemProvider({names:INTERIOR_ITEM_NAMES,materialRecipes:INTERIOR_RECIPES})]});
const names=Object.fromEntries(Object.keys(INTERIOR_ITEM_NAMES).map(kind=>[kind,furnitureRegistry.getData('(F)'+kind).displayName]));
const decorationNames=Object.fromEntries(Object.entries(INTERIOR_DECORATIONS).map(([kind,item])=>[kind,item.name]));
const surfacePositions=['左上角','右上角','左下角','右下角'];
const roomFinishProvider=createProjectRoomFinishItemProvider();
const finishNames=(prefix,values)=>Object.fromEntries(values.map(finish=>[finish,roomFinishProvider.dataForItemId(prefix+finish+':0').name]));
const walls=finishNames('(WP)',INTERIOR_WALL_FINISHES),floors=finishNames('(FL)',INTERIOR_FLOOR_FINISHES);
const atlasCells={bench:[0,0],chair:[1,0],table:[2,0],bed:[3,0],planter:[0,1],lantern:[1,1],rug:[2,1]};
const messages={BED_SIDE_BLOCKED:'请为床的一侧留出上下床通路，别用家具堵住。',INVALID_FISH_TANK_OCCUPANCY:'正在核对展示缸里的鱼，请重新读取。',FISH_TANK_OCCUPIED:'先把展示缸里的鱼取回鱼篓，再收回家具。',REVISION_CONFLICT:'住所或材料已经更新，请重新选择。',INVALID_STATE:'房间记录无法读取，原存档已保留。',HOME_MISMATCH:'住所已变化，请退出后重新进入。',INVALID_ACTORS:'暂时无法确认人物位置，请站到空闲地面。',ITEM_UNAVAILABLE:'先用材料制作这件家具。',OUT_OF_BOUNDS:'家具超出房间，请换个位置或旋转。',DOORWAY_BLOCKED:'这里是入口，请留出通路。',OVERLAP:'这里已有家具，请选择空闲位置。',ROOM_PARTITIONED:'这样会隔断房间，请留出相通的道路。',ACTOR_BLOCKED:'人物站在这里，请先退出装修并走开。',INVENTORY_LIMIT:'收纳数量已达上限。',NOT_FOUND:'家具已变化，请重新选择。',INVALID_COMMAND:'这项操作暂不可用。',ITEM_LIMIT:'房间的家具数量已达上限。',REVISION_LIMIT:'存档版本已达上限。',TOO_FAR:'请先走到这张餐桌旁。',OCCUPIED:'这里已经摆着物品，请先取回。',SLOT_OCCUPIED:'这里已经摆着物品，请先取回。',SURFACE_OCCUPIED:'这里已经摆着物品，请先取回。',SURFACE_UNAVAILABLE:'请先走到这张餐桌旁。',INVALID_KITCHEN_OCCUPANCY:'厨房状态正在读取，请稍后重试。',KITCHEN_OCCUPIED:'请先取走工位上的食物并结束料理，再移动或收回。',INSUFFICIENT_MATERIALS:'农场材料不足，先去收集一些吧。',INSUFFICIENT_BOUQUETS:'先用鲜花扎一束田园花束，再制作插花花瓶。'};
const element=(tag,className,text)=>{const node=document.createElement(tag);if(className)node.className=className;if(text!==undefined)node.textContent=text;return node;};
const button=(text,label)=>{const node=element('button','',text);node.type='button';if(label)node.setAttribute('aria-label',label);return node;};
const uint=n=>Number.isSafeInteger(n)&&n>=0;
function icon(kind){if(kind==='fish_tank'){const image=element('img','cottage-ui-icon');image.src=fishTankArt;image.alt='';image.draggable=false;image.style.objectFit='contain';return image;}if(Object.hasOwn(KITCHEN_STATIONS,kind))return createKitchenIcon(kind,{size:36});const node=element('span','cottage-ui-icon');node.setAttribute('aria-hidden','true');const [x,y]=atlasCells[kind];node.style.backgroundImage=`url("${atlasUrl}")`;node.style.backgroundPosition=`${x/3*100}% ${y*100}%`;return node;}

export function mountInteriorControls({scene,load,onCommand,onCraft,onCraftDecoration,onExit}={}){
 if(!scene||typeof load!=='function'||!['setEditing','getActors','renderRoom','showPreview'].every(name=>typeof scene[name]==='function')||!scene.events?.on||!scene.events?.off)throw new TypeError('Cottage scene and fresh room callbacks required');
 const root=element('section','cottage-ui');root.setAttribute('aria-label','住所控制');
 const title=element('div','cottage-ui-title');title.append(element('strong','','我们的主屋'),element('small','','走到门口，回到农场'));
 const toolbar=element('div','cottage-ui-toolbar'),edit=button('装修','切换住所装修'),exit=button('出门','离开住所'),retry=button('重试','重新读取住所');
 edit.id='interior-edit';edit.setAttribute('aria-expanded','false');edit.setAttribute('aria-controls','interior-drawer');exit.id='interior-exit';exit.hidden=typeof onExit!=='function';retry.id='interior-retry';retry.hidden=true;toolbar.append(edit,retry,exit);
 const follow=button('回到人物','将镜头移回人物');follow.id='interior-follow';follow.className='cottage-ui-follow';follow.hidden=true;
 const drawer=element('section','cottage-ui-drawer');drawer.id='interior-drawer';drawer.hidden=true;drawer.setAttribute('aria-label','装修工具');
 const materials=element('p','cottage-ui-materials');materials.id='interior-materials';
 const inventory=element('div','cottage-ui-inventory');inventory.id='interior-inventory';
 const craftDetails=element('section','cottage-ui-details'),recipes=element('div','cottage-ui-recipes');craftDetails.append(recipes);
 const finishDetails=element('section','cottage-ui-details'),wallChoices=element('div','cottage-ui-swatches'),floorChoices=element('div','cottage-ui-swatches');finishDetails.append(element('h4','','墙面'),wallChoices,element('h4','','地板'),floorChoices);
 const reload=button('重新读取','重新读取房间');reload.id='interior-reload';reload.className='cottage-ui-reload';
 const drawerPanel=element('div','cottage-ui-panel'),tabs=element('nav','cottage-ui-tabs');tabs.setAttribute('aria-label','装修分类');
 const categories=[['inventory','收纳',inventory],['craft','工坊',craftDetails],['finishes','墙地',finishDetails]],tabButtons=new Map();
 for(const [key,label,content] of categories){content.id||=(key==='craft'?'interior-craft-panel':'interior-finishes-panel');const tab=button(label);tab.dataset.interiorTab=key;tab.setAttribute('aria-controls',content.id);tab.setAttribute('aria-expanded','false');tabButtons.set(key,tab);tabs.append(tab);}
 const collapse=button('收起','收起装修工具');collapse.className='cottage-ui-collapse';tabs.append(collapse);
 drawerPanel.append(materials,inventory,craftDetails,finishDetails,reload);drawer.append(drawerPanel,tabs);
 const selection=element('section','cottage-ui-selection');selection.hidden=true;selection.setAttribute('aria-label','所选家具操作');
 const previewText=element('p','cottage-ui-preview');previewText.id='interior-preview-info';
 const actionBar=element('div','cottage-ui-actions'),confirm=button('确认摆放'),move=button('移动'),rotate=button('旋转'),reclaim=button('收回'),cancel=button('取消');
 confirm.id='interior-place';move.id='interior-move';rotate.id='interior-rotate';reclaim.id='interior-reclaim';cancel.id='interior-cancel';actionBar.append(confirm,move,rotate,reclaim,cancel);selection.append(previewText,actionBar);
 const tabletop=element('section','cottage-ui-tabletop');tabletop.id='interior-tabletop';tabletop.hidden=true;tabletop.setAttribute('aria-label','餐桌布置');
 const tableHeader=element('header','cottage-ui-tabletop-header'),tableTitle=element('strong','','给餐桌添一点日常'),tableClose=button('收起','收起餐桌布置');tableClose.id='interior-surface-close';tableHeader.append(tableTitle,tableClose);
 const surfaceSlots=element('div','cottage-ui-surface-slots'),decorationChoices=element('div','cottage-ui-decoration-choices'),surfaceActions=element('div','cottage-ui-surface-actions');
 const surfaceInfo=element('p','cottage-ui-surface-info','选择桌面的一处位置，再摆上收纳中的小物。');surfaceInfo.id='interior-surface-info';surfaceInfo.setAttribute('aria-live','polite');
 const surfacePlace=button('放到桌上'),surfaceTake=button('取回收纳');surfacePlace.id='interior-surface-place';surfaceTake.id='interior-surface-take';surfaceActions.append(surfacePlace,surfaceTake);tabletop.append(tableHeader,surfaceSlots,decorationChoices,surfaceInfo,surfaceActions);
 const feedback=element('p','cottage-ui-feedback');feedback.id='interior-feedback';feedback.setAttribute('role','status');feedback.setAttribute('aria-live','polite');feedback.hidden=true;
 root.append(title,toolbar,follow,drawer,selection,tabletop,feedback);document.body.append(root);
 let tableId=null,surfaceSlot=null,decorationKind=null;
 let view=null,scope=null,editing=false,busy=false,closed=false,readOnly=true,activePanel=null,generation=0,mode='inspect',selectedId=null,selectedKind=null,target=null,rotation=0;
 const selected=()=>view?.room.furniture.find(item=>item.id===selectedId);
 const say=message=>{feedback.textContent=message;feedback.hidden=!message;};
 function resetSelection(){mode='inspect';selectedId=null;selectedKind=null;target=null;rotation=0;scene.showPreview(null,null);}
 function candidate(){if(!target)return null;if(mode==='place'&&selectedKind)return {type:'place',kind:selectedKind,x:target.x,y:target.y,rotation};if(mode==='move'&&selected())return {type:'move',id:selectedId,x:target.x,y:target.y};return null;}
 function assess(command){
  try{const actors=scene.getActors();if(!Array.isArray(actors)||!actors.length)return {ok:false,code:'INVALID_ACTORS'};return applyInteriorLayout(view.room,command,{homeId:view.room.homeId,expectedRevision:view.room.revision,actors,kitchenOccupiedFurnitureIds:scene.getKitchenOccupiedFurnitureIds?.(),occupiedFishTankFurnitureIds:scene.getFishTankOccupiedFurnitureIds?.()});}
  catch{return {ok:false,code:'INVALID_ACTORS'};}
 }
 function renderSelection(){
  if(!view||closed)return;
  const item=selected(),command=candidate();selection.hidden=!editing||activePanel!==null||!item&&!selectedKind;
  confirm.hidden=!command;move.hidden=!item||mode==='move';reclaim.hidden=!item;rotate.hidden=!(item||selectedKind);cancel.hidden=!item&&!selectedKind;
  for(const control of actionBar.children)control.disabled=busy||control!==cancel&&typeof onCommand!=='function';
  if(!command){scene.showPreview(null,null);previewText.textContent=selectedKind?`${names[selectedKind]} · 点击地面预览，确认后摆放。`:mode==='move'?'点击新的位置，预览后确认。':item?`${names[item.kind]} · 选择一项操作。`:'';return;}
  const result=assess(command);scene.showPreview(command,result);confirm.textContent=mode==='move'?'确认移动':'确认摆放';confirm.disabled=busy||!result.ok||typeof onCommand!=='function';previewText.textContent=result.ok?'位置可用，确认后保存。':messages[result.code]||'这个位置暂不可用。';
 }
 function dismissTable(){tableId=null;surfaceSlot=null;decorationKind=null;tabletop.hidden=true;}
 function nearTable(id){return Boolean(id&&view?.room.furniture.some(item=>item.id===id&&item.kind==='table')&&typeof scene.canInteractWithFurniture==='function'&&scene.canInteractWithFurniture(id));}
 function surfaceLabel(slot){const table=view?.room.furniture.find(item=>item.id===tableId),point=getInteriorSurfaceSlots(table).find(point=>point.slot===slot);return point?`${point.x-table.x<1?'左':'右'}${point.y-table.y<1?'上':'下'}角`:surfacePositions[slot];}
 function renderTable(){
  if(closed||!view)return;
  if(editing||!nearTable(tableId)){dismissTable();return;}
  tabletop.hidden=false;const items=view.room.surfaceItems??[],counts=view.room.decorationInventory??{};
  surfaceSlots.replaceChildren();decorationChoices.replaceChildren();
  const table=view.room.furniture.find(item=>item.id===tableId),slots=getInteriorSurfaceSlots(table).sort((a,b)=>a.y-b.y||a.x-b.x);
  for(const {slot} of slots){
   const item=items.find(item=>item.furnitureId===tableId&&item.slot===slot),choice=button('',`${surfaceLabel(slot)}，${item?decorationNames[item.kind]:'空位'}`);choice.dataset.interiorSurfaceSlot=String(slot);choice.className='cottage-ui-surface-slot';choice.setAttribute('aria-pressed',String(surfaceSlot===slot));choice.disabled=busy||readOnly;
   choice.append(element('small','',surfaceLabel(slot)));if(item)choice.append(createDecorationIcon(item.kind,{size:24}));choice.append(element('span','',item?decorationNames[item.kind]:'空位'));choice.onclick=()=>{if(closed||busy||readOnly)return;surfaceSlot=slot;say('');renderTable();};surfaceSlots.append(choice);
  }
  for(const [kind,name] of Object.entries(decorationNames)){
   const count=counts[kind]??0,choice=button('',`选择${name}，库存${count}`);choice.append(createDecorationIcon(kind,{size:26}),element('span','',`${name} ×${count}`));choice.dataset.interiorDecoration=kind;choice.className='cottage-ui-decoration';choice.disabled=busy||readOnly||count<1;choice.setAttribute('aria-pressed',String(decorationKind===kind));choice.onclick=()=>{if(closed||busy||readOnly)return;decorationKind=kind;renderTable();};decorationChoices.append(choice);
  }
  const item=items.find(item=>item.furnitureId===tableId&&item.slot===surfaceSlot);
  surfaceInfo.textContent=item?`${surfaceLabel(surfaceSlot)}摆着${decorationNames[item.kind]}，可以先取回收纳。`:surfaceSlot===null?'选择桌面的一处位置，再摆上收纳中的小物。':decorationKind?`将${decorationNames[decorationKind]}放在${surfaceLabel(surfaceSlot)}，确认后保存。`:'选好了位置，再选一件收纳中的小物。';
  surfacePlace.disabled=busy||readOnly||typeof onCommand!=='function'||surfaceSlot===null||!decorationKind||(counts[decorationKind]??0)<1||Boolean(item);surfaceTake.disabled=busy||readOnly||typeof onCommand!=='function'||!item;
  tableClose.disabled=false;
 }
 function render(){
  if(closed)return;
  root.dataset.editing=String(editing);root.setAttribute('aria-busy',String(busy));edit.disabled=busy||readOnly||!view;retry.hidden=!readOnly||busy;edit.textContent=editing?'完成装修':'装修';edit.setAttribute('aria-expanded',String(editing));drawer.hidden=!editing;
  drawerPanel.hidden=activePanel===null;collapse.hidden=activePanel===null;
  for(const [key,,content] of categories){content.hidden=activePanel!==key;const tab=tabButtons.get(key);tab.disabled=busy;tab.setAttribute('aria-expanded',String(activePanel===key));tab.setAttribute('aria-pressed',String(activePanel===key));}
  if(!view)return;
  materials.textContent=`农场材料 · 木材 ${view.materials.wood} · 石材 ${view.materials.stone}`;
  inventory.replaceChildren();recipes.replaceChildren();wallChoices.replaceChildren();floorChoices.replaceChildren();
  for(const kind of Object.keys(INTERIOR_CATALOG)){
   const count=view.room.inventory[kind]??0,choice=button('',`选择${names[kind]}，库存${count}`);choice.className='cottage-ui-item';choice.dataset.interiorKind=kind;choice.append(icon(kind),element('span','',names[kind]),element('small','',`×${count}`));choice.disabled=busy||count<1;choice.setAttribute('aria-pressed',String(selectedKind===kind));
   choice.onclick=()=>{if(busy||closed||!editing)return;resetSelection();selectedKind=kind;mode='place';activePanel=null;say('');render();};inventory.append(choice);
   const cost=INTERIOR_RECIPES[kind]??INTERIOR_FISH_TANK_RECIPES[kind],row=element('div','cottage-ui-recipe'),craft=button('制作',`制作${names[kind]}`);craft.dataset.interiorCraft=kind;craft.disabled=busy||typeof onCraft!=='function'||view.materials.wood<cost.wood||view.materials.stone<cost.stone;
   craft.onclick=()=>{if(closed||busy||!editing||typeof onCraft!=='function')return;const revision=view.room.revision;perform(()=>onCraft(kind,revision),`${names[kind]}已制作，放入收纳。`);};
   const text=element('span');text.append(element('strong','',names[kind]),element('small','',`木材 ${cost.wood}${cost.stone?' · 石材 '+cost.stone:''}`));row.append(icon(kind),text,craft);recipes.append(row);
  }
  for(const [type,values,labels,host] of [['wall',INTERIOR_WALL_FINISHES,walls,wallChoices],['floor',INTERIOR_FLOOR_FINISHES,floors,floorChoices]])for(const finish of values){const choice=button(labels[finish]);choice.dataset[type==='wall'?'interiorWall':'interiorFloor']=finish;choice.disabled=busy||typeof onCommand!=='function';choice.setAttribute('aria-pressed',String(view.room[type==='wall'?'wallFinish':'floorFinish']===finish));choice.onclick=()=>commit({type,finish});host.append(choice);}
  recipes.append(element('h4','','桌面小物'));
  for(const [kind,name] of Object.entries(decorationNames)){
   const cost=INTERIOR_DECORATION_RECIPES[kind],count=view.room.decorationInventory?.[kind]??0,row=element('div','cottage-ui-recipe'),text=element('span'),craft=button('制作',`制作${name}`);craft.dataset.interiorCraftDecoration=kind;
   const bouquetNeeded=cost.bouquet??0,gardenValid=view.garden!==undefined&&validateGarden(view.garden).ok,bouquetOwned=gardenValid?view.garden.inventory.bouquet:0;
   const costLabels=[cost.wood?`木材 ${cost.wood}`:null,cost.stone?`石材 ${cost.stone}`:null,bouquetNeeded?`田园花束 ${bouquetNeeded}`:null,kind==='fruit_bowl'?'仅作装饰':null].filter(Boolean);
   text.append(element('strong','',`${name} · 收纳 ${count}`),element('small','',costLabels.join(' · ')));
   if(bouquetNeeded){
    const flowers=element('small','cottage-ui-bouquet-cost');flowers.dataset.interiorBouquetCost=kind;
    flowers.append(createGardenIcon('bouquet',{size:24}),element('span','',`花束持有 ${bouquetOwned} / 需要 ${bouquetNeeded}`));text.append(flowers);
    if(bouquetOwned<bouquetNeeded)text.append(element('small','','先在花园收纳中用鲜花扎成花束。'));
   }
   craft.disabled=busy||readOnly||typeof onCraftDecoration!=='function'||view.materials.wood<cost.wood||view.materials.stone<cost.stone||bouquetOwned<bouquetNeeded;
   craft.onclick=()=>{if(closed||busy||readOnly||!editing||typeof onCraftDecoration!=='function')return;const revision=view.room.revision;perform(()=>onCraftDecoration(kind,revision),`${name}已制作，放入收纳。`);};row.append(createDecorationIcon(kind,{size:32}),text,craft);recipes.append(row);
  }
  reload.disabled=busy;renderSelection();renderTable();
 }
 function accept(next){
  if(!next||!validateInteriorLayout(next.room).ok||!next.materials||!['wood','stone'].every(kind=>uint(next.materials[kind]))||next.buildingRevision!==undefined&&!uint(next.buildingRevision)||scope&&next.room.homeId!==scope)throw Error('住所或材料记录无法读取，原记录没有被替换。');
  scope??=next.room.homeId;scene.renderRoom(next);view=next;readOnly=false;
 }
 async function perform(action,success){
  if(closed||busy)return;const token=generation;busy=true;say('正在核对房间和材料…');render();
  try{const next=await action();if(closed||token!==generation)return;accept(next);resetSelection();say(success);}
  catch(error){
   if(closed||token!==generation)return;readOnly=true;editing=false;scene.setEditing(false);resetSelection();say(messages[error?.code]||error?.message||'暂时未能更新，请重新读取房间。');
   try{const next=await load();if(closed||token!==generation)return;accept(next);resetSelection();}catch{/* Keep the last valid view; do not repair storage. */}
  }finally{if(!closed&&token===generation){busy=false;render();}}
 }
 function commit(command){
  if(closed||busy||readOnly||!editing||!view||typeof onCommand!=='function')return;
  const result=assess(command);if(!result.ok){say(messages[result.code]||'这项操作暂不可用。');return;}
  const revision=view.room.revision;perform(()=>onCommand(command,revision),'房间已保存。');
 }
 function surfaceCommit(type){
  if(closed||busy||readOnly||editing||!view||typeof onCommand!=='function'||!nearTable(tableId)||surfaceSlot===null)return;
  const furnitureId=tableId,slot=surfaceSlot,command=type==='surfacePlace'?{type,furnitureId,slot,kind:decorationKind}:{type,furnitureId,slot};
  const result=assess(command);if(!result.ok){say(messages[result.code]||'桌面已变化，请重新选择。');renderTable();return;}
  const revision=view.room.revision;perform(async()=>{
   if(closed||!nearTable(furnitureId))throw Error('请走到这张餐桌旁再布置。');
   const next=await onCommand(command,revision);if(!closed)scene.events.emit('interior-surface-feedback',{furnitureId});return next;
  },type==='surfacePlace'?'小物已摆上餐桌。':'小物已取回收纳。');
 }
 surfacePlace.onclick=()=>surfaceCommit('surfacePlace');surfaceTake.onclick=()=>surfaceCommit('surfaceTake');tableClose.onclick=()=>{if(!closed)dismissTable();};
 function interactFurniture(event){
  if(closed||busy||readOnly||editing||!view)return;const item=event?.item;
  if(!item||item.kind!=='table'||!nearTable(item.id))return;tableId=item.id;surfaceSlot=null;decorationKind=null;say('');renderTable();
 }
 function selectCell(tile){
  if(closed||busy||!editing||!view||!tile||!uint(tile.x)||!uint(tile.y)||tile.x>=view.room.width||tile.y>=view.room.height)return;
  if(mode==='place'||mode==='move'){target={x:tile.x,y:tile.y};say('');renderSelection();}
  else{resetSelection();render();}
 }
 function selectItem(id){
  if(closed||busy||!editing||!view)return;
  if(mode==='place'||mode==='move'){selectCell(scene.currentCell);return;}
  const item=view.room.furniture.find(entry=>entry.id===id);if(!item)return;
  resetSelection();selectedId=id;activePanel=null;say('');render();
 }
 // Scene drag events update an anchor preview only. The same explicit confirm
 // path revalidates actors and sends the expected revision to the caller.
 function dragCell(tile){
  if(closed||busy||readOnly||!editing||!view||!tile||!Number.isSafeInteger(tile.x)||!Number.isSafeInteger(tile.y)||!view.room.furniture.some(item=>item.id===tile.id))return;
  if(selectedId!==tile.id||mode!=='move'){resetSelection();selectedId=tile.id;mode='move';}
  const panelWasOpen=activePanel!==null;activePanel=null;target={x:tile.x,y:tile.y};say('');if(panelWasOpen)render();else renderSelection();
 }
 for(const [key,tab] of tabButtons)tab.onclick=()=>{if(closed||busy||readOnly||!editing)return;activePanel=activePanel===key?null:key;say('');render();};
 collapse.onclick=()=>{if(closed||busy)return;activePanel=null;render();};
 edit.onclick=()=>{if(closed||busy||readOnly||!view)return;editing=!editing;activePanel=null;dismissTable();resetSelection();scene.setEditing(editing);say('');render();};
 exit.onclick=()=>{if(!closed&&typeof onExit==='function')onExit();};
 const cameraFree=free=>{if(!closed)follow.hidden=free!==true;};
 follow.onclick=()=>{if(!closed)scene.events.emit('interior-recenter');};
 confirm.onclick=()=>{const command=candidate();if(command)commit(command);};
 move.onclick=()=>{if(busy||!selected())return;mode='move';target=null;renderSelection();};
 rotate.onclick=()=>{if(busy)return;if(mode==='place'&&selectedKind){rotation=(rotation+90)%360;renderSelection();}else if(selected())commit({type:'rotate',id:selectedId,rotation:(selected().rotation+90)%360});};
 reclaim.onclick=()=>{if(selected())commit({type:'reclaim',id:selectedId});};
 cancel.onclick=()=>{if(busy)return;resetSelection();render();};
 const refresh=next=>perform(()=>next===undefined?load():next,'已读取房间。');reload.onclick=retry.onclick=()=>refresh();
 const sceneMessage=message=>{if(!closed&&typeof message==='string')say(message);};
 scene.events.on('interior-message',sceneMessage);scene.events.on('interior-furniture-interact',interactFurniture);scene.events.on('interior-furniture-dismiss',dismissTable);
 const onBlur=()=>dismissTable();window.addEventListener('blur',onBlur);
 scene.events.on('interior-cell',selectCell);scene.events.on('interior-select',selectItem);scene.events.on('interior-drag-cell',dragCell);scene.events.on('interior-camera-free',cameraFree);
 function close(){if(closed)return;closed=true;generation++;window.removeEventListener('blur',onBlur);scene.events.off('interior-message',sceneMessage);scene.events.off('interior-furniture-interact',interactFurniture);scene.events.off('interior-furniture-dismiss',dismissTable);scene.events.off('interior-cell',selectCell);scene.events.off('interior-select',selectItem);scene.events.off('interior-drag-cell',dragCell);scene.events.off('interior-camera-free',cameraFree);root.remove();try{scene.showPreview(null,null);scene.setEditing(false);}catch{/* The scene may already have shut down. */}}
 edit.disabled=true;refresh();
 return Object.freeze({close,refresh});
}
