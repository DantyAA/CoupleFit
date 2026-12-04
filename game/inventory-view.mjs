import {foodBuffView} from './food-buff-host.mjs';
import {createChestKitIcon} from './storage-chest-art.mjs';
import foliageImage from '../assets/2d/seedling.webp';
import carrotImage from '../assets/2d/inventory-carrot.webp';
import strawberryImage from '../assets/2d/inventory-strawberry.webp';
import pumpkinImage from '../assets/2d/inventory-pumpkin.webp';
import woodImage from '../assets/2d/inventory-wood.webp';
import stoneImage from '../assets/2d/resource-stones.webp';
import {FISH} from './fishing-store.mjs';
import {EXPLORATION_ITEMS} from './exploration-rules.mjs';
import soupImage from '../assets/2d/inventory-carrot-soup.webp';
import jamImage from '../assets/2d/inventory-strawberry-jam.webp';
import fishImage from '../assets/2d/inventory-fish.webp';
import seedPacketImage from '../assets/2d/inventory-seed-packet.webp';
import {WORKSHOP_PRODUCTS} from './workshop-catalog.mjs';
import {MARKET_CATALOG} from './economy-rules.mjs';

const crops = [
  {id: 'carrot', name: '胡萝卜', image: carrotImage},
  {id: 'strawberry', name: '草莓', image: strawberryImage},
  {id: 'pumpkin', name: '南瓜', image: pumpkinImage},
];

/** Render a read-only inventory snapshot with a seed selection control.
 * Call again with fresh snapshots when inventory changes. The caller owns the
 * container, dialog, persistence, and the selected seed's game action.
 */
