/** Public-pond cast geometry; no fish ledger, facility inventory or storage. */
import {createFarmPondCastWater} from './ported/fishing/farm-pond-cast-water.mjs';
import {resolveFishingCastTarget} from './ported/fishing/cast-target.mjs';
import {createNavigator} from './pathfinding.mjs';
import {PLANNED_FARM_BOUNDS} from './world-expansion.mjs';
// CoupleFit's existing implicit starter rod, explicit world-pixel calibration.
export const PUBLIC_POND_ROD=Object.freeze({minDistance:95,maxDistance:320,fullChargeMs:1000});
export function publicPondFixedTarget(scene){const sprite=scene?.pondSprite;if(!createFarmPondCastWater(sprite))return null;return{x:sprite.x,y:sprite.y+sprite.displayHeight*(236/427-.5)};}
export function resolvePublicPondCast(scene,cast,obstacles){const water=createFarmPondCastWater(scene?.pondSprite);if(!water)return{ok:false,reason:'not-fishable-water'};const line=createNavigator({width:PLANNED_FARM_BOUNDS.width,height:PLANNED_FARM_BOUNDS.height,cellSize:24,radius:0,obstacles});return resolveFishingCastTarget({origin:{x:scene.player.x,y:scene.player.y},target:cast.target,maxDistance:cast.maxDistance,isBank:p=>Math.hypot(p.x-1480,p.y-630)<=105&&scene.navigator.isWalkable(scene.player.body.center),isFishableWater:water,isCastPathClear:(a,b)=>line.segmentClear(a,b)});}
export const CAST_REFUSALS=Object.freeze({'invalid-input':'抛竿信息已失效，请重新选择水点。','not-on-bank':'先站稳在池塘南岸。','out-of-range':'蓄力还不够到达这个水点，请长按再松手。','not-fishable-water':'这个落点不在当前开阔水面。',blocked:'鱼线被树木或建筑挡住了，请换一个位置。'});
