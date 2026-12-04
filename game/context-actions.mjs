import './context-actions.css';

/** Presentation only. The caller supplies fresh target/inventory decisions and
 * owns authorization, transactions and cancellation of queued domain writes. */
export function createContextActions({onAction,rootId='context-actions'}={}){
 if(typeof onAction!=='function')throw new TypeError('Context action callback required');
 const root=document.createElement('section');root.id=rootId;root.className='world-context-actions';root.hidden=true;root.setAttribute('role','group');root.setAttribute('aria-label','可用操作');
 const heading=document.createElement('strong'),description=document.createElement('p'),list=document.createElement('div');list.className='world-context-list';root.append(heading,description,list);document.body.append(root);
 let destroyed=false,pending=false,generation=0,point={x:0,y:0},actions=[];
 function close(){if(destroyed)return;generation++;root.hidden=true;root.removeAttribute('aria-busy');}
 function place(){
  if(root.hidden||destroyed)return;
  const viewport=window.visualViewport,left=viewport?.offsetLeft??0,top=viewport?.offsetTop??0,width=viewport?.width??innerWidth,height=viewport?.height??innerHeight;
  const bounds=root.getBoundingClientRect(),gap=10;
  let x=point.x+12,y=point.y+14;
  if(x+bounds.width>left+width-gap)x=point.x-bounds.width-12;
  if(y+bounds.height>top+height-gap)y=point.y-bounds.height-14;
  root.style.left=`${Math.max(left+gap,Math.min(x,left+width-bounds.width-gap))}px`;
  root.style.top=`${Math.max(top+gap,Math.min(y,top+height-bounds.height-gap))}px`;
 }
 function render(){
  list.replaceChildren();root.setAttribute('aria-busy',String(pending));
  for(const action of actions){
   const button=document.createElement('button');button.type='button';button.dataset.contextAction=action.id;button.disabled=pending||Boolean(action.disabled);
   if(action.icon instanceof Node){const icon=action.icon.cloneNode(true);if(icon instanceof Element)icon.setAttribute('aria-hidden','true');button.append(icon)}
   const text=document.createElement('span');text.className='world-context-label';text.textContent=action.label;
   if(action.detail){const detail=document.createElement('small');detail.textContent=action.detail;text.append(detail)}button.append(text);
   button.addEventListener('click',async()=>{
    if(destroyed||pending||action.disabled||root.hidden)return;
    const operation=generation;let succeeded=false;pending=true;render();
    try{await onAction(action.id);succeeded=true}catch(error){
     if(!destroyed&&operation===generation&&!root.hidden){description.textContent=error?.message||'操作未完成，请重试。';description.hidden=false}
    }finally{
     pending=false;if(!destroyed&&!root.hidden){if(operation===generation&&succeeded)close();else render()}
    }
   });list.append(button);
  }
  place();
 }
 function show(view){
  if(destroyed)return false;
  if(!view||typeof view.title!=='string'||!Array.isArray(view.actions)||view.actions.length>32||!Number.isFinite(view.point?.x)||!Number.isFinite(view.point?.y)||view.actions.some(a=>!a||typeof a.id!=='string'||!a.id||typeof a.label!=='string'||!a.label)||new Set(view.actions.map(a=>a.id)).size!==view.actions.length)throw new TypeError('Invalid context action presentation');
  if(!view.actions.length){close();return false}
  generation++;point={...view.point};actions=view.actions.map(a=>({...a}));heading.textContent=view.title;description.textContent=view.description??'';description.hidden=!view.description;root.setAttribute('aria-label',view.title);root.hidden=false;render();return true;
 }
 const outside=event=>{if(!root.hidden&&!root.contains(event.target))close()},escape=event=>{if(event.key==='Escape'&&!root.hidden)close()},hidden=()=>{if(document.hidden)close()};
 document.addEventListener('pointerdown',outside,true);document.addEventListener('keydown',escape);document.addEventListener('visibilitychange',hidden);window.addEventListener('blur',close);window.addEventListener('resize',place);window.visualViewport?.addEventListener('resize',place);window.visualViewport?.addEventListener('scroll',place);
 function destroy(){if(destroyed)return;close();destroyed=true;root.remove();document.removeEventListener('pointerdown',outside,true);document.removeEventListener('keydown',escape);document.removeEventListener('visibilitychange',hidden);window.removeEventListener('blur',close);window.removeEventListener('resize',place);window.visualViewport?.removeEventListener('resize',place);window.visualViewport?.removeEventListener('scroll',place);actions=[];}
 return Object.freeze({show,close,destroy});
}
