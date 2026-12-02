import {createWorldStore} from './save-store.mjs';
import {createBodyProfiles,shapeFromBMI,BODY_PROFILES_KEY} from './body-profile.mjs';

const $=id=>document.getElementById(id);
const playtest=import.meta.env.DEV&&new URLSearchParams(location.search).get('playtest')==='1';
if(import.meta.env.DEV)$('playtest-link').hidden=false;
if(playtest)$('art-rebuild')?.remove();
else for(const element of document.body.children){
 if(element.id!=='art-rebuild' && element.tagName!=='SCRIPT'){
  element.inert=true;
  element.setAttribute('aria-hidden','true');
 }
}
const models={
 mage:new URL('../assets/third-party/vrm-samples/HairSample_Male.vrm',import.meta.url).href,
 maleAnimation:new URL('../assets/third-party/quaternius-ual/AdultLocomotion.glb',import.meta.url).href,
 rogue:new URL('../assets/third-party/vrm-samples/HairSample_Female.vrm',import.meta.url).href,
 femaleAnimation:new URL('../assets/third-party/quaternius-ual/AdultLocomotion.glb',import.meta.url).href,
 cat:new URL('../assets/third-party/kenchoo-cat/cat-runtime.glb',import.meta.url).href,
 tree:new URL('../assets/third-party/elijahcobden/StylisedTree1.glb',import.meta.url).href,
 tree2:new URL('../assets/third-party/elijahcobden/StylisedTree3.glb',import.meta.url).href,
 bush:new URL('../assets/third-party/elijahcobden/StylisedBush.glb',import.meta.url).href,
};
const props=[];
function prop(id,kind,height,x,z,extra={}){props.push({id,url:models[kind],height,position:[x,0,z],interact:'scenery',preserveMaterials:['tree','tree2','bush'].includes(kind),...extra});}
// Group planting frames the garden and keeps the central walking space open.
[[-7,1],[-7,3.7],[-5.9,5.7],[4.8,5.7],[6.7,4.6],[7.4,7.1],[4.2,8],[7.9,1.5],[-8,-4]].forEach(([x,z],i)=>prop('tree-'+i,i%3?'tree':'tree2',4+i%3*.5,x,z,{blockRadius:.6,rotationY:i*.7}));
[[-6,2],[-6.5,4],[-5.6,5],[4.8,4],[6,5],[7.2,3],[5.5,7],[-7,-3],[-6.4,-4.4],[7,0],[-3.5,5.1],[3.2,6.2]].forEach(([x,z],i)=>prop('bush-'+i,'bush',.65+i%3*.18,x,z,{blockRadius:.3,rotationY:i*.83}));



