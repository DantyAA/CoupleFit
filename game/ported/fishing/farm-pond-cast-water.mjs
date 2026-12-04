import {containsWorldPoint} from '../../world-expansion.mjs';

const textureKeys = new Set(['pond', 'pond-winter']);
const sourceSize = {width:768, height:427};
// Manually marked on both farm-pond.webp versions at source size, inside their
// common open water. The shore, reeds and floating plants are outside this area.
const openWater = {x:252, y:174, width:193, height:94};
const publicPond = {x:1480, y:475, width:510, height:340};

/** Same fixed water calibration shared by physical pond devices and casts. */
export function farmPondOpenWater(point){return containsWorldPoint({x:publicPond.x-publicPond.width/2+openWater.x*publicPond.width/sourceSize.width,y:publicPond.y-publicPond.height/2+openWater.y*publicPond.height/sourceSize.height,width:openWater.width*publicPond.width/sourceSize.width,height:openWater.height*publicPond.height/sourceSize.height},point?.x,point?.y);}

/** Create a world-point query from FarmScene's public pondSprite alone.
 * A different layout or texture keeps target selection disabled; the host keeps
 * its fixed south bank action. The host supplies separate bank and cast-line tests.
 */
export function createFarmPondCastWater(pondSprite) {
  const {x, y, displayWidth, displayHeight, originX, originY, texture, rotation, flipX, flipY} = pondSprite ?? {};
  if (x !== publicPond.x || y !== publicPond.y ||
      displayWidth !== publicPond.width || displayHeight !== publicPond.height ||
      originX !== .5 || originY !== .5 || rotation !== 0 || flipX || flipY || !textureKeys.has(texture?.key))
    return null;

  const scaleX = displayWidth / sourceSize.width;
  const scaleY = displayHeight / sourceSize.height;
  const bounds = {
    x:x - displayWidth * originX + openWater.x * scaleX,
    y:y - displayHeight * originY + openWater.y * scaleY,
    width:openWater.width * scaleX,
    height:openWater.height * scaleY,
  };
  return point => containsWorldPoint(bounds, point?.x, point?.y);
}
