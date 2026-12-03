/** Local room editor. The caller owns every authoritative read and write.
 * Callbacks return a fresh {room,materials} view; previews never spend items.
 * Visit mode offers local tile navigation; furniture interaction and multiplayer remain separate integrations.
 */
import {INTERIOR_CATALOG,INTERIOR_WALL_FINISHES,INTERIOR_FLOOR_FINISHES,applyInteriorLayout,validateInteriorLayout} from './interior-layout.mjs';
import {INTERIOR_RECIPES} from './building-store.mjs';
import './interior-room.css';
import furnitureAtlas from '../assets/2d/interiors/cottage-furniture-atlas-v1.webp';
import visitorFront from '../assets/2d/avatar-male.webp';
import visitorBack from '../assets/2d/avatar-male-idle-back.webp';
import visitorSide from '../assets/2d/avatar-male-idle-side.webp';
import visitorWalkFront from '../assets/2d/avatar-male-walk-front.webp';
import visitorWalkBack from '../assets/2d/avatar-male-walk-back.webp';
import visitorWalkSide from '../assets/2d/avatar-male-walk.webp';

const names={bench:'木长椅',chair:'木椅',table:'餐桌',bed:'双人床',planter:'花箱',lantern:'小台灯',rug:'编织地毯'};
const walls={cream:'奶油白',sage:'鼠尾草绿',blush:'蔷薇粉'},floors={oak:'暖橡木',maple:'浅枫木',stone:'石砖'};
const messages={INVALID_STATE:'房间档案无法读取，原存档已保留。',HOME_MISMATCH:'住所已变化，请重新打开装修。',REVISION_CONFLICT:'房间已经更新，请重新选择。',INVALID_ACTORS:'无法确认门口预留位置。',ITEM_UNAVAILABLE:'先用材料制作这件家具。',OUT_OF_BOUNDS:'家具超出房间边界，请换个位置或旋转。',DOORWAY_BLOCKED:'请留出门口，家具不能放在这里。',OVERLAP:'这里已经有同层家具。',ROOM_PARTITIONED:'这样会隔断房间，请为地面留出连通的通路。',ACTOR_BLOCKED:'请保留门口和预留位置。',INVENTORY_LIMIT:'这件家具的收纳数量已达上限。',NOT_FOUND:'家具已变化，请重新选择。',INVALID_COMMAND:'操作参数无效。',ITEM_LIMIT:'家具数量已达上限。',REVISION_LIMIT:'存档版本已达上限。'};
const atlasCell={bench:[0,0],chair:[1,0],table:[2,0],bed:[3,0],planter:[0,1],lantern:[1,1],rug:[2,1]};
const svg=kind=>{const [col,row]=atlasCell[kind];return `<span class="interior-art" aria-hidden="true" style="background-image:url('${furnitureAtlas}');background-position:${col*100/3}% ${row*100}%"></span>`;};
const element=(tag,className,text)=>{const node=document.createElement(tag);if(className)node.className=className;if(text!==undefined)node.textContent=text;return node;};
const button=(text,label)=>{const node=element('button','',text);node.type='button';if(label)node.setAttribute('aria-label',label);return node;};

