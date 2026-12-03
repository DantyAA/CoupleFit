/** Local room editor. The caller owns every authoritative read and write.
 * Callbacks return a fresh {room,materials} view; previews never spend items.
 * This editor has no character traversal, furniture interaction or multiplayer.
 */
import {INTERIOR_CATALOG,INTERIOR_WALL_FINISHES,INTERIOR_FLOOR_FINISHES,applyInteriorLayout,validateInteriorLayout} from './interior-layout.mjs';
import {INTERIOR_RECIPES} from './building-store.mjs';
import './interior-room.css';

const names={bench:'木长椅',chair:'木椅',table:'餐桌',bed:'双人床',planter:'花箱',lantern:'小台灯',rug:'编织地毯'};
const walls={cream:'奶油白',sage:'鼠尾草绿',blush:'蔷薇粉'},floors={oak:'暖橡木',maple:'浅枫木',stone:'石砖'};
const messages={INVALID_STATE:'房间档案无法读取，原存档已保留。',HOME_MISMATCH:'住所已变化，请重新打开装修。',REVISION_CONFLICT:'房间已经更新，请重新选择。',INVALID_ACTORS:'无法确认门口预留位置。',ITEM_UNAVAILABLE:'先用材料制作这件家具。',OUT_OF_BOUNDS:'家具超出房间边界，请换个位置或旋转。',DOORWAY_BLOCKED:'请留出门口，家具不能放在这里。',OVERLAP:'这里已经有同层家具。',ROOM_PARTITIONED:'这样会隔断房间，请为地面留出连通的通路。',ACTOR_BLOCKED:'请保留门口和预留位置。',INVENTORY_LIMIT:'这件家具的收纳数量已达上限。',NOT_FOUND:'家具已变化，请重新选择。',INVALID_COMMAND:'操作参数无效。',ITEM_LIMIT:'家具数量已达上限。',REVISION_LIMIT:'存档版本已达上限。'};
const drawing={
 bench:'<path d="M14 33v53m72-53v53" stroke="#78513a" stroke-width="7"/><rect x="8" y="27" width="84" height="33" rx="7" fill="#b38758"/><path d="M15 36h70M15 46h70" stroke="#ead0a1" stroke-width="4"/><rect x="7" y="59" width="86" height="15" rx="5" fill="#d4ab76"/><path d="M14 64h72" stroke="#f1d8b0" stroke-width="3"/><circle cx="15" cy="33" r="2" fill="#77513a"/><circle cx="85" cy="33" r="2" fill="#77513a"/>',
 chair:'<path d="M30 58l-4 31m44-31 4 31" stroke="#79573d" stroke-width="7"/><rect x="23" y="12" width="54" height="48" rx="13" fill="#a6b6a0" stroke="#70866d" stroke-width="4"/><path d="M32 22v28m12-30v31m12-31v31m12-29v28" stroke="#d4ddc8" stroke-width="3"/><ellipse cx="50" cy="63" rx="34" ry="18" fill="#a0ae92" stroke="#71836b" stroke-width="4"/><path d="M25 59q25-14 50 0" stroke="#d4deca" stroke-width="3" fill="none"/>',
 table:'<path d="M23 49v40m54-40v40" stroke="#826047" stroke-width="8"/><ellipse cx="50" cy="47" rx="43" ry="33" fill="#a87a52"/><ellipse cx="50" cy="41" rx="43" ry="31" fill="#d1aa7a" stroke="#ae855b" stroke-width="3"/><path d="M18 34q31-21 64 0M13 45q36 21 73-1" fill="none" stroke="#e6c79c" stroke-width="2"/><ellipse cx="50" cy="39" rx="17" ry="14" fill="#e6e4cf" stroke="#f6efdc" stroke-width="3"/><path d="M46 31l-3 13m12-14 3 13" stroke="#c6bca2" stroke-width="2"/>',
 bed:'<rect x="14" y="6" width="72" height="89" rx="9" fill="#a27a55"/><rect x="19" y="13" width="62" height="75" rx="7" fill="#f1e8d6"/><rect x="23" y="18" width="24" height="19" rx="6" fill="#fff9e9" stroke="#d9cab3"/><rect x="53" y="18" width="24" height="19" rx="6" fill="#fff9e9" stroke="#d9cab3"/><path d="M20 39h60v45H20z" fill="#bdc9b6"/><path d="M21 43h58v9H21z" fill="#e2e7d7"/><path d="M30 54v25m20-25v25m20-25v25" stroke="#a4b59e" stroke-width="2"/><path d="M17 86h66" stroke="#d5ae81" stroke-width="7"/><path d="M24 7q26-9 52 0" fill="none" stroke="#d6b286" stroke-width="4"/>',
 planter:'<ellipse cx="50" cy="84" rx="26" ry="7" fill="#665140" opacity=".15"/><path d="M30 56h40l-7 29H37z" fill="#bd8264" stroke="#9f6950" stroke-width="3"/><rect x="26" y="51" width="48" height="11" rx="4" fill="#d9a083"/><path d="M50 54V20m0 23Q23 41 22 21q24-1 28 22m0-8Q72 8 83 25 77 44 50 44m-2-14Q35 7 47 5q18 6 4 29" fill="#83a37b" stroke="#5c805a" stroke-width="3"/><path d="M33 25l17 18m19-16L52 42" stroke="#b2c5a0" stroke-width="2"/>',
 lantern:'<ellipse cx="50" cy="85" rx="25" ry="7" fill="#785e3e" opacity=".16"/><ellipse cx="50" cy="81" rx="21" ry="8" fill="#a88759"/><path d="M50 43v35" stroke="#b39262" stroke-width="6"/><path d="M32 15h36l14 36H18z" fill="#eee1b9" stroke="#c7ae7c" stroke-width="3"/><path d="M39 18l-6 30m28-30 6 30" stroke="#fff7d6" stroke-width="4"/><ellipse cx="50" cy="51" rx="31" ry="5" fill="#d6bd89"/>',
 rug:'<rect x="7" y="18" width="86" height="65" rx="6" fill="#b98472"/><rect x="13" y="24" width="74" height="53" rx="3" fill="#e1be9e" stroke="#f2dfbb" stroke-width="3"/><path d="M21 29v43m8-43v43m8-43v43m8-43v43m8-43v43m8-43v43m8-43v43m8-43v43" stroke="#ce9f82" stroke-width="2"/><path d="M17 34h65m-65 9h65m-65 9h65m-65 9h65m-65 9h65" stroke="#e9cdb0" stroke-width="2"/><path d="M4 25h7m-7 10h7m-7 10h7m-7 10h7m-7 10h7m-7 10h7m78-50h7m-7 10h7m-7 10h7m-7 10h7m-7 10h7m-7 10h7" stroke="#ddc19f" stroke-width="3"/>'
};
const svg=kind=>`<svg viewBox="0 0 100 100" aria-hidden="true" focusable="false">${drawing[kind]}</svg>`;
const element=(tag,className,text)=>{const node=document.createElement(tag);if(className)node.className=className;if(text!==undefined)node.textContent=text;return node;};
const button=(text,label)=>{const node=element('button','',text);node.type='button';if(label)node.setAttribute('aria-label',label);return node;};

