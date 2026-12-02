import soupImage from '../assets/2d/inventory-carrot-soup.webp';
import jamImage from '../assets/2d/inventory-strawberry-jam.webp';
import {COOKING_RECIPES} from './farm-calendar-store.mjs';
import './kitchen-view.css';

const items=[
 {id:'carrot_soup',...COOKING_RECIPES.carrot_soup,image:soupImage,ingredientName:'胡萝卜'},
 {id:'strawberry_jam',...COOKING_RECIPES.strawberry_jam,image:jamImage,ingredientName:'草莓'},
];
/** Local game recipes; state and atomic persistence are owned by the caller. */
export function createKitchenView({onCook}){
 const root=document.createElement('div');root.className='kitchen-view';
 const intro=document.createElement('p');intro.className='kitchen-view__intro';intro.textContent='把农场的收获做成料理，慢慢收藏在背包里。';root.append(intro);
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
 return {element:root,render(state,message=''){
  for(const {recipe,required,owned,button} of rows){const count=state.inventory[recipe.ingredient];required.textContent=`${recipe.ingredientName} ${count} / ${recipe.amount}`;owned.textContent=`背包已有 ${state.dishes[recipe.id]} 份`;button.disabled=count<recipe.amount;}
  feedback.textContent=message;
 }};
}
