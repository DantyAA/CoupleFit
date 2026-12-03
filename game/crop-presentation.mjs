import {CROPS} from './overworld-systems.mjs';
import {currentCropData} from './ported/farming/current-crop-adapter.mjs';
import {cropLifecycleReady,validateCropLifecycle} from './ported/farming/crop-lifecycle.mjs';
import {cropGrowthStage} from './ported/farming/crop-growth.mjs';
/** Derived visual only: completed watered days determine growth; watering
 * today darkens the soil, but does not make the crop grow before next day. */
export function cropPresentation(plot){
 if(!plot||typeof plot.crop!=='string'||!Object.hasOwn(CROPS,plot.crop)||!Number.isInteger(plot.watered)||plot.watered<0||plot.watered>CROPS[plot.crop].waters||typeof plot.wateredToday!=='boolean')throw new TypeError('Invalid crop presentation');
 const {crop,watered,wateredToday}=plot,required=CROPS[crop].waters;
 const data=currentCropData(crop);
 if(plot.lifecycle)validateCropLifecycle(plot.lifecycle,data);
 const ripe=plot.lifecycle?cropLifecycleReady(plot.lifecycle,data):cropGrowthStage(data.DaysInPhase,watered).ready;
 const texture=ripe?crop:watered===0&&!plot.lifecycle?.fullyGrown?'seedling':`${crop}-young`;
 const size=ripe?{width:58,height:54}:watered===0&&!plot.lifecycle?.fullyGrown?{width:40,height:38}:required===3&&watered===1?{width:44,height:42}:{width:51,height:48};
 const indicator=ripe?'ready':wateredToday?null:'needs-water';
 return {texture,...size,soilTint:wateredToday?0xc8b19a:0xffffff,indicator};
}
