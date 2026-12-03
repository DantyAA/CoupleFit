/** Review a rectangular house plan. Persistence, actor safety and the material
 * ledger remain owned by the injected transaction adapter. */
import {HOUSE_TEMPLATES,HOUSE_ROOFS,HOUSE_WALLS,validateHouseDesign,houseConstructionCost} from './house-design.mjs';
import './house-construction-controls.css';

const roofNames={terracotta:'陶土红',sage:'鼠尾草绿',slate:'石板灰'},wallNames={cream:'奶油白',sage:'鼠尾草绿',blush:'蔷薇粉'};
const roofColors={terracotta:'#ad6652',sage:'#83977d',slate:'#747c89'},wallColors={cream:'#eee0c4',sage:'#c6d0b7',blush:'#e5c7be'};
const templateNames={legacy:'经典小屋',snug:'林间小屋',family:'家庭农舍'};
const messages={REVISION_CONFLICT:'房屋或材料已经变化，请重新读取后确认。',INSUFFICIENT_MATERIALS:'材料不足，请先收集所需的木材和石材。',OUT_OF_BOUNDS:'现有家具超出新房间，请先调整摆放。',DOORWAY_BLOCKED:'新入口被家具挡住，请先留出通路。',ACTOR_BLOCKED:'人物位置受影响，请先离开施工位置。',KITCHEN_OCCUPIED:'厨房仍有食材或餐点，请先收好再改建。',ROOM_PARTITIONED:'现有摆放会隔断房间，请先调整家具。'};
const el=(tag,cls,text)=>{const node=document.createElement(tag);if(cls)node.className=cls;if(text!==undefined)node.textContent=text;return node;};
const button=(text,label)=>{const node=el('button','',text);node.type='button';if(label)node.setAttribute('aria-label',label);return node;};
const uint=value=>Number.isSafeInteger(value)&&value>=0;
let serial=0;

