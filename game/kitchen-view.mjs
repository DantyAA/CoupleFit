import soupImage from '../assets/2d/inventory-carrot-soup.webp';
import jamImage from '../assets/2d/inventory-strawberry-jam.webp';
import {COOKING_RECIPES} from './farm-calendar-store.mjs';
import {WORKSHOP_RECIPES,WORKSHOP_STATIONS,WORKSHOP_PRODUCTS} from './life-workshop.mjs';
import './kitchen-view.css';

const items=[
 {id:'carrot_soup',...COOKING_RECIPES.carrot_soup,image:soupImage,ingredientName:'胡萝卜'},
 {id:'strawberry_jam',...COOKING_RECIPES.strawberry_jam,image:jamImage,ingredientName:'草莓'},
];
/** Local game recipes; state and atomic persistence are owned by the caller. */
export function createKitchenView({onCook,onPicnic,onWorkshop,onProduct}){
 const root=document.createElement('div');root.className='kitchen-view';
 const intro=document.createElement('p');intro.className='kitchen-view__intro';intro.textContent='把农场的收获做成料理，带上料理和团团一起野餐。团团的日常喂食仍在照护界面。';root.append(intro);
 const list=document.createElement('div');list.className='kitchen-view__list';root.append(list);
 const feedback=document.createElement('p');feedback.className='kitchen-view__feedback';feedback.setAttribute('role','status');feedback.setAttribute('aria-live','polite');root.append(feedback);
 const rows=items.map(recipe=>{
  const card=document.createElement('article');card.className='kitchen-recipe';
  const img=document.createElement('img');img.src=recipe.image;img.alt='';img.draggable=false;
  const info=document.createElement('div');info.className='kitchen-recipe__info';
  const title=document.createElement('h3');title.textContent=recipe.name;
  const required=document.createElement('p');const owned=document.createElement('p');info.append(title,required,owned);
  const button=document.createElement('button');button.type='button';button.textContent='制作';button.setAttribute('aria-label',`制作${recipe.name}`);
  button.addEventListener('click',()=>onCook(recipe.id));card.append(img,info,button);list.append(card);return {recipe,required,owned,button};
 });
 const workshopTitle=document.createElement('h3');workshopTitle.textContent='小屋工坊';root.append(workshopTitle);
 const workshopIntro=document.createElement('p');workshopIntro.textContent='用收获、采集材料与动物产物制作加工品和手作，休息进入新的一天时进度前进。手作暂可收藏或出售，尚不能摆放。';root.append(workshopIntro);
 const workshopList=document.createElement('div');workshopList.className='kitchen-view__list';root.append(workshopList);
 const workshopRows=Object.entries(WORKSHOP_RECIPES).map(([id,recipe])=>{
  const card=document.createElement('article');card.className='kitchen-recipe';card.style.gridTemplateColumns='minmax(0,1fr) auto';
  const info=document.createElement('div');info.className='kitchen-recipe__info';
  const title=document.createElement('h3');title.textContent=recipe.name;
  const required=document.createElement('p'),owned=document.createElement('p');info.append(title,required,owned);
  const button=document.createElement('button');button.type='button';
  const sell=document.createElement('button');sell.type='button';sell.textContent=`出售 · ${WORKSHOP_PRODUCTS[recipe.product].sell} 币`;sell.setAttribute('aria-label',`出售一份${recipe.name}`);
  const stationId=recipe.station==='mill'?'mill':recipe.station==='craft_bench'?'craft':'jar';
  button.addEventListener('click',()=>onWorkshop?.(button.dataset.action,stationId,id));
  sell.addEventListener('click',()=>onProduct?.('sell',recipe.product));
  const actions=document.createElement('div');actions.style.display='grid';actions.style.gap='6px';actions.append(button,sell);
  sell.hidden=typeof onProduct!=='function';
  card.append(info,actions);workshopList.append(card);return {id,recipe,stationId,required,owned,button,sell};
 });
 const picnic=document.createElement('button');picnic.type='button';picnic.className='kitchen-view__picnic';picnic.textContent='带料理去陪团团';picnic.addEventListener('click',()=>onPicnic?.());root.append(picnic);
 return {element:root,render(state,message=''){
  for(const {recipe,required,owned,button} of rows){const count=state.inventory[recipe.ingredient];required.textContent=`${recipe.ingredientName} ${count} / ${recipe.amount}`;owned.textContent=`背包已有 ${state.dishes[recipe.id]} 份`;button.disabled=count<recipe.amount;}
  const names={pond_roe:'鱼塘鱼卵',strawberry:'草莓',carrot:'胡萝卜',pumpkin:'南瓜',wildBerry:'野莓（采集袋）',driftwood:'枯木（采集袋）',wildFiber:'野草纤维（采集袋）',pebble:'圆石（采集袋）',egg:'鸡蛋（动物手记）',milk:'牛奶（动物手记）'};
  for(const {id,recipe,stationId,required,owned,button,sell} of workshopRows){
   const station=state.workshop.stations[stationId],job=station?.job;
   const inventory=recipe.source==='exploration'?state.exploration.inventory:recipe.source==='animal'?state.animalCare.inventory:recipe.source==='fishery'?(state.fishery?.produce??{}):state.inventory;
   const count=inventory[recipe.ingredient]??0;
   required.textContent=`${WORKSHOP_STATIONS[recipe.station].name} · ${names[recipe.ingredient]} ${count} / ${recipe.amount} · ${recipe.days} 天`;
   owned.textContent=`已收取 ${state.workshop.products[recipe.product]} 份`;
   if(job?.recipe===id){button.dataset.action=job.remainingDays?'waiting':'collect';button.textContent=job.remainingDays?`还需 ${job.remainingDays} 天`:'收取';button.disabled=job.remainingDays>0;}
   else {button.dataset.action='start';button.textContent=job?'设施使用中':'开始加工';button.disabled=!station||Boolean(job)||count<recipe.amount;}
   if(typeof onWorkshop!=='function')button.disabled=true;
   sell.disabled=typeof onProduct!=='function'||state.workshop.products[recipe.product]<1;
  }
  picnic.disabled=typeof onPicnic!=='function'||!Object.values(state.dishes).some(count=>count>0);
  feedback.textContent=message;
 }};
}
