import carrotImage from '../assets/2d/inventory-carrot.webp';
import strawberryImage from '../assets/2d/inventory-strawberry.webp';
import pumpkinImage from '../assets/2d/inventory-pumpkin.webp';
import woodImage from '../assets/2d/inventory-wood.webp';
import stoneImage from '../assets/2d/resource-stones.webp';
import {FISH} from './fishing-store.mjs';
import soupImage from '../assets/2d/inventory-carrot-soup.webp';
import jamImage from '../assets/2d/inventory-strawberry-jam.webp';
import fishImage from '../assets/2d/inventory-fish.webp';
import seedPacketImage from '../assets/2d/inventory-seed-packet.webp';

const crops = [
  {id: 'carrot', name: '胡萝卜', image: carrotImage},
  {id: 'strawberry', name: '草莓', image: strawberryImage},
  {id: 'pumpkin', name: '南瓜', image: pumpkinImage},
];

/** Render a read-only inventory snapshot with a seed selection control.
 * Call again with fresh snapshots when inventory changes. The caller owns the
 * container, dialog, persistence, and the selected seed's game action.
 */
export function createInventoryView({inventory, materials, fish, dishes, currentCrop, onSelectSeed, onSaveSeeds, onExchangeSeeds, onStarterSeeds, canGetStarterSeeds = false, message = ''}) {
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
    visual.append(art(image));
    const label = document.createElement('span');
    label.className = 'inventory-item__name';
    label.textContent = name;
    const quantity = document.createElement('span');
    quantity.className = 'inventory-item__count';
    quantity.textContent = `× ${count}`;
    item.append(visual, label, quantity);
    grid.append(item);
  }

  const produceGrid = section('收获', '种植成熟后收获；现有作物也可作为宠物礼物。');
  for (const crop of crops) readonlyItem(produceGrid, crop.name, crop.image, inventory[crop.id]);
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
  if (dishes) {
    const dishGrid = section('料理', '用农场收获制作，保存在本机。');
    readonlyItem(dishGrid, '胡萝卜汤', soupImage, dishes.carrot_soup, '份');
    readonlyItem(dishGrid, '草莓果酱', jamImage, dishes.strawberry_jam, '份');
  }
  if (fish) {
    const fishGrid = section('鱼篓', '在池塘钓到的鱼，暂存于本机。');
    for (const [id, info] of Object.entries(FISH)) {
      readonlyItem(fishGrid, info.name, fishImage, fish[id], '条');
    }
  }
  return root;
}