export function openHouseConstruction({load,onBuild,onClose=()=>{}}={}){
 if(typeof load!=='function'||typeof onBuild!=='function'||typeof onClose!=='function')throw new TypeError('House blueprint callbacks required');
 const previousFocus=document.activeElement,dialog=el('dialog','house-blueprint'),titleId=`house-blueprint-title-${++serial}`;
 dialog.setAttribute('aria-labelledby',titleId);dialog.dataset.houseBlueprint='';
 const header=el('header','house-blueprint-header'),heading=el('div'),eyebrow=el('small','','主屋 · 建造图纸'),title=el('h2','','把小屋建成你们的样子');title.id=titleId;heading.append(eyebrow,title);
 const closeButton=button('关闭','关闭房屋建造图纸');closeButton.className='house-blueprint-close';header.append(heading,closeButton);
 const body=el('div','house-blueprint-body'),intro=el('p','house-blueprint-intro','选择矩形房型，调整室内格数和配色。图纸确认后才会扣除材料。');
 const templates=el('div','house-blueprint-templates');templates.setAttribute('aria-label','房型方案');const templateButtons=new Map();
 for(const [key,design] of Object.entries(HOUSE_TEMPLATES)){
  const choice=button('');choice.dataset.houseTemplate=key;choice.append(el('strong','',templateNames[key]??key),el('span','',`${design.width} × ${design.depth} 格`));templateButtons.set(key,choice);templates.append(choice);
 }
 const preview=el('figure','house-blueprint-preview');preview.setAttribute('aria-label','矩形房屋方案示意');const drawing=el('div','house-blueprint-drawing'),caption=el('figcaption');preview.append(drawing,caption);
 const fields=el('fieldset','house-blueprint-dimensions');fields.append(el('legend','','室内尺寸'));
 const widthLabel=el('label','', '宽度'),widthInput=el('input');Object.assign(widthInput,{type:'number',min:'6',max:'16',step:'1',inputMode:'numeric'});widthInput.dataset.houseWidth='';widthInput.setAttribute('aria-label','室内宽度（6至16格）');widthLabel.append(widthInput,el('small','','6–16 格'));
 const depthLabel=el('label','','进深'),depthInput=el('input');Object.assign(depthInput,{type:'number',min:'6',max:'12',step:'1',inputMode:'numeric'});depthInput.dataset.houseDepth='';depthInput.setAttribute('aria-label','室内进深（6至12格）');depthLabel.append(depthInput,el('small','','6–12 格'));fields.append(widthLabel,depthLabel);
 const roofField=el('fieldset','house-blueprint-colors'),wallField=el('fieldset','house-blueprint-colors');roofField.append(el('legend','','屋顶'));wallField.append(el('legend','','外墙'));
 const roofButtons=new Map(),wallButtons=new Map();
 for(const [values,names,colors,host,map,key] of [[HOUSE_ROOFS,roofNames,roofColors,roofField,roofButtons,'roof'],[HOUSE_WALLS,wallNames,wallColors,wallField,wallButtons,'wall']])for(const value of values){const choice=button(names[value]);choice.dataset[key==='roof'?'houseRoof':'houseWall']=value;choice.style.setProperty('--house-swatch',colors[value]);host.append(choice);map.set(value,choice);}
 const bill=el('section','house-blueprint-bill');bill.setAttribute('aria-label','本次建造用料');const billTitle=el('strong','','本次用料'),costText=el('p'),balanceText=el('p'),shortage=el('p','house-blueprint-shortage');shortage.setAttribute('aria-live','polite');bill.append(billTitle,costText,balanceText,shortage);
 const note=el('p','house-blueprint-note','扩大按新增面积用料；换屋顶、外墙另计。缩小不会返还材料，现有家具、入口和厨房占用仍需通过施工校验。');
 body.append(intro,templates,preview,fields,roofField,wallField,bill,note);
 const footer=el('footer','house-blueprint-footer'),feedback=el('p','house-blueprint-feedback');feedback.setAttribute('role','status');feedback.setAttribute('aria-live','polite');feedback.id=`house-blueprint-feedback-${serial}`;
 const footerTotal=el('p','house-blueprint-total');footerTotal.dataset.houseTotal='';
 const footerActions=el('div','house-blueprint-actions'),reload=button('重新读取'),confirm=button('确认建造');reload.dataset.houseReload='';confirm.dataset.houseBuild='';footerActions.append(reload,confirm);footer.append(footerTotal,feedback,footerActions);dialog.append(header,body,footer);document.body.append(dialog);
 let closed=false,busy=false,generation=0,view=null,draft=null,requiresRefresh=false;
 const active=token=>!closed&&generation===token&&!document.hidden&&document.hasFocus();
 function accept(next){if(!next||!validateHouseDesign(next.design)||!next.room||!uint(next.room.revision)||!uint(next.buildingRevision)||!next.materials||!uint(next.materials.wood)||!uint(next.materials.stone))throw Error('房屋档案无法读取，现有记录已保留。');view=next;draft={...next.design};widthInput.value=String(draft.width);depthInput.value=String(draft.depth);requiresRefresh=false;}
 function readDraft(){if(!draft)return null;const next={...draft,width:Number(widthInput.value),depth:Number(depthInput.value)};return widthInput.value!==''&&depthInput.value!==''&&validateHouseDesign(next)?next:null;}
 function draw(design){
  if(!design){drawing.replaceChildren();caption.textContent='输入有效的整数尺寸后显示方案。';return;}
  const width=design.width*12,depth=design.depth*9,x=130-width/2,y=140-depth/2;
  // A dimensional blueprint, deliberately separate from the in-game art.
  drawing.innerHTML=`<svg viewBox="0 0 260 230" role="img" aria-label="${design.width}乘${design.depth}格矩形房屋示意"><defs><pattern id="house-grid-${serial}" width="12" height="9" patternUnits="userSpaceOnUse"><path d="M12 0H0V9" fill="none" stroke="#a49a7c" stroke-opacity=".35" stroke-width=".6"/></pattern></defs><rect x="${x+5}" y="${y+5}" width="${width}" height="${depth}" rx="3" fill="#76654f" opacity=".10"/><rect x="${x}" y="${y}" width="${width}" height="${depth}" rx="3" fill="${wallColors[design.wall]}" stroke="#86714f" stroke-width="2"/><rect x="${x+4}" y="${y+4}" width="${width-8}" height="${depth-8}" fill="url(#house-grid-${serial})"/><path d="M${x} ${y-12}L130 ${Math.max(15,y-53)}L${x+width} ${y-12}Z" fill="${roofColors[design.roof]}" stroke="#7f6a51" stroke-width="2"/><path d="M${x} ${y-8}H${x+width}" stroke="${roofColors[design.roof]}" stroke-width="7" stroke-linecap="round"/><path d="M120 ${y+depth}H140" stroke="#f9f0d8" stroke-width="5"/><path d="M${x} ${y+depth+15}H${x+width}M${x} ${y+depth+11}V${y+depth+19}M${x+width} ${y+depth+11}V${y+depth+19}" stroke="#8d805f" fill="none"/><text x="130" y="${y+depth+30}" text-anchor="middle" fill="#746547" font-size="10">${design.width} 格</text><text x="${x-8}" y="${y+depth/2}" text-anchor="end" fill="#746547" font-size="10">${design.depth} 格</text></svg>`;
  caption.textContent=`室内 ${design.width} × ${design.depth} 格 · ${design.width*design.depth} 格面积 · 方案示意`;
 }
 function render(){
  const next=readDraft(),locked=busy||!view||requiresRefresh;
  for(const control of [...templateButtons.values(),widthInput,depthInput,...roofButtons.values(),...wallButtons.values()])control.disabled=locked;
  reload.disabled=busy;dialog.setAttribute('aria-busy',String(busy));draw(next);
  for(const [key,choice] of templateButtons)choice.setAttribute('aria-pressed',String(Boolean(next)&&Object.keys(HOUSE_TEMPLATES[key]).every(field=>next[field]===HOUSE_TEMPLATES[key][field])));
  for(const [value,choice] of roofButtons)choice.setAttribute('aria-pressed',String(next?.roof===value));for(const [value,choice] of wallButtons)choice.setAttribute('aria-pressed',String(next?.wall===value));
  if(!view||!next){footerTotal.textContent='本次用料待确认';costText.textContent='用料待确认';balanceText.textContent=view?`现有木材 ${view.materials.wood} · 石材 ${view.materials.stone}`:'正在读取房屋与材料…';shortage.textContent=view?'宽度须为 6–16、进深须为 6–12 的整数。':'';confirm.disabled=true;return;}
  const cost=houseConstructionCost(view.design,next),wood=Math.max(0,cost.wood-view.materials.wood),stone=Math.max(0,cost.stone-view.materials.stone),changed=Object.keys(next).some(key=>next[key]!==view.design[key]);
  footerTotal.textContent=`本次结算：木材 ${cost.wood} · 石材 ${cost.stone}${wood||stone?`；还差${wood?`木材 ${wood}`:''}${wood&&stone?'、':''}${stone?`石材 ${stone}`:''}`:''}`;costText.textContent=`木材 ${cost.wood} · 石材 ${cost.stone}`;balanceText.textContent=`现有木材 ${view.materials.wood} · 石材 ${view.materials.stone}`;shortage.textContent=wood||stone?`还差${wood?`木材 ${wood}`:''}${wood&&stone?'、':''}${stone?`石材 ${stone}`:''}，先收集材料再建造。`:changed?'材料足够，确认后一次扣除。':'当前方案与已建房屋相同。';
  confirm.disabled=locked||!changed||wood>0||stone>0;confirm.textContent=busy?'正在核对施工…':'确认建造';
 }
 async function refresh(){if(closed||busy)return;const token=++generation;busy=true;feedback.textContent='正在读取房屋与材料…';render();try{const next=await load();if(!active(token)){requiresRefresh=true;return;}accept(next);feedback.textContent='图纸尚未保存；选择方案后确认建造。';}catch(error){if(!closed&&generation===token){requiresRefresh=true;feedback.textContent=error.message||'暂时无法读取，请重试。';}}finally{if(!closed){busy=false;render();}}}
 function invalidate(){if(closed)return;generation++;requiresRefresh=true;feedback.textContent='操作已暂停。重新读取房屋后，再检查图纸并确认。';render();}
 async function build(){
  const next=readDraft();if(closed||busy||requiresRefresh||!view||!next||confirm.disabled)return;
  const token=++generation,expected={buildingRevision:view.buildingRevision,roomRevision:view.room.revision,isCurrent:()=>active(token)};busy=true;feedback.textContent='正在核对房屋、布局和材料…';render();
  try{const fresh=await onBuild({...next},expected);if(!active(token)){requiresRefresh=true;return;}accept(fresh);feedback.textContent='房屋方案已建造，材料已按图纸结算。';}
  catch(error){if(!closed&&generation===token){requiresRefresh=true;feedback.textContent=messages[error.code]||error.message||'建造没有保存，请重新读取后重试。';}}
  finally{if(!closed){busy=false;render();}}
 }
 for(const [key,choice] of templateButtons)choice.onclick=()=>{if(busy||requiresRefresh||!view)return;draft={...HOUSE_TEMPLATES[key]};widthInput.value=String(draft.width);depthInput.value=String(draft.depth);feedback.textContent='方案已调整，尚未扣除材料。';render();};
 for(const [field,map] of [['roof',roofButtons],['wall',wallButtons]])for(const [value,choice] of map)choice.onclick=()=>{if(!draft||busy||requiresRefresh)return;draft[field]=value;feedback.textContent='配色已调整，尚未扣除材料。';render();};
 widthInput.oninput=depthInput.oninput=()=>{feedback.textContent='尺寸已调整，尚未扣除材料。';render();};reload.onclick=refresh;confirm.onclick=build;
 const visibility=()=>{if(document.hidden)invalidate();};window.addEventListener('blur',invalidate);document.addEventListener('visibilitychange',visibility);
 function close(){if(closed)return;closed=true;generation++;window.removeEventListener('blur',invalidate);document.removeEventListener('visibilitychange',visibility);if(dialog.open)dialog.close();dialog.remove();onClose();if(previousFocus?.isConnected&&document.hasFocus())previousFocus.focus();}
 closeButton.onclick=close;dialog.addEventListener('cancel',event=>{event.preventDefault();close();});dialog.addEventListener('close',close);
 try{dialog.showModal();refresh();}catch(error){close();throw error;}
 return Object.freeze({close,isClosed:()=>closed});
}