export function openInteriorRoom({load,onCommand,onCraft,onClose}={}){
 if(typeof load!=='function')throw new TypeError('Room loader required');
 const opener=document.activeElement,previousOverflow=document.body.style.overflow;
 const shade=element('div','interior-room-shade');
 const panel=element('section','interior-room');panel.setAttribute('role','dialog');panel.setAttribute('aria-modal','true');panel.setAttribute('aria-labelledby','interior-room-title');
 const head=element('header','interior-room-header'),titles=element('div');titles.append(element('small','interior-eyebrow','A LITTLE PLACE TO CALL OURS'));
 const title=element('h2','','住所装修');title.id='interior-room-title';titles.append(title,element('p','','本机装修模式 · 用农场材料，布置自己的主屋'));
 const closeButton=button('×','关闭住所装修');closeButton.className='interior-close';head.append(titles,closeButton);
 const body=element('div','interior-room-body'),left=element('section','interior-room-scene'),aside=element('aside','interior-room-tools');
 const sceneHeading=element('div','interior-scene-heading');sceneHeading.append(element('strong','','我们的主屋'),element('small','','家具可以旋转、挪动和收回'));
 const dollhouse=element('div','interior-dollhouse'),backWall=element('div','interior-back-wall');
 backWall.innerHTML='<span class="interior-window"><i></i><i></i><i></i><i></i></span><span class="interior-wall-rail"></span>';
 const floor=element('div','interior-floor'),cells=element('div','interior-cells'),items=element('div','interior-items'),previewLayer=element('div','interior-preview-layer');floor.append(cells,items,previewLayer);dollhouse.append(backWall,floor);
 const previewInfo=element('p','interior-preview-info','正在读取房间…');previewInfo.id='interior-preview-info';previewInfo.setAttribute('aria-live','polite');
 const actions=element('div','interior-selection-actions');const confirm=button('确认摆放');confirm.id='interior-place';confirm.hidden=true;const move=button('移动');move.id='interior-move';const rotate=button('旋转90°');rotate.id='interior-rotate';const reclaim=button('收回');reclaim.id='interior-reclaim';const cancel=button('取消选择');cancel.id='interior-cancel';actions.append(confirm,move,rotate,reclaim,cancel);
 left.append(sceneHeading,dollhouse,previewInfo,actions,element('small','interior-mode-note','这里是装修编辑，不包含人物行走、坐下或桌面互动。门口和全屋通路会保留。'));
 const material=element('p','interior-materials');material.id='interior-materials';
 const inventory=element('div','interior-inventory');inventory.id='interior-inventory';
 const craftDetails=element('details','interior-craft');craftDetails.append(element('summary','','家具工坊 · 用材料制作'));const recipes=element('div','interior-recipes');craftDetails.append(recipes);
 const finishes=element('details','interior-finishes');finishes.append(element('summary','','墙面与地板'));const wallOptions=element('div','interior-swatches'),floorOptions=element('div','interior-swatches');
 for(const finish of INTERIOR_WALL_FINISHES){const b=button(walls[finish]);b.dataset.interiorWall=finish;b.onclick=()=>commit({type:'wall',finish});wallOptions.append(b);}
 for(const finish of INTERIOR_FLOOR_FINISHES){const b=button(floors[finish]);b.dataset.interiorFloor=finish;b.onclick=()=>commit({type:'floor',finish});floorOptions.append(b);}
 finishes.append(element('h4','','墙面'),wallOptions,element('h4','','地板'),floorOptions);
 const feedback=element('p','interior-feedback','');feedback.id='interior-feedback';feedback.setAttribute('role','status');
 const reload=button('重新读取房间');reload.id='interior-reload';
 aside.append(element('h3','','收纳中的家具'),material,inventory,craftDetails,finishes,feedback,reload);body.append(left,aside);panel.append(head,body);shade.append(panel);document.body.append(shade);document.body.style.overflow='hidden';
 let view=null,selectedKind=null,selectedId=null,target=null,rotation=0,mode='inspect',busy=false,closed=false;
 const selected=()=>view?.room.furniture.find(item=>item.id===selectedId);
 const actors=()=>[{id:'editor-doorway',...view.room.doorway}];
 function accept(next){if(!next||!validateInteriorLayout(next.room).ok||!next.materials||!['wood','stone'].every(k=>Number.isSafeInteger(next.materials[k])&&next.materials[k]>=0))throw Error('住所或材料记录无法读取，未替换原档案。');view=next;}
 function setBusy(value){busy=value;panel.setAttribute('aria-busy',String(value));for(const b of panel.querySelectorAll('button,select'))if(b!==closeButton)b.disabled=value;if(!value&&view)render();}
 function resetSelection(){selectedKind=null;selectedId=null;target=null;rotation=0;mode='inspect';}
 function candidate(){if(!target)return null;if(mode==='place'&&selectedKind)return {type:'place',kind:selectedKind,x:target.x,y:target.y,rotation};if(mode==='move'&&selected())return {type:'move',id:selectedId,x:target.x,y:target.y};return null;}
 function preview(){
  previewLayer.replaceChildren();const item=selected(),command=candidate();confirm.hidden=!command;confirm.disabled=busy||!command;move.hidden=!item;reclaim.hidden=!item;rotate.hidden=!(item||mode==='place'&&selectedKind);cancel.hidden=!selectedKind&&!selectedId;
  move.disabled=busy;reclaim.disabled=busy;rotate.disabled=busy;cancel.disabled=busy;
  if(!command){previewInfo.textContent=mode==='place'?`已选择${names[selectedKind]} · 点击空地预览，随后确认摆放。`:mode==='move'?'点击新的位置预览，随后确认移动。':item?`已选择${names[item.kind]} · 可移动、旋转或收回。`:'从收纳中选择家具，或点选房间里的家具。';return;}
  const result=applyInteriorLayout(view.room,command,{homeId:view.room.homeId,expectedRevision:view.room.revision,actors:actors()}),kind=command.kind||item.kind,angle=command.rotation??item.rotation;
  const ghost=makeFurniture({...command,id:'preview',kind,rotation:angle},true);ghost.classList.add(result.ok?'is-valid':'is-invalid');previewLayer.append(ghost);
  confirm.textContent=mode==='move'?'确认移动':'确认摆放';confirm.disabled=busy||!result.ok||typeof onCommand!=='function';previewInfo.textContent=result.ok?`${names[kind]} · 位置可用，确认后保存。`:(messages[result.code]||'这个位置暂不可用。');
 }
 function makeFurniture(item,ghost=false){
  const spec=INTERIOR_CATALOG[item.kind],turned=item.rotation%180!==0,w=turned?spec.height:spec.width,h=turned?spec.width:spec.height;
  const node=ghost?element('div'):button('',`${names[item.kind]}，${item.x+1}列${item.y+1}行`);node.className='interior-furniture'+(ghost?' is-preview':'');node.dataset.kind=item.kind;
  node.style.left=`${item.x/view.room.width*100}%`;node.style.top=`${item.y/view.room.height*100}%`;node.style.width=`${w/view.room.width*100}%`;node.style.height=`${h/view.room.height*100}%`;node.style.zIndex=spec.layer==='rug'?'1':String(3+item.y+h);
  node.innerHTML=svg(item.kind);node.firstElementChild.style.transform=`rotate(${item.rotation}deg)`;
  if(!ghost){node.dataset.interiorItem=item.id;node.setAttribute('aria-pressed',String(selectedId===item.id));node.disabled=busy;node.onclick=event=>{if(busy)return;if(mode==='place'||mode==='move'){const rect=floor.getBoundingClientRect(),x=Math.floor((event.clientX-rect.left)/rect.width*view.room.width),y=Math.floor((event.clientY-rect.top)/rect.height*view.room.height);if(x>=0&&y>=0&&x<view.room.width&&y<view.room.height){target={x,y};preview();}return;}selectedId=item.id;selectedKind=null;target=null;mode='inspect';renderItems();preview();};}
  return node;
 }
 function renderItems(){items.replaceChildren();for(const item of [...view.room.furniture].sort((a,b)=>(INTERIOR_CATALOG[a.kind].layer==='rug'?-1:0)-(INTERIOR_CATALOG[b.kind].layer==='rug'?-1:0)||a.y-b.y))items.append(makeFurniture(item));}
 function render(){
  if(!view||closed)return;const room=view.room;material.textContent=`农场材料 · 木材 ${view.materials.wood} · 石材 ${view.materials.stone}`;
  dollhouse.dataset.wall=room.wallFinish;floor.dataset.floor=room.floorFinish;floor.style.aspectRatio=`${room.width}/${room.height}`;cells.style.gridTemplateColumns=`repeat(${room.width},1fr)`;cells.style.gridTemplateRows=`repeat(${room.height},1fr)`;
  cells.replaceChildren();for(let y=0;y<room.height;y++)for(let x=0;x<room.width;x++){const door=x===room.doorway.x&&y===room.doorway.y,b=button('',`地板 ${x+1}列 ${y+1}行${door?'，门口保留':''}`);b.dataset.interiorCell=`${x},${y}`;b.dataset.roomX=String(x);b.dataset.roomY=String(y);b.className='interior-cell'+(door?' is-doorway':'');b.disabled=busy;if(door){const span=element('span','','入口');b.append(span);}b.onclick=()=>{if(busy)return;target={x,y};preview();};cells.append(b);}
  renderItems();inventory.replaceChildren();recipes.replaceChildren();
  for(const kind of Object.keys(INTERIOR_CATALOG)){
   const count=room.inventory[kind],b=button('',`选择${names[kind]}，库存${count}`);b.dataset.interiorKind=kind;b.className='interior-inventory-item';b.innerHTML=svg(kind);b.append(element('strong','',names[kind]),element('span','',`收纳 ${count}`));b.disabled=busy||count<1;b.setAttribute('aria-pressed',String(selectedKind===kind));b.onclick=()=>{if(busy)return;selectedKind=kind;selectedId=null;rotation=0;target=null;mode='place';renderItems();for(const option of inventory.querySelectorAll('button'))option.setAttribute('aria-pressed',String(option===b));preview();};inventory.append(b);
   const cost=INTERIOR_RECIPES[kind],row=element('div','interior-recipe'),craft=button(`制作${names[kind]}`);craft.dataset.interiorCraft=kind;craft.disabled=busy||typeof onCraft!=='function'||view.materials.wood<cost.wood||view.materials.stone<cost.stone;craft.onclick=()=>perform(()=>onCraft(kind,room.revision),`${names[kind]}已制作，放入收纳。`);row.append(element('span','',`${names[kind]} · 木材${cost.wood}${cost.stone?' 石材'+cost.stone:''}`),craft);recipes.append(row);
  }
  for(const b of wallOptions.children){b.disabled=busy||typeof onCommand!=='function';b.setAttribute('aria-pressed',String(b.dataset.interiorWall===room.wallFinish));}
  for(const b of floorOptions.children){b.disabled=busy||typeof onCommand!=='function';b.setAttribute('aria-pressed',String(b.dataset.interiorFloor===room.floorFinish));}
  reload.disabled=busy;preview();
 }
 async function perform(action,success){
  if(closed||busy)return;setBusy(true);feedback.textContent='正在核对最新材料和房间…';
  try{const fresh=await action();if(closed)return;accept(fresh);resetSelection();feedback.textContent=success;}
  catch(error){if(closed)return;feedback.textContent=messages[error?.code]||error?.message||'未保存，原存档保留。';try{const refreshed=await load();if(!closed){accept(refreshed);resetSelection();}}catch{/* Keep the last valid view, never repair or overwrite storage. */}}
  finally{if(!closed)setBusy(false);}
 }
 function commit(command){if(!view||typeof onCommand!=='function')return;const result=applyInteriorLayout(view.room,command,{homeId:view.room.homeId,expectedRevision:view.room.revision,actors:actors()});if(!result.ok){feedback.textContent=messages[result.code]||'操作不可用。';return;}const revision=view.room.revision;perform(()=>onCommand(command,revision),'房间已保存。');}
 confirm.onclick=()=>{const command=candidate();if(command)commit(command);};
 move.onclick=()=>{if(busy||!selected())return;mode='move';target=null;preview();};
 rotate.onclick=()=>{if(busy)return;if(mode==='place'&&selectedKind){rotation=(rotation+90)%360;preview();}else if(selected())commit({type:'rotate',id:selectedId,rotation:(selected().rotation+90)%360});};
 reclaim.onclick=()=>{if(selected())commit({type:'reclaim',id:selectedId});};cancel.onclick=()=>{resetSelection();renderItems();preview();};
 reload.onclick=()=>perform(()=>load(),'已读取最新房间。');
 function close(){if(closed)return;closed=true;document.removeEventListener('keydown',keyboard,true);shade.remove();document.body.style.overflow=previousOverflow;opener?.isConnected&&opener.focus();onClose?.();}
 function keyboard(event){if(event.key==='Escape'){event.preventDefault();event.stopImmediatePropagation();close();return;}if(!shade.contains(event.target))return;if(event.key==='Tab'){const focusable=[...panel.querySelectorAll('button:not(:disabled),summary')].filter(n=>n.getClientRects().length);const first=focusable[0],last=focusable.at(-1);if(event.shiftKey&&document.activeElement===first){event.preventDefault();last?.focus();}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first?.focus();}}if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','w','a','s','d','W','A','S','D',' '].includes(event.key))event.stopPropagation();}
 closeButton.onclick=close;shade.addEventListener('pointerdown',e=>e.stopPropagation());shade.addEventListener('pointerup',e=>e.stopPropagation());document.addEventListener('keydown',keyboard,true);closeButton.focus();
 perform(()=>load(),'先制作或选择一件家具，慢慢布置属于你们的家。');
 return Object.freeze({close});
}