export function createInventoryView({inventory, itemInstances, ownedTools, onSelectOwnedTool, foodBuffs, onConsumeDish, materials, fish, dishes, exploration, coins=0, currentCrop, onSelectSeed, onInstanceMove, onInstanceOrganize, onInstanceSell, onSaveSeeds, onExchangeSeeds, onStarterSeeds, onTrade, canGetStarterSeeds = false, message = ''}) {
  const root = document.createElement('div');
  root.className = 'inventory-view';

  function section(title, description) {
    const section = document.createElement('section');
    section.className = 'inventory-section';
    const heading = document.createElement('h3');
    heading.textContent = title;
    const help = document.createElement('p');
    help.className = 'inventory-section__hint';
    help.textContent = description;
    const grid = document.createElement('div');
    grid.className = 'inventory-grid';
    section.append(heading, help, grid);
    root.append(section);
    return grid;
  }

  function art(src) {
    const image = document.createElement('img');
    image.src = src;
    image.alt = '';
    image.draggable = false;
    return image;
  }

  const seedGrid = section('种子', '选择后用于播种；先找一块开垦好的土地。');
  const seedButtons = [];
  for (const crop of crops) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'inventory-item inventory-item--seed';
    button.dataset.crop = crop.id;
    button.setAttribute('aria-pressed', String(currentCrop === crop.id));
    button.setAttribute('aria-label', `${crop.name}种子，${inventory[`${crop.id}Seed`]} 个${currentCrop === crop.id ? '，已选择' : ''}`);
    const visual = document.createElement('span');
    visual.className = 'inventory-item__art inventory-item__art--seed';
    const packet=art(seedPacketImage);packet.className='inventory-item__packet';
    const badge=art(crop.image);badge.className='inventory-item__crop-badge';
    visual.append(packet,badge);
    const name = document.createElement('span');
    name.className = 'inventory-item__name';
    name.textContent = `${crop.name}种子`;
    const count = document.createElement('span');
    count.className = 'inventory-item__count';
    count.textContent = `× ${inventory[`${crop.id}Seed`]}`;
    const selected = document.createElement('span');
    selected.className = 'inventory-item__selected';
    selected.textContent = '已选择';
    button.append(visual, name, count, selected);
    button.addEventListener('click', () => {
      for (const item of seedButtons) {
        const isSelected = item.dataset.crop === crop.id;
        item.setAttribute('aria-pressed', String(isSelected));
        const itemCrop = crops.find(entry => entry.id === item.dataset.crop);
        item.setAttribute('aria-label', `${itemCrop.name}种子，${inventory[`${itemCrop.id}Seed`]} 个${isSelected ? '，已选择' : ''}`);
      }
      onSelectSeed(crop.id);
    });
    seedButtons.push(button);
    seedGrid.append(button);
  }

  function readonlyItem(grid, name, image, count, unit = '个') {
    const item = document.createElement('div');
    item.className = 'inventory-item inventory-item--readonly';
    item.setAttribute('aria-label', `${name}，${count} ${unit}`);
    const visual = document.createElement('span');
    visual.className = 'inventory-item__art';
    if(image)visual.append(art(image));
    const label = document.createElement('span');
    label.className = 'inventory-item__name';
    label.textContent = name;
    const quantity = document.createElement('span');
    quantity.className = 'inventory-item__count';
    quantity.textContent = `× ${count}`;
    item.append(visual, label, quantity);
    grid.append(item);
  }

  if(ownedTools?.length){
    const grid=section('随身工具','靠近目标后使用；开垦与浇水也可先选工具。');grid.classList.add('inventory-owned-tools');
    const icons={hoe:new URL('./icons/hoe.svg',import.meta.url).href,wateringCan:new URL('./icons/water.svg',import.meta.url).href};
    for(const tool of ownedTools){
      if(!tool)continue;
      readonlyItem(grid,tool.displayName,icons[tool.itemId],1,'件');const tile=grid.lastElementChild;tile.dataset.ownedTool=tool.itemId;tile.querySelector('.inventory-item__count').remove();
      const detail=document.createElement('span');detail.className='inventory-item__detail';detail.textContent=`等级 ${tool.upgradeLevel}`+(tool.itemId==='wateringCan'&&tool.waterLeft!==undefined?tool.waterLeft<=0?' · 待补水':` · 水量 ${tool.waterLeft}`:'');tile.append(detail);
      if(onSelectOwnedTool&&icons[tool.itemId]){const use=document.createElement('button');use.type='button';use.className='inventory-instance-select';use.textContent='拿在手上';use.setAttribute('aria-label',`拿起${tool.displayName}`);use.addEventListener('click',()=>onSelectOwnedTool(tool.itemId));tile.append(use);}
    }
  }
  if(itemInstances?.slots.some(Boolean)){
    const grid=section('物品收藏',`已用 ${itemInstances.slots.filter(Boolean).length}/${itemInstances.capacity} 格 · 品质与风味分别保存。`);
    if(onInstanceOrganize){const toolbar=document.createElement('div');toolbar.className='inventory-bank-toolbar';const organize=document.createElement('button');organize.type='button';organize.textContent='整理背包';organize.setAttribute('aria-label','整理背包，合并相同物品并排序');organize.disabled=itemInstances.slots.filter(Boolean).length<2;organize.onclick=()=>onInstanceOrganize(itemInstances.revision);const hint=document.createElement('span');hint.textContent='同品质、同风味才合并';toolbar.append(hint,organize);grid.before(toolbar);}
    let moving=null;const slotTiles=[];let moveControls=null;
    const images={carrot:carrotImage,strawberry:strawberryImage,pumpkin:pumpkinImage,strawberry_preserve:jamImage,pond_roe:new URL('../assets/2d/fishing/pond-roe.webp',import.meta.url).href,aged_roe:new URL('../assets/2d/fishing/pond-roe.webp',import.meta.url).href};
    function chooseTarget(slot){
      if(!moving)return;const selection=moving;moving=null;onInstanceMove(selection.from,slot,selection.mode,itemInstances.revision);
    }
    if(onInstanceMove){moveControls=document.createElement('div');moveControls.className='inventory-slot-controls';moveControls.hidden=true;const hint=document.createElement('span');hint.textContent='点击目标格放入；点原格取消。';const cancel=document.createElement('button');cancel.type='button';cancel.textContent='取消';cancel.onclick=()=>{moving=null;moveControls.hidden=true;for(const tile of slotTiles)tile.classList.remove('inventory-item--moving','inventory-item--target');};moveControls.append(hint,cancel);grid.before(moveControls);grid.classList.add('inventory-instance-grid');}
    for(let slot=0;slot<(onInstanceMove?itemInstances.capacity:itemInstances.slots.length);slot++){
      const item=itemInstances.slots[slot];
      if(!item){if(onInstanceMove){const empty=document.createElement('button');empty.type='button';empty.className='inventory-item inventory-item--empty';empty.dataset.instanceSlot=String(slot);empty.textContent=String(slot+1);empty.setAttribute('aria-label',`空格 ${slot+1}`);empty.onclick=()=>chooseTarget(slot);grid.append(empty);slotTiles.push(empty);}continue;}
      const id=item.itemId.replace(/^\(O\)/,''),name=item.displayName??item.internalName??item.name??WORKSHOP_PRODUCTS[id]?.name??id;
      const quality={0:'普通',1:'银品质',2:'金品质',4:'铱品质'}[item.quality]??`品质 ${item.quality}`;
      readonlyItem(grid,name,images[id],item.count);
      const tile=grid.lastElementChild,detail=document.createElement('span'),parent=item.preserveId??item.preservedParentSheetIndex,flavor=crops.find(c=>c.id===parent)?.name??FISH[parent]?.name??parent;
      if(id==='(BC)storage_chest_kit')tile.querySelector('.inventory-item__art').append(createChestKitIcon());
      detail.className='inventory-item__detail';detail.textContent=quality+(flavor?` · ${flavor}风味`:'');tile.insertBefore(detail,tile.lastElementChild);
      tile.setAttribute('aria-label',`${name}，${detail.textContent}，${item.count} 个`);tile.dataset.instanceSlot=String(slot);
      if(onInstanceMove){slotTiles.push(tile);tile.tabIndex=0;tile.addEventListener('click',event=>{if(moving&&!event.target.closest('button')){if(moving.from===slot){moving=null;moveControls.hidden=true;for(const t of slotTiles)t.classList.remove('inventory-item--moving','inventory-item--target');}else chooseTarget(slot);}});tile.addEventListener('keydown',event=>{if(moving&&(event.key==='Enter'||event.key===' ')){event.preventDefault();if(moving.from!==slot)chooseTarget(slot);}});
        const controls=document.createElement('div');controls.className='inventory-slot-actions';controls.hidden=true;const organize=document.createElement('button');organize.type='button';organize.className='inventory-instance-select';organize.textContent='整理';organize.setAttribute('aria-label',`整理${name}`);organize.setAttribute('aria-expanded','false');organize.onclick=()=>{controls.hidden=!controls.hidden;organize.setAttribute('aria-expanded',String(!controls.hidden));};tile.append(organize);for(const [mode,label] of [['all','移动'],['half','分半'],['one','分1个']]){const button=document.createElement('button');button.type='button';button.className='inventory-instance-select';button.textContent=label;button.disabled=mode!=='all'&&item.count<2;button.setAttribute('aria-label',`${label}${name}`);button.onclick=()=>{moving={from:slot,mode};moveControls.hidden=false;for(const target of slotTiles){target.classList.toggle('inventory-item--moving',target===tile);target.classList.toggle('inventory-item--target',target!==tile);}};controls.append(button);}tile.append(controls);}
      if(onInstanceSell&&WORKSHOP_PRODUCTS[id]&&item.quality===0&&Number.isSafeInteger(item.price)&&item.price>=0){
        const sell=document.createElement('button');sell.type='button';sell.className='inventory-seed-making';sell.textContent=`售出1个 · ${item.price}经营币`;sell.hidden=true;
        const select=document.createElement('button');select.type='button';select.className='inventory-instance-select';select.textContent='选择';select.setAttribute('aria-expanded','false');
        select.addEventListener('click',()=>{sell.hidden=!sell.hidden;select.setAttribute('aria-expanded',String(!sell.hidden));});
        sell.addEventListener('click',()=>onInstanceSell(slot,itemInstances.revision));tile.append(select,sell);
      }

    }
  }
  const produceGrid = section('收获', '种植成熟后收获；现有作物也可作为宠物礼物。');
  for (const crop of crops) readonlyItem(produceGrid, crop.name, crop.image, inventory[crop.id]);
  if(Object.hasOwn(inventory,'teaSapling')){const tea=section('盆栽茶树','茶树20日龄成熟，每月22–28日产叶；当前沿用绿叶临时图示。');readonlyItem(tea,'茶苗',foliageImage,inventory.teaSapling);readonlyItem(tea,'鲜茶叶',foliageImage,inventory.teaLeaf);}
  if (onTrade) {
    const market = section('农场集市', `经营币 ${coins} · 卖出收获，购买种子。`);
    for (const crop of crops) {
      const sell = document.createElement('button');
      sell.type='button'; sell.className='inventory-seed-making';
      sell.textContent=`出售${crop.name} · +${MARKET_CATALOG[crop.id].sell}`;
      sell.disabled=inventory[crop.id]<1;
      sell.addEventListener('click',()=>onTrade('sell',crop.id));market.append(sell);
      const sellAll=document.createElement('button');
      sellAll.type='button';sellAll.className='inventory-seed-making';
      const sellAllCount=inventory[crop.id];
      const sellAllLabel=`全部出售${crop.name} · ${sellAllCount} 个 · +${sellAllCount * MARKET_CATALOG[crop.id].sell}`;
      sellAll.textContent=sellAllLabel;
      sellAll.disabled=inventory[crop.id]<1;
      // Bulk sales consume the whole stack. Require a deliberate second tap,
      // while keeping the actual trade and stale-state checks with the host.
      let confirming=false;
      const cancelSellAll=document.createElement('button');
      cancelSellAll.type='button';cancelSellAll.className='inventory-seed-making';
      cancelSellAll.textContent='取消全部出售';cancelSellAll.hidden=true;
      cancelSellAll.setAttribute('aria-label',`取消全部出售${crop.name}`);
      const resetSellAll=()=>{confirming=false;sellAll.textContent=sellAllLabel;cancelSellAll.hidden=true};
      cancelSellAll.addEventListener('click',resetSellAll);
      sellAll.addEventListener('click',()=>{
        if(!confirming){confirming=true;sellAll.textContent=`确认出售全部 ${sellAllCount} 个${crop.name}？`;cancelSellAll.hidden=false;return}
        resetSellAll();onTrade('sell',crop.id,sellAllCount);
      });
      market.append(sellAll,cancelSellAll);
      const seed=`${crop.id}Seed`, buy=document.createElement('button');
      buy.type='button'; buy.className='inventory-seed-making';
      buy.textContent=`购买${crop.name}种子 · ${MARKET_CATALOG[seed].buy}`;
      buy.disabled=coins<MARKET_CATALOG[seed].buy;
      buy.addEventListener('click',()=>onTrade('buy',seed));market.append(buy);
    }
  }
  if (onSaveSeeds) {
    const seedMaking = section('农场留种', '用 1 个收获换取 2 个对应种子。');
    for (const crop of crops) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'inventory-seed-making';
      button.textContent = `留${crop.name}种`;
      button.setAttribute('aria-label', `用${crop.name}留种`);
      button.disabled = inventory[crop.id] < 1;
      button.addEventListener('click', () => onSaveSeeds(crop.id));
      seedMaking.append(button);
    }
    const status = document.createElement('p');
    status.className = 'inventory-seed-status';
    status.setAttribute('role','status');
    status.setAttribute('aria-live','polite');
    status.textContent = message;
    seedMaking.parentElement.append(status);
  }
  if (onExchangeSeeds) {
    const exchange=section('种子交换', '用 2 个其他作物的收获换 1 个种子。');exchange.classList.add('inventory-grid--exchange');
    for (const source of crops) for (const target of crops) {
      if(source.id===target.id)continue;
      const button=document.createElement('button');button.type='button';button.className='inventory-seed-making';
      button.textContent=`${source.name} ×2 换${target.name}种子`;
      button.setAttribute('aria-label',`用 2 个${source.name}换 1 个${target.name}种子`);
      button.disabled=inventory[source.id]<2;
      button.addEventListener('click',()=>onExchangeSeeds(source.id,target.id));exchange.append(button);
    }
  }
  if (canGetStarterSeeds && onStarterSeeds) {
    const supply = section('重新出发', '农场暂时没有种子或作物，可以免费领取基础种子。');
    const button = document.createElement('button');
    button.type = 'button'; button.className = 'inventory-seed-making';
    button.textContent = '领取 3 个胡萝卜种子';
    button.addEventListener('click', onStarterSeeds); supply.append(button);
  }
  const materialGrid = section('建造材料', '在岛上拾取，可用于建造家具。');
  readonlyItem(materialGrid, '木材', woodImage, materials.wood);
  readonlyItem(materialGrid, '石材', stoneImage, materials.stone);
  if (exploration && Object.entries(exploration).some(([,count])=>count>0)) {
    const gathered=section('采集袋','岛上采集到的材料，可在工坊中使用。');
    gathered.classList.add('inventory-gathered');
    for (const [id,count] of Object.entries(exploration)) {
      if (!Object.hasOwn(EXPLORATION_ITEMS,id) || !count) continue;
      const item=document.createElement('div');item.className='inventory-gathered__item';
      item.textContent=`${EXPLORATION_ITEMS[id].name} × ${count}`;gathered.append(item);
    }
  }
  if (dishes) {
    const dishGrid = section('料理', '享用一份会消耗料理，获得当天屋外行走轻快 8% 的游戏效果；不影响现实健康记录。再次享用替换效果，不叠加。');
    for(const[id,name,image]of[['carrot_soup','胡萝卜汤',soupImage],['strawberry_jam','草莓果酱',jamImage]]){
      readonlyItem(dishGrid,name,image,dishes[id],'份');
      if(onConsumeDish){const button=document.createElement('button');button.type='button';button.className='inventory-instance-select';button.dataset.consumeDish=id;button.textContent='享用 1 份';button.setAttribute('aria-label',`享用 1 份${name}`);button.disabled=dishes[id]<1;button.onclick=()=>onConsumeDish(id);dishGrid.lastElementChild.append(button);}
    }
    const active=foodBuffView(foodBuffs);if(active){const status=document.createElement('p');status.className='inventory-section__hint';status.textContent=active.name+' · '+active.description;dishGrid.parentElement.append(status);}
  }
  if (fish) {
    const fishGrid = section('鱼篓', '在池塘钓到的鱼，暂存于本机。');
    for (const [id, info] of Object.entries(FISH)) {
      readonlyItem(fishGrid, info.name, fishImage, fish[id], '条');
    }
  }
  return root;
}
