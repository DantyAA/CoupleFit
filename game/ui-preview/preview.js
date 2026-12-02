const designs={
 island:{title:'和团团一起，慢慢生活',copy:'把平常的日子，过成喜欢的样子。',companion:'今天也在你身边',actions:[['icon-heart','互动'],['icon-bowl','喂食'],['icon-garden','花园'],['icon-bag','背包']]},
 care:{title:'给团团一点温柔时光',copy:'一起照顾它，也一起慢下来。',companion:'近景照护界面样式',actions:[['icon-bowl','喂食'],['icon-brush','梳毛'],['icon-heart','抚摸'],['icon-camera','拍照']]},
 decorate:{title:'布置属于我们的角落',copy:'把喜欢的事物，一点点放进家里。',companion:'家园布置界面样式',actions:[['icon-home','家具'],['icon-garden','植物'],['icon-heart','收藏'],['icon-bag','收纳']]}
};
const root=document.querySelector('.design'),message=document.querySelector('#sample-message');
function setMode(mode){const next=designs[mode];if(!next)return;root.dataset.mode=mode;document.querySelector('#view-title').textContent=next.title;document.querySelector('#view-copy').textContent=next.copy;document.querySelector('#companion-copy').textContent=next.companion;document.querySelectorAll('[data-mode]').forEach(button=>{if(button.tagName==='BUTTON')button.setAttribute('aria-pressed',String(button.dataset.mode===mode));});document.querySelectorAll('[data-action]').forEach((button,i)=>{button.querySelector('use').setAttribute('href','#'+next.actions[i][0]);button.querySelector('span').textContent=next.actions[i][1];});message.textContent='这是界面视觉样稿，按钮仅演示样式。';}
document.querySelectorAll('.mode-controls button').forEach(button=>button.addEventListener('click',()=>setMode(button.dataset.mode)));
document.querySelectorAll('[data-action]').forEach(button=>button.addEventListener('click',()=>{message.textContent=button.textContent.trim()+' · 操作样式展示，游戏功能仍在制作。';}));
