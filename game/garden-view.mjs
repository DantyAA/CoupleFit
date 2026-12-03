import seedPacketImage from '../assets/2d/inventory-seed-packet.webp';
import {GARDEN_SPECIES,GARDEN_SEED_SOURCE,gardenPlantPresentation,gardenDay,validateGarden} from './garden-rules.mjs';
import {createGardenIcon} from './garden-art.mjs';
import './garden-view.css';

/** Bag-owned, read-only garden snapshots. All writes belong to the caller's ledger. */
export function createGardenView({onChooseSeed,onAction}={}) {
  const element=document.createElement('section');
  element.className='garden-view';element.setAttribute('aria-label','花园收纳');
  let current=null,pending=false,disposed=false,generation=0;
  const el=(tag,className,text)=>{const node=document.createElement(tag);if(className)node.className=className;if(text!==undefined)node.textContent=text;return node};
  async function act(command,view){
    if(pending||disposed||view!==current||typeof onAction!=='function')return;
    pending=true;const token=++generation;
    const expected={buildingRevision:view.buildingRevision,gardenRevision:view.garden?.revision??0};
    renderContents(view,'正在整理花园……');
    try{
      const fresh=await onAction(command,expected);
      if(disposed||token!==generation)return;
      pending=false;
      // A host may render its own freshly loaded view while the command is pending.
      if(fresh?.calendar&&Object.hasOwn(fresh,'buildingRevision'))render(fresh,'花园已更新。');
      else renderContents(current,'');
    }catch(error){
      if(disposed||token!==generation)return;
      pending=false;renderContents(current,error?.message||'暂时无法保存，请重新打开背包读取最新花园。');
    }
  }
  function button(label,handler,disabled=false){const node=el('button','garden-view__button',label);node.type='button';node.disabled=disabled||pending;node.addEventListener('click',handler);return node;}
  function renderContents(view,message=''){
    if(disposed)return;
    element.replaceChildren();
    element.append(el('h3','','花园收纳'),el('p','garden-view__intro','在草地或花箱里栽花，盛开后剪下鲜花；不需要把花园开垦成菜地。'));
    const valid=view?.garden===undefined||validateGarden(view.garden).ok;
    const inventory=valid?view?.garden?.inventory??{}:{};
    const seedGrid=el('div','garden-view__seeds');
    for(const [kind,species] of Object.entries(GARDEN_SPECIES)){
      const count=inventory[species.seed]??0;
      const card=button('',()=>{if(!pending&&current===view)onChooseSeed?.(kind)},!valid||count<1||!onChooseSeed);
      card.classList.add('garden-view__seed');card.dataset.gardenSeed=kind;
      const image=el('img');image.src=seedPacketImage;image.alt='';image.draggable=false;
      card.append(image,el('span','garden-view__name',`${species.name}花种`),el('span','garden-view__count',`× ${count}`),el('small','','选择种植'));
      card.setAttribute('aria-label',`选择${species.name}花种，现有 ${count} 份`);seedGrid.append(card);
    }
    element.append(seedGrid);
    const stock=el('div','garden-view__stock');
    for(const [kind,name] of [...Object.entries(GARDEN_SPECIES).map(([kind,species])=>[kind,`${species.name}鲜花`]),['bouquet','田园花束']]){
      const item=el('div','garden-view__stock-item');item.dataset.gardenStock=kind;
      item.append(createGardenIcon(kind,{size:42}),el('span','',name),el('strong','',`× ${inventory[kind]??0}`));stock.append(item);
    }
    element.append(stock);
    const bouquet=el('div','garden-view__bouquet');
    const speciesKeys=Object.keys(GARDEN_SPECIES),[first,second]=speciesKeys;
    bouquet.append(el('p','',`${GARDEN_SPECIES[first].name} 2 枝 + ${GARDEN_SPECIES[second].name} 1 枝，扎成一束留作纪念。`));
    const craft=button('扎一束田园花束',()=>act({type:'craftBouquet'},view),!valid||(inventory[first]??0)<2||(inventory[second]??0)<1||!onAction);
    craft.dataset.gardenAction='craftBouquet';bouquet.append(craft);element.append(bouquet);
    const source=el('section','garden-view__source');source.append(el('h4','','到花丛采种'));
    source.append(el('p','',`采种花丛位于农场坐标 ${GARDEN_SEED_SOURCE.x}，${GARDEN_SEED_SOURCE.y}。走近后可采集每种花种 ${GARDEN_SEED_SOURCE.amount} 份，每 ${GARDEN_SEED_SOURCE.cooldownDays} 个游戏日恢复。`));
    const point=view?.playerPosition,near=Number.isFinite(point?.x)&&Number.isFinite(point?.y)&&Math.hypot(point.x-GARDEN_SEED_SOURCE.x,point.y-GARDEN_SEED_SOURCE.y)<=GARDEN_SEED_SOURCE.radius;
    let day=null;try{day=gardenDay(view?.calendar)}catch{}
    source.append(el('p','garden-view__distance',near?'已走近采种花丛。':'请先回到农场，走近采种花丛再打开背包。'));
    const actions=el('div','garden-view__source-actions');
    for(const [kind,species] of Object.entries(GARDEN_SPECIES)){
      const remaining=day===null?null:Math.max(0,(view?.garden?.seedReadyDays?.[kind]??0)-day);
      const label=remaining>0?`${species.name}花种 · ${remaining} 天后恢复`:`采集${species.name}花种 ×${GARDEN_SEED_SOURCE.amount}`;
      const gather=button(label,()=>act({type:'gatherSeeds',kind},view),!valid||!near||day===null||remaining>0||!onAction);
      gather.dataset.gardenGather=kind;actions.append(gather);
    }
    source.append(actions);element.append(source);
    if(valid&&view?.garden?.plants?.length&&day!==null){
      const counts={seedling:0,growing:0,bloom:0};
      try{for(const plant of view.garden.plants)counts[gardenPlantPresentation(plant,view.calendar).stage]++;element.append(el('p','garden-view__growing',`花园里：幼苗 ${counts.seedling} 株 · 生长中 ${counts.growing} 株 · 盛开 ${counts.bloom} 株。点击农场里的花株可照料或剪花。`))}catch{message='花园日期暂不可用，请重新读取最新存档。'}
    }
    const feedback=el('p','garden-view__status',valid?message:'花园存档暂不可读取，请重新打开背包；未执行任何操作。');feedback.setAttribute('role','status');feedback.setAttribute('aria-live','polite');element.append(feedback);
  }
  function render(view,message=''){
    if(disposed)return;
    current=view;renderContents(view,message);
  }
  return {element,render,dispose(){disposed=true;generation++;current=null;element.replaceChildren();}};
}