let world,store,saved,bodyStore,bodyProfiles,currentPanel=null,toastTimer,follow=true;
function toast(text){$('toast').textContent=text;$('toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,3500);}
function syncSaved(){
 $('pet-name').textContent=saved.pet.name;
 $('pet-status').textContent=`亲密 ${saved.pet.intimacy} · ${saved.pet.interactions?'记得与你的 '+saved.pet.interactions+' 次相伴':'正悄悄认识你'}`;
}
function commit(command){try{saved=store.commit(command,{expectedRevision:saved.revision});syncSaved();world?.setGardenState?.(saved);return true;}catch(error){toast(error.message);if(error.code==='REVISION_CONFLICT'){saved=store.load();syncSaved();}return false;}}
function openPanel(type){currentPanel=type;renderPanel();if(!$('panel').open)$('panel').showModal();}
function renderPanel(){
 const el=$('panel-content');el.replaceChildren();
 const h=document.createElement('h2');h.textContent=currentPanel==='bodies'?'我们的小小分身':currentPanel==='garden'?'月莓小菜圃':currentPanel==='bag'?'随身背包':'在晴屿，慢慢生活';el.append(h);
 const p=document.createElement('p');p.textContent=currentPanel==='garden'?'种一点甜甜的果实，留给在身边的团团。':currentPanel==='bag'?'收集的小东西，都有它们的用处。':'点击地面走动，点击宠物或茶桌走近互动。电脑也可使用 WASD；触屏可以开启摇杆。当前是本机玩法开发预览，双人联机还未接入。';el.append(p);
 if(currentPanel==='bodies'){
  p.textContent='分别填写身高体重，分身会随 BMI 平滑改变体型。只用于卡通表现，不代表真实身材或健康评价。数据保存在本机。';
  for(const role of ['self','partner']){
   const form=document.createElement('form');form.className='body-form';
   const title=document.createElement('h3');title.textContent=role==='self'?'我的角色':'伴侣角色';form.append(title);
   for(const [key,label,min,max] of [['heightCm','身高（厘米）',50,250],['weightKg','体重（公斤）',10,500]]){
    const field=document.createElement('label');field.textContent=label;const input=document.createElement('input');input.type='number';input.step='.1';input.min=min;input.max=max;input.name=key;input.id=role+'-'+key;input.value=bodyProfiles[role][key]??'';input.inputMode='decimal';field.append(input);form.append(field);
   }
   const bmi=document.createElement('p');bmi.className='bmi-value';bmi.textContent=bodyProfiles[role].bmi===null?'尚未填写体型数据':'BMI '+bodyProfiles[role].bmi.toFixed(1);form.append(bmi);
   const update=()=>{try{const next={heightCm:form.elements.heightCm.value===''?null:Number(form.elements.heightCm.value),weightKg:form.elements.weightKg.value===''?null:Number(form.elements.weightKg.value)};bodyProfiles=bodyStore.save(role,next);world?.setAvatarBody(role==='self'?'player':role,{...shapeFromBMI(bodyProfiles[role].bmi),bmi:bodyProfiles[role].bmi});bmi.textContent=bodyProfiles[role].bmi===null?'尚未填写完整数据':'BMI '+bodyProfiles[role].bmi.toFixed(1)+' · 体型已更新';}catch(error){bmi.textContent=error.message;}};
   form.addEventListener('change',update);form.onsubmit=event=>{event.preventDefault();update();};el.append(form);
  }
 }
 if(currentPanel==='help'){
  const credit=document.createElement('p');credit.className='asset-credit';
  const link=(label,url)=>{const a=document.createElement('a');a.textContent=label;a.href=url;a.target='_blank';a.rel='noopener noreferrer';credit.append(a);};
  credit.append('宠物：');link('Bicolor Cat / kenchoo','https://sketchfab.com/3d-models/e623a618ca344a8393d7ba4d63ec23cf');
  credit.append('，原作 ');link('Fripouille / guillaume bolis','https://sketchfab.com/3d-models/0ab14bf98e754f8d90fe1bf1c84ca66c');
  credit.append('；');link('SuperactiveGames 优化改编','https://superactivegames.com/legal/lisanslar');
  credit.append('。植被：');link('Stylized Nature Pack / ElijahCobden','https://elijahcobden.itch.io/stylized-nature-pack');
  credit.append('（已改坐标、叶色及材质）。以上采用 ');link('CC BY 4.0','https://creativecommons.org/licenses/by/4.0/');
  credit.append('。人物：VRoid HairSample / CC0；动作：Quaternius Universal Animation Library Standard v3 / CC0。人物与环境仍在美术替换中。');el.append(credit);
 }
 if(currentPanel==='bag'){
  const list=document.createElement('div');list.className='inventory';
  for(const [label,count] of [['月莓种子',saved.inventory.seed],['甜月莓',saved.inventory.berry]]){const item=document.createElement('div');item.textContent=label;const n=document.createElement('strong');n.textContent=count;item.append(n);list.append(item);}el.append(list);
  const info=document.createElement('p');info.textContent='种下种子，等待一分钟，收获果实后就能喂给团团。它会记住你们一起生活的时刻。';el.append(info);
 }
 if(currentPanel==='garden')for(const plot of saved.plots){
  const row=document.createElement('div');row.className='plot-row';const label=document.createElement('div');label.textContent='小花圃 '+plot.id.slice(-1);const detail=document.createElement('small');
  const ready=plot.crop&&Date.now()>=plot.crop.readyAt;detail.textContent=!plot.crop?'等待播种':ready?'果实已经成熟':`还有 ${Math.ceil((plot.crop.readyAt-Date.now())/1000)} 秒`;label.append(detail);
  const button=document.createElement('button');button.textContent=!plot.crop?'种下月莓':ready?'采摘':'生长中';button.disabled=!!plot.crop&&!ready||!plot.crop&&saved.inventory.seed<1;
  button.onclick=()=>{if(commit({type:plot.crop?'harvest':'plant',plotId:plot.id})){toast(plot.crop?'收获了 2 颗月莓，也留下了新种子。':'种子已经落进土里，等它慢慢长大。');renderPanel();}};
  row.append(label,button);el.append(row);
 }
}
function onInteract(event){
 if(event.type==='plot'){const plot=saved.plots.find(row=>row.id===event.id);if(!plot)return;if(plot.crop&&Date.now()<plot.crop.readyAt){toast('月莓正在长大，还要 '+Math.ceil((plot.crop.readyAt-Date.now())/1000)+' 秒。');return;}if(commit({type:plot.crop?'harvest':'plant',plotId:plot.id})){world?.avatarGesture?.('Interact');toast(plot.crop?'摘到了甜月莓，留给团团吧。':'轻轻埋下种子，等它长出第一片叶子。');}}
 else if(event.type==='garden')openPanel('garden');
 else if(event.type==='pet'){
  const feeding=event.action==='feed';
  if(commit({type:feeding?'feed':'pet'})){world?.avatarGesture?.('Interact');world?.gesture(feeding?'Eating':'emote-yes');toast(feeding?saved.pet.name+'吃到了甜甜的月莓。':saved.pet.name+'轻轻靠了过来。');}
 }
 else toast('在树荫里坐一会儿，团团就在你身边。');
}
$('close-panel').onclick=()=>{$('panel').close();currentPanel=null;};
$('panel').addEventListener('close',()=>currentPanel=null);
$('help-button').onclick=()=>openPanel('help');
$('focus-pet-button').onclick=()=>{const focused=world?.focusPet();$('focus-pet-button').textContent=focused?'回到小岛':'看看团团';$('focus-pet-button').setAttribute('aria-pressed',String(!!focused));};
$('body-button').onclick=()=>openPanel('bodies');
$('bag-button').onclick=()=>openPanel('bag');
$('garden-button').onclick=()=>world?.interact(saved.plots.find(plot=>!plot.crop||Date.now()>=plot.crop.readyAt)?.id||'plot-1');
$('pet-button').onclick=()=>world?.interact('pet');
$('feed-button').onclick=()=>{
 if(saved.inventory.berry<1){toast('暂时没有月莓，可以先抚摸陪伴。');return;}
 if(!world?.interact('pet','feed'))toast('正在走近团团，准备分享果实。');
};
$('follow-button').onclick=()=>{follow=!follow;world?.setCompanionMode(follow?'follow':'wander');$('follow-button').textContent=follow?'跟着我':'自由玩耍';$('follow-button').setAttribute('aria-pressed',String(follow));};
$('controls-button').onclick=()=>{$('joystick').hidden=!$('joystick').hidden;$('controls-button').setAttribute('aria-pressed',String(!$('joystick').hidden));world?.setMoveInput(0,0);};
let stickPointer=null;
function stick(event){const rect=$('joystick').getBoundingClientRect();let x=(event.clientX-rect.left-rect.width/2)/36,z=(event.clientY-rect.top-rect.height/2)/36;const len=Math.max(1,Math.hypot(x,z));x/=len;z/=len;$('joystick').firstElementChild.style.transform=`translate(${x*28}px,${z*28}px)`;world?.setMoveInput(x,z);}
$('joystick').onpointerdown=event=>{stickPointer=event.pointerId;$('joystick').setPointerCapture(event.pointerId);stick(event);};
$('joystick').onpointermove=event=>{if(stickPointer===event.pointerId)stick(event);};
function stopStick(){stickPointer=null;$('joystick').firstElementChild.style.transform='';world?.setMoveInput(0,0);}
$('joystick').onpointerup=stopStick;$('joystick').onpointercancel=stopStick;window.addEventListener('blur',stopStick);
window.addEventListener('storage',event=>{if(event.key===BODY_PROFILES_KEY){try{bodyProfiles=bodyStore.load();for(const role of ['self','partner'])world?.setAvatarBody(role==='self'?'player':role,{...shapeFromBMI(bodyProfiles[role].bmi),bmi:bodyProfiles[role].bmi});}catch(error){toast(error.message);}}if(event.key==='couplefit-world-v1'){try{saved=store.load();syncSaved();if(currentPanel)renderPanel();}catch(error){toast(error.message);}}});
setInterval(()=>{if(currentPanel==='garden')renderPanel();if(saved)world?.setGardenState?.(saved);},1000);
if(playtest){try{
 const {createWorld}=await import('./world.js');
 store=createWorldStore();saved=store.load();syncSaved();bodyStore=createBodyProfiles();bodyProfiles=bodyStore.load();
 world=await createWorld($('world'),{
  assetManifest:{player:{url:models.mage,format:'vrm',sourceUrl:models.maleAnimation,preserveMaterials:true,human:true,height:1.78,position:[-1,0,1]},partner:{url:models.rogue,format:'vrm',sourceUrl:models.femaleAnimation,preserveMaterials:true,human:true,height:1.68,position:[1,0,1]},pet:{url:models.cat,preserveMaterials:true,human:false,forwardOffset:0,height:.65,position:[-2.2,0,.2]},props},
  onInteract,onReady:()=>{$('loading').hidden=true;document.body.dataset.ready='true';toast('欢迎来到晴屿。点一点地面，带团团去散步吧。');}
 });
 world.setGardenState?.(saved);
 for(const role of ['self','partner'])world.setAvatarBody(role==='self'?'player':role,{...shapeFromBMI(bodyProfiles[role].bmi),bmi:bodyProfiles[role].bmi});
 // Read-only diagnostics for local playtesting; no mutable engine or save handles.
 window.CoupleFitPreview={getState:()=>({world:world.getState(),save:store.load(),bodyProfiles:bodyStore.load()})};
}catch(error){$('loading').hidden=true;document.body.dataset.error='true';toast('小岛暂时未能打开：'+error.message);console.error(error);}}
window.addEventListener('pagehide',()=>world?.dispose(),{once:true});