export function openInteriorRoom({load,onCommand,onCraft,onClose}={}){
 if(typeof load!=='function')throw new TypeError('Room loader required');
 const opener=document.activeElement,previousOverflow=document.body.style.overflow;
 const shade=element('div','interior-room-shade');
 const panel=element('section','interior-room');panel.setAttribute('role','dialog');panel.setAttribute('aria-modal','true');panel.setAttribute('aria-labelledby','interior-room-title');
 const head=element('header','interior-room-header'),titles=element('div');titles.append(element('small','interior-eyebrow','A LITTLE PLACE TO CALL OURS'));
 const title=element('h2','','我们的主屋');title.id='interior-room-title';const subtitle=element('p','','点击地面在家里走走，从门口回到农场。');titles.append(title,subtitle);
 const editButton=button('装修','开始装修');editButton.className='interior-edit-toggle';editButton.id='interior-edit-toggle';
 const closeButton=button('×','走出屋子');closeButton.className='interior-close';const headerControls=element('div','interior-header-controls');headerControls.append(editButton,closeButton);head.append(titles,headerControls);
 const body=element('div','interior-room-body'),left=element('section','interior-room-scene'),aside=element('aside','interior-room-tools');
 const sceneHeading=element('div','interior-scene-heading'),sceneHelp=element('small','','点击地面走动，点击门口回到农场');sceneHeading.append(element('strong','','慢慢过日子'),sceneHelp);
 const dollhouse=element('div','interior-dollhouse'),backWall=element('div','interior-back-wall');
 backWall.innerHTML='<span class="interior-window"><i></i><i></i><i></i><i></i></span><span class="interior-wall-rail"></span>';
 const floor=element('div','interior-floor'),cells=element('div','interior-cells'),items=element('div','interior-items'),previewLayer=element('div','interior-preview-layer');floor.append(cells,items,previewLayer);dollhouse.append(backWall,floor);
 const previewInfo=element('p','interior-preview-info','正在读取房间…');previewInfo.id='interior-preview-info';previewInfo.setAttribute('aria-live','polite');
 const actions=element('div','interior-selection-actions');const confirm=button('确认摆放');confirm.id='interior-place';confirm.hidden=true;const move=button('移动');move.id='interior-move';const rotate=button('旋转90°');rotate.id='interior-rotate';const reclaim=button('收回');reclaim.id='interior-reclaim';const cancel=button('取消选择');cancel.id='interior-cancel';actions.append(confirm,move,rotate,reclaim,cancel);
 const visitHint=element('p','interior-visit-hint','点击一处空地，去屋里看看。');visitHint.id='interior-visit-hint';visitHint.setAttribute('role','status');
 const modeNote=element('small','interior-mode-note','用已有材料制作家具，自由摆放。门口、人物位置和全屋通路会保留。');
 left.append(sceneHeading,dollhouse,visitHint,previewInfo,actions,modeNote);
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
 let view=null,selectedKind=null,selectedId=null,target=null,rotation=0,mode='inspect',screenMode='visit',busy=false,closed=false;
 let visitor=null,route=[],animationId=0,lastFrame=0,exitAfterWalk=false,visitorFacing='front',visitorLeft=false,visitorFrame=0;
 const visitorNode=element('div','interior-visitor'),visitorImage=element('img');visitorImage.src=visitorFront;visitorImage.alt='在屋里的你';visitorImage.draggable=false;const visitorSprite=element('span','interior-visitor-sprite');visitorSprite.setAttribute('aria-hidden','true');visitorSprite.hidden=true;visitorSprite.style.backgroundSize='400% 100%';visitorNode.append(visitorImage,visitorSprite);
 const selected=()=>view?.room.furniture.find(item=>item.id===selectedId);
 const actors=()=>visitor?[{id:'local-editor',x:Math.round(visitor.x),y:Math.round(visitor.y)}]:[];
 function blockedTiles(room){const blocked=new Set();for(const item of room.furniture){const spec=INTERIOR_CATALOG[item.kind];if(spec.layer!=='solid')continue;const turned=item.rotation%180!==0,w=turned?spec.height:spec.width,h=turned?spec.width:spec.height;for(let y=item.y;y<item.y+h;y++)for(let x=item.x;x<item.x+w;x++)blocked.add(`${x},${y}`);}return blocked;}
 function accept(next){
  if(!next||!validateInteriorLayout(next.room).ok||!next.materials||!['wood','stone'].every(k=>Number.isSafeInteger(next.materials[k])&&next.materials[k]>=0))throw Error('住所或材料记录无法读取，未替换原档案。');
  if(visitor&&blockedTiles(next.room).has(`${Math.round(visitor.x)},${Math.round(visitor.y)}`))throw Error('人物所在的位置已变化，请走出屋子后重新进入。');
  view=next;if(!visitor)visitor={...next.room.doorway};
 }
 function drawVisitor(){
  if(!view||!visitor)return;const moving=route.length>0;
  visitorNode.style.left=`${(visitor.x+.5)/view.room.width*100}%`;visitorNode.style.top=`${(visitor.y+1)/view.room.height*100}%`;visitorNode.style.width=`${1.05/view.room.width*100}%`;visitorNode.style.zIndex=String(4+Math.floor(visitor.y));
  visitorNode.dataset.x=String(visitor.x);visitorNode.dataset.y=String(visitor.y);visitorNode.dataset.moving=String(moving);visitorNode.dataset.direction=visitorFacing;visitorNode.dataset.frame=String(moving?visitorFrame:0);
  const flip=visitorFacing==='side'&&visitorLeft?'scaleX(-1)':'';visitorImage.style.transform=flip;visitorSprite.style.transform=flip;
  visitorImage.src=visitorFacing==='back'?visitorBack:visitorFacing==='side'?visitorSide:visitorFront;
  visitorSprite.style.backgroundImage=`url('${visitorFacing==='back'?visitorWalkBack:visitorFacing==='side'?visitorWalkSide:visitorWalkFront}')`;
  visitorSprite.style.backgroundPosition=`${visitorFrame*100/3}% 0`;visitorSprite.hidden=!moving;visitorImage.hidden=moving;
 }
 function stopWalking(){route=[];exitAfterWalk=false;lastFrame=0;if(animationId)cancelAnimationFrame(animationId);animationId=0;drawVisitor();}
 function walkFrame(now){
  animationId=0;if(closed||screenMode!=='visit'||!route.length)return;
  const dt=lastFrame?Math.min((now-lastFrame)/1000,.05):0;lastFrame=now;const target=route[0],dx=target.x-visitor.x,dy=target.y-visitor.y,distance=Math.hypot(dx,dy),step=dt*3.5;
  if(Math.abs(dy)>Math.abs(dx))visitorFacing=dy<0?'back':'front';else if(Math.abs(dx)>.001){visitorFacing='side';visitorLeft=dx<0;}
  // These are the existing four-frame walk sheets used by the farm scene.
  visitorFrame=matchMedia('(prefers-reduced-motion: reduce)').matches?0:Math.floor(now/140)%4;
  if(distance<=step||distance<.001){visitor={...target};route.shift();}else{visitor.x+=dx/distance*step;visitor.y+=dy/distance*step;}
  drawVisitor();if(route.length)animationId=requestAnimationFrame(walkFrame);else{lastFrame=0;if(exitAfterWalk){close();return;}visitHint.textContent='到了，在自己的家里慢慢逛。';}
 }
 function walkTo(x,y){
  if(busy||closed||screenMode!=='visit'||!visitor)return;
  const room=view.room,blocked=blockedTiles(room),destination={x,y};if(blocked.has(`${x},${y}`)){visitHint.textContent='这里摆着家具，点旁边的空地走过去。';return;}
  // Keep any in-flight adjacent-cell segment before changing its route so a
  // click during a turn cannot cut diagonally through a furniture corner.
  const start=route[0]??{x:Math.round(visitor.x),y:Math.round(visitor.y)},startKey=`${start.x},${start.y}`,goal=`${x},${y}`,queue=[start],previous=new Map([[startKey,null]]);
  for(let i=0;i<queue.length&&!previous.has(goal);i++){const p=queue[i];for(const [dx,dy] of [[0,-1],[1,0],[0,1],[-1,0]]){const n={x:p.x+dx,y:p.y+dy},id=`${n.x},${n.y}`;if(n.x<0||n.y<0||n.x>=room.width||n.y>=room.height||blocked.has(id)||previous.has(id))continue;previous.set(id,p);queue.push(n);}}
  if(!previous.has(goal)){visitHint.textContent='这边暂时走不过去，换一处空地试试。';return;}
  const path=[];let cell=destination;while(`${cell.x},${cell.y}`!==startKey){path.unshift(cell);cell=previous.get(`${cell.x},${cell.y}`);}
  if(Math.hypot(visitor.x-start.x,visitor.y-start.y)>.001)path.unshift(start);
  if(animationId)cancelAnimationFrame(animationId);animationId=0;route=path;lastFrame=0;exitAfterWalk=x===room.doorway.x&&y===room.doorway.y;
  if(!route.length){if(exitAfterWalk)close();else visitHint.textContent='就在这里，慢慢看看。';return;}
  visitHint.textContent=exitAfterWalk?'走到门口，回农场去。':'正在走过去…';drawVisitor();animationId=requestAnimationFrame(walkFrame);
 }
 function updateMode(){panel.dataset.mode=screenMode;aside.hidden=screenMode!=='edit';actions.hidden=screenMode!=='edit';previewInfo.hidden=screenMode!=='edit';modeNote.hidden=screenMode!=='edit';visitHint.hidden=screenMode!=='visit';title.textContent=screenMode==='edit'?'住所装修':'我们的主屋';subtitle.textContent=screenMode==='edit'?'用农场材料，布置自己的主屋。':'点击地面在家里走走，从门口回到农场。';sceneHelp.textContent=screenMode==='edit'?'家具可以旋转、挪动和收回':'点击地面走动，点击门口回到农场';editButton.textContent=screenMode==='edit'?'完成装修':'装修';editButton.setAttribute('aria-label',screenMode==='edit'?'完成装修，回到屋内':'开始装修');editButton.disabled=busy;}
 editButton.onclick=()=>{if(busy||!view)return;stopWalking();screenMode=screenMode==='visit'?'edit':'visit';resetSelection();render();};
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
  if(!ghost){node.dataset.interiorItem=item.id;node.setAttribute('aria-pressed',String(selectedId===item.id));node.disabled=busy;node.onclick=event=>{if(busy)return;if(screenMode==='visit'){if(spec.layer==='rug'){const rect=floor.getBoundingClientRect();walkTo(Math.min(view.room.width-1,Math.max(0,Math.floor((event.clientX-rect.left)/rect.width*view.room.width))),Math.min(view.room.height-1,Math.max(0,Math.floor((event.clientY-rect.top)/rect.height*view.room.height))));}else visitHint.textContent='可以走到旁边看看；摆放位置可以在装修里调整。';return;}if(mode==='place'||mode==='move'){const rect=floor.getBoundingClientRect(),x=Math.floor((event.clientX-rect.left)/rect.width*view.room.width),y=Math.floor((event.clientY-rect.top)/rect.height*view.room.height);if(x>=0&&y>=0&&x<view.room.width&&y<view.room.height){target={x,y};preview();}return;}selectedId=item.id;selectedKind=null;target=null;mode='inspect';renderItems();preview();};}
  return node;
 }
 function renderItems(){items.replaceChildren();for(const item of [...view.room.furniture].sort((a,b)=>(INTERIOR_CATALOG[a.kind].layer==='rug'?-1:0)-(INTERIOR_CATALOG[b.kind].layer==='rug'?-1:0)||a.y-b.y))items.append(makeFurniture(item));items.append(visitorNode);drawVisitor();}
 function render(){
  if(!view||closed)return;updateMode();const room=view.room;material.textContent=`农场材料 · 木材 ${view.materials.wood} · 石材 ${view.materials.stone}`;
  dollhouse.dataset.wall=room.wallFinish;floor.dataset.floor=room.floorFinish;floor.style.aspectRatio=`${room.width}/${room.height}`;cells.style.gridTemplateColumns=`repeat(${room.width},1fr)`;cells.style.gridTemplateRows=`repeat(${room.height},1fr)`;
  cells.replaceChildren();for(let y=0;y<room.height;y++)for(let x=0;x<room.width;x++){const door=x===room.doorway.x&&y===room.doorway.y,b=button('',`地板 ${x+1}列 ${y+1}行${door?'，门口保留':''}`);b.dataset.interiorCell=`${x},${y}`;b.dataset.roomX=String(x);b.dataset.roomY=String(y);b.className='interior-cell'+(door?' is-doorway':'');b.disabled=busy;if(door){const span=element('span','','入口');b.append(span);}b.onclick=()=>{if(busy)return;if(screenMode==='visit'){walkTo(x,y);return;}target={x,y};preview();};cells.append(b);}
  renderItems();inventory.replaceChildren();recipes.replaceChildren();
  for(const kind of Object.keys(INTERIOR_CATALOG)){
   const count=room.inventory[kind],b=button('',`选择${names[kind]}，库存${count}`);b.dataset.interiorKind=kind;b.className='interior-inventory-item';b.innerHTML=svg(kind);b.append(element('strong','',names[kind]),element('span','',`收纳 ${count}`));b.disabled=busy||count<1;b.setAttribute('aria-pressed',String(selectedKind===kind));b.onclick=()=>{if(busy)return;selectedKind=kind;selectedId=null;rotation=0;target=null;mode='place';renderItems();for(const option of inventory.querySelectorAll('button'))option.setAttribute('aria-pressed',String(option===b));preview();};inventory.append(b);
   const cost=INTERIOR_RECIPES[kind],row=element('div','interior-recipe'),craft=button(`制作${names[kind]}`);craft.dataset.interiorCraft=kind;craft.disabled=busy||typeof onCraft!=='function'||view.materials.wood<cost.wood||view.materials.stone<cost.stone;craft.onclick=()=>{if(screenMode==='edit')perform(()=>onCraft(kind,room.revision),`${names[kind]}已制作，放入收纳。`);};row.append(element('span','',`${names[kind]} · 木材${cost.wood}${cost.stone?' 石材'+cost.stone:''}`),craft);recipes.append(row);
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
 function commit(command){if(!view||busy||screenMode!=='edit'||typeof onCommand!=='function')return;const result=applyInteriorLayout(view.room,command,{homeId:view.room.homeId,expectedRevision:view.room.revision,actors:actors()});if(!result.ok){feedback.textContent=messages[result.code]||'操作不可用。';return;}const revision=view.room.revision;perform(()=>onCommand(command,revision),'房间已保存。');}
 confirm.onclick=()=>{const command=candidate();if(command)commit(command);};
 move.onclick=()=>{if(busy||!selected())return;mode='move';target=null;preview();};
 rotate.onclick=()=>{if(busy)return;if(mode==='place'&&selectedKind){rotation=(rotation+90)%360;preview();}else if(selected())commit({type:'rotate',id:selectedId,rotation:(selected().rotation+90)%360});};
 reclaim.onclick=()=>{if(selected())commit({type:'reclaim',id:selectedId});};cancel.onclick=()=>{resetSelection();renderItems();preview();};
 reload.onclick=()=>perform(()=>load(),'已读取最新房间。');
 function close(){if(closed)return;closed=true;stopWalking();document.removeEventListener('keydown',keyboard,true);shade.remove();document.body.style.overflow=previousOverflow;opener?.isConnected&&opener.focus();onClose?.();}
 function keyboard(event){if(event.key==='Escape'){event.preventDefault();event.stopImmediatePropagation();close();return;}if(!shade.contains(event.target))return;if(event.key==='Tab'){const focusable=[...panel.querySelectorAll('button:not(:disabled),summary')].filter(n=>n.getClientRects().length);const first=focusable[0],last=focusable.at(-1);if(event.shiftKey&&document.activeElement===first){event.preventDefault();last?.focus();}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first?.focus();}}if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','w','a','s','d','W','A','S','D',' '].includes(event.key))event.stopPropagation();}
 closeButton.onclick=close;shade.addEventListener('pointerdown',e=>e.stopPropagation());shade.addEventListener('pointerup',e=>e.stopPropagation());document.addEventListener('keydown',keyboard,true);closeButton.focus();
 updateMode();perform(()=>load(),'欢迎回家，点击地面在屋里走走。');
 return Object.freeze({close,getActors:()=>closed?[]:actors().map(actor=>({...actor}))});
}
