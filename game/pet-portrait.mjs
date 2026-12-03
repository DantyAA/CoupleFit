import {createIslandAlbum} from './island-album.mjs';
import cottageArt from '../assets/2d/pet-room-cottage-v1.webp';

const WIDTH = 720;
const HEIGHT = 480;

function loadPortraitImage(url) {
  const image = new Image();
  return new Promise((resolve,reject) => {
    image.onload = () => resolve(image);
    image.onerror = () => reject(Error('留影素材暂时无法读取。'));
    image.src = url;
  });
}

async function renderPortrait({catUrl,catSheetUrl,giftArt}) {
  const [cottage, cat, gift] = await Promise.all([
    loadPortraitImage(cottageArt),
    loadPortraitImage(catSheetUrl || catUrl),
    giftArt ? loadPortraitImage(giftArt) : null,
  ]);
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw Error('当前设备暂时无法生成留影。');
  const backgroundScale = Math.max(WIDTH / cottage.naturalWidth, HEIGHT / cottage.naturalHeight);
  const backgroundWidth = cottage.naturalWidth * backgroundScale;
  const backgroundHeight = cottage.naturalHeight * backgroundScale;
  ctx.drawImage(cottage, (WIDTH-backgroundWidth)/2, (HEIGHT-backgroundHeight)*0.52, backgroundWidth, backgroundHeight);

  const sourceWidth = cat.naturalWidth / (catSheetUrl ? 4 : 1);
  const catScale = Math.min(WIDTH*0.62/sourceWidth, HEIGHT*0.96/cat.naturalHeight);
  const catWidth = sourceWidth * catScale;
  const catHeight = cat.naturalHeight * catScale;
  ctx.fillStyle = '#4b322b50';
  ctx.beginPath();
  ctx.ellipse(WIDTH/2, HEIGHT*0.87, WIDTH*0.15, HEIGHT*0.03, 0, 0, 2*Math.PI);
  ctx.fill();
  ctx.drawImage(cat, 0, 0, sourceWidth, cat.naturalHeight, (WIDTH-catWidth)/2, HEIGHT*0.98-catHeight, catWidth, catHeight);

  if (gift) {
    const giftScale = 112 / Math.max(gift.naturalWidth,gift.naturalHeight);
    const giftWidth = gift.naturalWidth * giftScale;
    const giftHeight = gift.naturalHeight * giftScale;
    ctx.drawImage(gift, WIDTH*0.88-giftWidth, HEIGHT*0.91-giftHeight, giftWidth, giftHeight);
  }
  return canvas.toDataURL('image/png');
}

export function createPetPortrait({catUrl,catSheetUrl,getGiftArt}) {
  const section = document.createElement('section');
  section.className = 'pet-room-photo';
  section.setAttribute('aria-label','团团留影');

  const take = document.createElement('button');
  take.type = 'button';
  take.className = 'pet-room-photo-button';
  take.textContent = '给团团留影';

  const preview = document.createElement('img');
  preview.alt = '团团的小屋留影';
  preview.hidden = true;
  const save = document.createElement('button');
  save.type = 'button';
  save.className = 'pet-room-photo-button';
  save.textContent = '收入本机相册';
  save.hidden = true;

  const status = document.createElement('p');
  status.setAttribute('role','status');
  section.append(take,preview,save,status);

  let capture = null;
  take.onclick = async () => {
    take.disabled = true;
    const previousSaveDisabled = save.disabled;
    save.disabled = true;
    status.textContent = '正在生成留影…';
    try {
      const image = await renderPortrait({catUrl,catSheetUrl,giftArt:getGiftArt()});
      if (!section.isConnected) return;
      capture = image;
      preview.src = image;
      preview.hidden = false;
      save.hidden = false;
      save.disabled = false;
      status.textContent = '';
    } catch (error) {
      if (section.isConnected) {
        status.textContent = error.message || '留影未生成。';
        save.disabled = previousSaveDisabled;
      }
    } finally {
      take.disabled = false;
    }
  };

  save.onclick = async () => {
    if (!capture || save.disabled) return;
    take.disabled = true;
    save.disabled = true;
    status.textContent = '正在保存留影…';
    try {
      await createIslandAlbum().add(capture);
      if (section.isConnected) status.textContent = '已收入本机相册。';
    } catch (error) {
      if (section.isConnected) {
        status.textContent = error.message || '留影未保存。';
        save.disabled = false;
      }
    } finally {
      take.disabled = false;
    }
  };

  return section;
}
