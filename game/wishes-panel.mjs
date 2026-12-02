/** DOM adapter for the local wish book. It never executes world commands or
 * awards progress. External world commits must be recorded by the caller, then
 * refresh() updates this view. This is a functional interface, not final art.
 */
const LABELS={plant:'种植',harvest:'收获',feed:'分享月莓',pet:'抚摸陪伴'};
let mountNumber=0;
const STYLES=`
.wish-panel{color:#354d43;font:14px/1.65 -apple-system,BlinkMacSystemFont,"PingFang SC",sans-serif;max-width:100%}.wish-panel *{box-sizing:border-box}.wish-panel h2{font-size:20px;font-weight:600;margin:0 0 4px}.wish-panel h3{font-size:16px;margin:18px 0 6px}.wish-panel p{font-size:13px;line-height:1.7;margin:8px 0;color:#52695b}.wish-panel .wish-local{font-size:11px;color:#66796d;margin:0 0 16px}.wish-panel fieldset{border:0;padding:0;margin:16px 0}.wish-panel legend{font-size:12px;color:#52695b;margin-bottom:8px}.wish-panel label{display:flex;align-items:center;gap:10px;min-height:46px;padding:10px 12px;border:1px solid #cbd8cd;border-radius:12px;margin:7px 0;cursor:pointer;background:#ffffff69}.wish-panel label:has(input:checked){border-color:#698875;background:#edf4ea}.wish-panel input[type=radio]{appearance:auto;min-height:18px;width:18px;height:18px;margin:0;accent-color:#4c745b;flex-shrink:0}.wish-panel button{min-height:44px;padding:9px 14px;font:inherit;font-size:13px;line-height:1.3;border:1px solid #bccdbf;border-radius:22px;background:#f8fbf4;color:#365640;cursor:pointer;touch-action:manipulation}.wish-panel button:disabled{opacity:.48;cursor:default}.wish-panel button:focus-visible,.wish-panel input:focus-visible,.wish-panel summary:focus-visible{outline:3px solid #6e9c88;outline-offset:3px}.wish-panel .wish-primary{background:#3c6452;border-color:#3c6452;color:#fff}.wish-panel .wish-buttons{display:flex;flex-wrap:wrap;gap:8px;margin:14px 0}.wish-panel .wish-objectives{list-style:none;padding:0;margin:12px 0}.wish-panel .wish-objectives li{padding:9px 0;border-bottom:1px solid #d8e2d6}.wish-panel .wish-progress-line{display:flex;align-items:center;justify-content:space-between;gap:8px}.wish-panel progress{display:block;width:100%;height:5px;margin:9px 0 2px;border:0;accent-color:#5a8368}.wish-panel .wish-message{padding:10px 12px;border-left:3px solid #698875;background:#edf3e8;border-radius:0 8px 8px 0;font-size:12px}.wish-panel .wish-message[data-error=true]{border-color:#a36a51;background:#fbf0e8;color:#7c4731}.wish-panel .wish-message:empty{display:none}.wish-panel .wish-pending{background:#fbf4e5;border-left:3px solid #ab8a49;padding:10px 12px;border-radius:0 8px 8px 0}.wish-panel .wish-muted{font-size:12px;color:#687d6e}.wish-panel details{border-top:1px solid #d8e2d6;padding:8px 0}.wish-panel summary{min-height:44px;display:list-item;padding:10px 4px;cursor:pointer;font-size:14px}.wish-panel .wish-chapter-body{padding:0 4px 10px}.wish-panel .wish-chapter-body time{font-size:11px;color:#6b7d70}.wish-panel .wish-empty{padding:12px 0;border-top:1px solid #d8e2d6}
`;
export function mountWishesPanel(container,{book,getWorldRevision,isBlocked=()=>false,onChange,onError,onRequestActivity}={}){
  if(!container?.ownerDocument||typeof container.replaceChildren!=='function')throw new TypeError('A DOM container is required');
  if(!book||!['load','start','defer','claim'].every(key=>typeof book[key]==='function')||typeof getWorldRevision!=='function')throw new TypeError('Wish book and world revision getter are required');
  const doc=container.ownerDocument,id='wish-panel-'+(++mountNumber);
  const root=doc.createElement('section');root.className='wish-panel';root.dataset.wishPanel=id;
  const message=doc.createElement('p');message.className='wish-message';message.setAttribute('role','status');message.setAttribute('aria-live','polite');message.dataset.testid='wish-status';
  const style=doc.createElement('style');style.textContent=STYLES;
  let current=null,destroyed=false;
  const element=(tag,text,cls)=>{const e=doc.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
  const error=(cause,action,saved=false)=>{
    if(destroyed)return;
    message.dataset.error='true';message.textContent=saved?'心愿已保存，但外围界面刷新失败。重新打开仍可查看。':cause?.message||'心愿操作暂未完成，请稍后重试。';
    try{onError?.(cause,{action,saved});}catch{/* Observer errors cannot undo a successful save or break the panel. */}
  };
  const notify=(view,action)=>{try{onChange?.(view,{action});}catch(cause){error(cause,'onChange',true);}};
  const run=(action,operation)=>{
    if(destroyed)return;
    let view;
    try{
      if(isBlocked()){const e=new Error('有互动记录等待重试。游戏进度已单独保存，请先处理记录后再切换心愿。');e.code='PENDING_WORLD_EVENTS';throw e;}
      view=operation();
    }catch(cause){error(cause,action);return;}
    current=view;
    try{
      render(view);message.dataset.error='false';
      message.textContent=action==='claim'?'这一页回忆已记入本机心愿册。':action==='defer'?'已暂缓，已有进度会保留。':'已保存你的选择，可以回到小岛慢慢完成。';
      notify(view,action);
    }catch(cause){error(cause,'render',true);}
  };
  const button=(text,action,operation,{primary=false,disabled=false}={})=>{
    const b=element('button',text,primary?'wish-primary':undefined);b.type='button';b.disabled=disabled;b.dataset.wishAction=action;b.addEventListener('click',()=>run(action,operation));return b;
  };
  const progress=(definition,counts={},blocked=false)=>{
    const list=element('ul',undefined,'wish-objectives');list.setAttribute('aria-label','心愿进度');
    for(const[kind,total]of Object.entries(definition.objectives)){
      const count=counts[kind]||0,li=element('li'),line=element('div',undefined,'wish-progress-line');
      line.append(element('span',`${LABELS[kind]} ${count} / ${total}`));
      if(onRequestActivity&&count<total){const go=element('button','去'+LABELS[kind]);go.type='button';go.disabled=blocked;go.addEventListener('click',()=>{try{onRequestActivity(kind);}catch(cause){error(cause,'activity');}});line.append(go);}
      const meter=element('progress');meter.max=total;meter.value=count;meter.setAttribute('aria-label',LABELS[kind]+'进度');
      li.append(line,meter);list.append(li);
    }
    return list;
  };
  const choices=(definition,selected,blocked)=>{
    const field=element('fieldset');field.disabled=blocked;field.append(element('legend','为纪念页选择一句话'));
    for(const choice of definition.choices){const label=element('label'),radio=element('input');radio.type='radio';radio.name=id+'-choice';radio.value=choice.id;radio.checked=choice.id===(selected||definition.choices[0].id);label.append(radio,doc.createTextNode(choice.label));field.append(label);}
    return{field,value:()=>field.querySelector('input:checked')?.value};
  };
  function render(view){
    if(destroyed)return;
    const open=new Set([...root.querySelectorAll('details[open]')].map(d=>d.dataset.wishChapter));
    root.replaceChildren(style,element('h2','心愿与回忆'),element('p','本机保存 · 尚未联机','wish-local'),message);
    let blocked;
    try{blocked=!!isBlocked();}catch(cause){blocked=true;error(cause,'blocked');}
    if(blocked)root.append(element('p','有互动记录等待重试。游戏进度已单独保存，心愿切换和领取暂时停留在这里。','wish-pending'));
    const active=view.active,definition=active?.definition||view.offer;
    if(definition){
      root.append(element('h3',definition.title),element('p',definition.intro));
      if(active){
        root.append(element('p',active.paused?'已暂缓：进度一直保留，没有倒计时。':active.ready?'这一篇的互动已经齐了，可以留下纪念页。':'回到小岛完成互动，已保存的记录会更新到这里。','wish-muted'));
        root.append(progress(definition,active.progress,blocked||active.paused));
        if(active.paused){const selection=choices(definition,active.choice,blocked);root.append(selection.field);
          const row=element('div',undefined,'wish-buttons');row.append(button('继续这个心愿','resume',()=>book.start(definition.id,selection.value(),{worldRevision:getWorldRevision(),expectedRevision:current.revision}),{primary:true,disabled:blocked}));root.append(row);
        }else{
          const label=definition.choices.find(c=>c.id===active.choice)?.label;root.append(element('p','你的选择：'+label,'wish-muted'));
          const row=element('div',undefined,'wish-buttons');row.append(button('留下纪念页','claim',()=>book.claim({expectedRevision:current.revision}),{primary:true,disabled:blocked||!active.ready}),button('暂缓一下','defer',()=>book.defer({expectedRevision:current.revision}),{disabled:blocked}));root.append(row);
        }
      }else{
        if(view.deferred)root.append(element('p','上次选择了稍后再说。现在开始或继续留待以后，都没有损失。','wish-muted'));
        root.append(progress(definition,{},blocked));const selection=choices(definition,null,blocked);root.append(selection.field);
        const row=element('div',undefined,'wish-buttons');row.append(button('接受这份心愿','start',()=>book.start(definition.id,selection.value(),{worldRevision:getWorldRevision(),expectedRevision:current.revision}),{primary:true,disabled:blocked}),button('以后再说','defer',()=>book.defer({expectedRevision:current.revision}),{disabled:blocked}));root.append(row);
      }
    }else root.append(element('p','三篇回忆已经写下。陪伴和照护仍然随时可用。','wish-empty'));
    root.append(element('h3',`已经留下的回忆 · ${view.chapters.length}`));
    if(!view.chapters.length)root.append(element('p','完成互动后，可以亲手留下第一张纪念页。','wish-empty'));
    for(const chapter of [...view.chapters].reverse()){
      const details=element('details');details.dataset.wishChapter=chapter.wishId;details.open=open.has(chapter.wishId);
      details.append(element('summary',chapter.keepsake));const body=element('div',undefined,'wish-chapter-body');
      body.append(element('p',chapter.story));const time=element('time',new Intl.DateTimeFormat('zh-CN',{year:'numeric',month:'long',day:'numeric'}).format(new Date(chapter.completedAt)));time.dateTime=new Date(chapter.completedAt).toISOString();body.append(time,element('p',`来自 ${chapter.events.length} 条已保存的游戏互动；没有发放货币。`,'wish-muted'));details.append(body);root.append(details);
    }
  }
  function refresh(){
    if(destroyed)return null;
    try{current=book.load();message.textContent='';render(current);return current;}
    catch(cause){root.replaceChildren(style,element('h2','心愿与回忆'),element('p','本机保存 · 尚未联机','wish-local'),message);error(cause,'load');const retry=element('button','重试读取');retry.type='button';retry.addEventListener('click',refresh);root.append(retry);return null;}
  }
  container.replaceChildren(root);refresh();
  return Object.freeze({refresh,destroy(){destroyed=true;root.remove();current=null;}});
}
