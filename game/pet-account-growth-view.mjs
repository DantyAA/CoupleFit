const stages=Object.freeze({
  young:'幼年',
  growing:'成长',
  mature:'成熟',
  companion:'长期陪伴',
});

export function createAccountGrowthView(source) {
  const element=document.createElement('section');
  element.className='pet-room-growth';
  element.setAttribute('aria-label','云端猫咪成长');

  const title=document.createElement('h3');
  title.textContent='云端猫咪成长';
  const status=document.createElement('p');
  status.setAttribute('role','status');
  const button=document.createElement('button');
  button.type='button';
  button.className='pet-room-visit';
  button.textContent='显示云端成长';
  const note=document.createElement('small');
  note.textContent='查看当前绑定账号的猫咪成长。农场照护和背包照常在本机使用。';
  element.append(title,status,button,note);

  let active=false;
  let closed=false;
  let generation=0;
  let unsubscribe;

  function clear(message='') {
    generation++;
    active=false;
    button.textContent='显示云端成长';
    status.textContent=message;
  }

  function onActorChanged() {
    if (active) clear('账号已变化，请重新打开云端成长。');
    else if (!closed) clear();
  }

  function onVisibility() {
    if (document.hidden && active) clear();
  }

  button.onclick=async()=>{
    if (closed || document.hidden) return;
    if (active) {
      clear();
      return;
    }
    active=true;
    const request=++generation;
    button.textContent='隐藏云端成长';
    status.textContent='正在读取绑定账号的猫咪成长…';
    try {
      const view=await source.read();
      if (request!==generation || closed) return;
      if (view.status==='signed-out') {
        clear('请先在健康手帐登录并绑定账号。');
        return;
      }
      if (view.status==='empty') {
        clear('这个账号还没有领养银渐层。');
        return;
      }
      if (view.status!=='ready') throw Error('Unknown account pet state');
      const {name,level,xp,stage,scarf,keepsake}=view.profile;
      const fields=[name || '银渐层',`Lv.${level}`,stages[stage],`经验 ${xp}`];
      if (scarf) fields.push('已获得围巾');
      if (keepsake) fields.push('已获得纪念物');
      status.textContent=fields.join(' · ');
    } catch (error) {
      if (request!==generation || closed) return;
      clear(error?.code==='ACCOUNT_CHANGED'?'账号已变化，请重新打开云端成长。':'云端成长暂时不可用。');
    }
  };

  try {
    if (typeof source.read!=='function' || typeof source.subscribe!=='function') throw Error('Invalid account pet source');
    unsubscribe=source.subscribe(onActorChanged);
    if (typeof unsubscribe!=='function') throw Error('Invalid account pet subscription');
    document.addEventListener('visibilitychange',onVisibility);
  } catch {
    button.disabled=true;
    status.textContent='暂时无法确认账号状态。';
  }

  return Object.freeze({
    element,
    close(){
      closed=true;
      clear();
      document.removeEventListener('visibilitychange',onVisibility);
      try { unsubscribe?.(); } catch { /* A provider error cannot block close. */ }
    },
  });
}
