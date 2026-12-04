import {createIslandAlbum} from './island-album.mjs';
import cottageArt from '../assets/2d/pet-room-cottage-v1.webp';
import tailSwishArt from '../assets/2d/silver-cat-tail-swish.webp';

const WIDTH = 720;
const HEIGHT = 480;
const CAT_SHEET_FRAMES = 4;
const TAIL_SHEET_FRAMES = 9;

function frameAtPosition(position, frameCount) {
  if (!position.endsWith('%')) return 0;
  const offset = Number(position.slice(0,-1));
  return offset >= 0 && offset <= 100 ? Math.round(offset*(frameCount-1)/100) : 0;
}

export function readPetPortraitFrame(sprite) {
  if (!sprite) return 0;
  const style = getComputedStyle(sprite);
  if (sprite.dataset.reaction !== 'play') return frameAtPosition(style.backgroundPositionX,CAT_SHEET_FRAMES);
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return 0;

  const approved = new URL(tailSwishArt,sprite.ownerDocument.baseURI).href;
  const approvedImage = [`url("${approved}")`,`url('${approved}')`,`url(${approved})`];
  if (!approvedImage.includes(style.backgroundImage) || style.backgroundSize !== '900% 100%') return 0;
  return {atlas:'tail',index:frameAtPosition(style.backgroundPositionX,TAIL_SHEET_FRAMES)};
}

function loadPortraitImage(url) {
  const image = new Image();
  return new Promise((resolve,reject) => {
    image.onload = () => resolve(image);
    image.onerror = () => reject(Error('留影素材暂时无法读取。'));
    image.src = url;
  });
}

async function loadCatPortrait(catUrl,catSheetUrl,catFrame) {
  const {atlas,index} = catFrame ?? {};
  if (atlas === 'tail' && Number.isInteger(index) && index >= 0 && index < TAIL_SHEET_FRAMES) {
    try {
      // CSS only selects a frame. The actual image source is the imported atlas.
      const image = await loadPortraitImage(tailSwishArt);
      if (image.naturalWidth === 543*TAIL_SHEET_FRAMES && image.naturalHeight === 724) {
        return {image,index,frameCount:TAIL_SHEET_FRAMES};
      }
    } catch {/* Fall back to the original portrait if the tail sheet is unavailable. */}
  }
  const image = await loadPortraitImage(catSheetUrl || catUrl);
  const frameCount = catSheetUrl ? CAT_SHEET_FRAMES : 1;
  const fallbackIndex = Number.isInteger(catFrame) && catFrame >= 0 && catFrame < frameCount ? catFrame : 0;
  return {image,index:fallbackIndex,frameCount};
}

async function renderPortrait({catUrl,catSheetUrl,catFrame,giftArt,bowlArt}) {
  const giftUrl = typeof giftArt === 'string' ? giftArt : giftArt?.url;
  const [cottage, catPortrait, gift, bowl] = await Promise.all([
    loadPortraitImage(cottageArt),
    loadCatPortrait(catUrl,catSheetUrl,catFrame),
    giftUrl ? loadPortraitImage(giftUrl) : null,
    bowlArt ? loadPortraitImage(bowlArt) : null,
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

  const {image:cat,index,frameCount} = catPortrait;
  const sourceWidth = cat.naturalWidth / frameCount;
  const sourceX = index*sourceWidth;
  const catScale = Math.min(WIDTH*0.62/sourceWidth, HEIGHT*0.96/cat.naturalHeight);
  const catWidth = sourceWidth * catScale;
  const catHeight = cat.naturalHeight * catScale;
  ctx.fillStyle = '#4b322b50';
  ctx.beginPath();
  ctx.ellipse(WIDTH/2, HEIGHT*0.87, WIDTH*0.15, HEIGHT*0.03, 0, 0, 2*Math.PI);
  ctx.fill();
  ctx.drawImage(cat, sourceX, 0, sourceWidth, cat.naturalHeight, (WIDTH-catWidth)/2, HEIGHT*0.98-catHeight, catWidth, catHeight);

  for (const {image, frame, size, x, anchor} of [
    {image:bowl, size:74, x:.64, anchor:.5},
    {image:gift, frame:giftArt?.frame, size:112, x:.88, anchor:1},
  ]) {
    if (!image) continue;
    const sourceWidth = frame?.width ?? image.naturalWidth;
    const sourceHeight = frame?.height ?? image.naturalHeight;
    const scale = size / Math.max(sourceWidth,sourceHeight);
    const width = sourceWidth * scale;
    const height = sourceHeight * scale;
    const left = WIDTH*x-width*anchor;
    const top = HEIGHT*.91-height;
    if (frame) ctx.drawImage(image,frame.x,frame.y,sourceWidth,sourceHeight,left,top,width,height);
    else ctx.drawImage(image,left,top,width,height);
  }
  return canvas.toDataURL('image/png');
}

export function createPetPortrait({catUrl,catSheetUrl,getCatFrame,getGiftArt,getBowlArt}) {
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
      const catFrame = getCatFrame?.() ?? 0;
      const giftArt = getGiftArt();
      const bowlArt = getBowlArt?.();
      const image = await renderPortrait({catUrl,catSheetUrl,catFrame,giftArt,bowlArt});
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
