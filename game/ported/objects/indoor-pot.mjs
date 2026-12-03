/** IndoorPot.cs command orchestration. Crop/soil rules are reused; engine Bush,
 * fertilizer and inherited Object behavior are explicit dependencies, not mocks.
 * Returned consumed/produced/effects are plans; the host owns one transaction.
 */
import {normalizeCropData,resolvePlantableRules} from '../farming/crop-data.mjs';
import {createCropLifecycle,validateCropLifecycle,cropLifecycleReady,advanceCropLifecycle,regrowCropAfterHarvest,cropIsInSeason} from '../farming/crop-lifecycle.mjs';
import {isSoilWatered,overnightSoilWater} from '../farming/soil-water.mjs';
import {cropHarvestQuantity,cropHarvestQuality,cropHarvestMethodAllowed} from '../farming/crop-harvest.mjs';
const record=x=>x!==null&&typeof x==='object'&&!Array.isArray(x),clone=x=>JSON.parse(JSON.stringify(x)),id=x=>typeof x==='string'&&x.length>0&&x.length<=120&&!['__proto__','constructor','prototype'].includes(x),integer=x=>Number.isSafeInteger(x)&&x>=0;
export class IndoorPotError extends Error{constructor(code,message=code){super(message);this.code=code;this.name='IndoorPotError';}}
const fail=(code,message)=>{throw new IndoorPotError(code,message);};
function dependency(c,key){const fn=c.adapters?.[key];if(typeof fn!=='function')fail('DEPENDENCY_REQUIRED',`IndoorPot requires ${key}`);return fn;}
function cropData(c,seedId){if(typeof c.getCropData!=='function')fail('DEPENDENCY_REQUIRED','IndoorPot requires getCropData');const data=c.getCropData(seedId);return data==null?null:normalizeCropData(data);}
function seedId(c,item){return typeof c.resolveSeedId==='function'?c.resolveSeedId(item.itemId,c.location):item.itemId;}
function itemValid(item){return record(item)&&id(item.itemId)&&id(item.qualifiedItemId)&&typeof item.typeObject==='boolean'&&Number.isSafeInteger(item.category);}
function productValid(p){return record(p)&&id(p.itemId)&&integer(p.quantity)&&p.quantity>0&&integer(p.quality);}
function rain(c){if(typeof c.raining!=='boolean')fail('INVALID_WEATHER','Explicit game rain is required');return c.raining;}
function rebind(p){if(p.bush){p.bush.locationId=p.location.id;p.bush.tile={...p.tile};p.bush.inPot=true;}return p;}
export function createIndoorPot({id:potId,location,tile,uninitialized=false},{raining=false}={}){
 const p={schemaVersion:1,id:potId,location:clone(location),tile:clone(tile),soil:uninitialized?null:{state:0,crop:null,fertilizerId:null,shakeRotation:0,maxShake:0},bush:null,bushLoadDirty:true,heldObject:null,showNextIndex:false,readyForHarvest:false};
 if(!uninitialized&&p.location.isOutdoors&&raining){p.soil.state=1;p.showNextIndex=true;}validateIndoorPot(p);return p;
}
export function validateIndoorPot(p,c={}){
 const fields=['schemaVersion','id','location','tile','soil','bush','bushLoadDirty','heldObject','showNextIndex','readyForHarvest'];
 if(!record(p)||p.schemaVersion!==1||Object.keys(p).sort().join(',')!==fields.sort().join(',')||!id(p.id)||!record(p.location)||!id(p.location.id)||typeof p.location.isOutdoors!=='boolean'||!record(p.tile)||!integer(p.tile.x)||!integer(p.tile.y)||![p.bushLoadDirty,p.showNextIndex,p.readyForHarvest].every(v=>typeof v==='boolean')||p.heldObject!==null&&!productValid(p.heldObject))fail('INVALID_POT');
 if(p.soil!==null){const s=p.soil;if(!record(s)||!['state','crop','fertilizerId','shakeRotation','maxShake'].every(k=>Object.hasOwn(s,k))||!(s.fertilizerId===null||typeof s.fertilizerId==='string')||![s.shakeRotation,s.maxShake].every(Number.isFinite))fail('INVALID_POT_SOIL');isSoilWatered(s.state);if(s.crop!==null){if(!record(s.crop)||!id(s.crop.seedId)||!record(s.crop.lifecycle))fail('INVALID_POT_CROP');if(c.getCropData){const data=cropData(c,s.crop.seedId);if(!data)fail('UNKNOWN_CROP');validateCropLifecycle(s.crop.lifecycle,data);}}}
 if(p.bush!==null&&(!record(p.bush)||p.bush.inPot!==true||p.bush.locationId!==p.location.id||p.bush.tile?.x!==p.tile.x||p.bush.tile?.y!==p.tile.y||p.soil?.crop))fail('INVALID_POT_BUSH');return p;
}
export function indoorPotIsPlantableItem(item,c={}){
 if(!itemValid(item))fail('INVALID_ITEM');if(!item.typeObject||[c.ancientSeedId??'(O)499',c.treeFertilizerId??'(O)805'].includes(item.qualifiedItemId))return false;
 return item.category===-19||cropData(c,seedId(c,item))!==null||item.qualifiedItemId===(c.teaSaplingId??'(O)251')||typeof c.isTeaSapling==='function'&&c.isTeaSapling(item);
}
function cropReady(p,c){return Boolean(p.soil?.crop&&cropLifecycleReady(p.soil.crop.lifecycle,cropData(c,p.soil.crop.seedId)));}
function canPlant(p,item,c){
 if(item.category===-19)return dependency(c,'canApplyFertilizer')(clone(p.soil),clone(item),c)===true;
 if(p.soil.crop!==null)return false;const data=cropData(c,seedId(c,item));if(!data)return false;
 const decision=resolvePlantableRules(data.PlantableLocationRules,{isGardenPot:true,conditions:c.conditions??{},defaultAllowed:!p.location.isOutdoors||cropIsInSeason(data,{season:c.calendar?.season})});
 if(decision.unresolved)fail('DEPENDENCY_REQUIRED',`Unresolved planting condition: ${decision.unresolved}`);return decision.allowed;
}
function mergeResult(out,result){if(!record(result)||!Array.isArray(result.effects??[])||!Array.isArray(result.produced??[])||(result.produced??[]).some(p=>!productValid(p)))fail('INVALID_ADAPTER_RESULT');out.effects.push(...clone(result.effects??[]));out.produced.push(...clone(result.produced??[]));return result;}
function harvest(out,c,{usingScythe=false}={}){
 const p=out.state,s=p.soil;if(!cropReady(p,c))return false;const data=cropData(c,s.crop.seedId);if(!cropHarvestMethodAllowed(data,{usingScythe})){out.effects.push({type:'harvestToolRequired',method:data.HarvestMethod});return false;}
 const product=typeof c.adapters?.harvestCrop==='function'?c.adapters.harvestCrop(clone(s.crop),data,c):{itemId:data.HarvestItemId,quantity:cropHarvestQuantity(data,{farmingLevel:c.farmingLevel??0,rng:c.rng}),quality:cropHarvestQuality(data,{farmingLevel:c.farmingLevel??0,fertilizerLevel:c.fertilizerLevel??0,rng:c.rng})};
 if(!productValid(product))fail('INVALID_HARVEST_ITEM');if(typeof c.canAddProducts!=='function')fail('DEPENDENCY_REQUIRED','IndoorPot requires inventory capacity provider');if(c.canAddProducts([clone(product)])!==true){out.reason='inventory-full';return false;}
 const lifecycle=regrowCropAfterHarvest(s.crop.lifecycle,data);s.crop=lifecycle?{seedId:s.crop.seedId,lifecycle}:null;out.produced.push(clone(product));out.effects.push({type:'cropHarvest',usingScythe});return true;
}
/** Source methods become commands, retaining their return booleans separately
 * from state changes. A false handled result may still have tool/use effects. */
export function applyIndoorPotCommand(input,command,context={}){
 validateIndoorPot(input,context);if(!record(command)||typeof command.type!=='string')fail('INVALID_POT_COMMAND');
 const out={state:clone(input),handled:false,consumed:[],produced:[],effects:[],reason:null,baseToolRequired:false},p=out.state,c={...context,location:input.location};
 const soil=()=>{if(p.soil===null)fail('SOIL_NOT_INITIALIZED');return p.soil;};
 const water=()=>{soil().state=1;p.showNextIndex=true;};
 const applySoilAdapter=(name,...args)=>{const r=mergeResult(out,dependency(c,name)(clone(soil()),...args,c));if(!record(r.soil))fail('INVALID_ADAPTER_RESULT');p.soil=r.soil;return r;};
 const applyBushAdapter=(name,...args)=>{const r=mergeResult(out,dependency(c,name)(clone(p.bush),...args,c));if(!Object.hasOwn(r,'bush'))fail('INVALID_ADAPTER_RESULT');p.bush=r.bush;rebind(p);return r;};
 switch(command.type){
  case 'relocate':
   if(!record(command.location)||!record(command.tile))fail('INVALID_LOCATION');p.location=clone(command.location);p.tile=clone(command.tile);rebind(p);out.handled=true;out.effects.push({type:'soilLocationChanged'},{type:'bushLocationChanged'});break;
  case 'water':water();out.handled=true;break;
  case 'dropIn':{
   const item=command.item;if(command.actorId==null||item==null||p.bush!==null)break;if(!id(command.actorId)||!itemValid(item)||typeof command.probe!=='boolean')fail('INVALID_POT_DROP');soil();
   if(canPlant(p,item,c)){
    if(item.qualifiedItemId===(c.treeFertilizerId??'(O)805')){if(!command.probe)out.effects.push({type:'plantDenied',reason:'tree-fertilizer'});break;}
    if(command.probe){out.handled=true;break;}
    if(item.category===-19)applySoilAdapter('applyFertilizer',clone(item));
    else{const resolved=seedId(c,item),data=cropData(c,resolved);if(!data.Seasons.length)fail('CROP_HAS_NO_SEASONS');p.soil.crop={seedId:resolved,lifecycle:createCropLifecycle(data)};out.effects.push({type:'seedPlanted',itemId:item.itemId});}
    out.handled=true;out.consumed.push({itemId:item.itemId,quantity:1});break;
   }
   if(p.soil.crop===null&&item.qualifiedItemId===(c.teaSaplingId??'(O)251')){
    if(command.probe){out.handled=true;break;}
    p.bush=dependency(c,'createBush')({tile:{...p.tile},location:clone(p.location),size:3,inPot:true},c);if(!record(p.bush))fail('INVALID_ADAPTER_RESULT');rebind(p);p.bushLoadDirty=true;
    if(!p.location.isOutdoors)out.effects.push({type:'loadBushSprite'},{type:'sound',key:'coin'});out.consumed.push({itemId:item.itemId,quantity:1});out.handled=true;
   }break;
  }
  case 'dayUpdate':
   soil();if(typeof c.adapters?.baseDayUpdate==='function'){const r=mergeResult(out,c.adapters.baseDayUpdate(clone(p),c));if(r.heldObject!==undefined)p.heldObject=r.heldObject;}
   if(typeof c.adapters?.soilDayUpdate==='function')applySoilAdapter('soilDayUpdate');
   else{
    if(p.soil.fertilizerId!==null)fail('DEPENDENCY_REQUIRED','Fertilized soil requires soilDayUpdate');
    if(p.soil.crop){const data=cropData(c,p.soil.crop.seedId);p.soil.crop.lifecycle=advanceCropLifecycle(p.soil.crop.lifecycle,data,{watered:isSoilWatered(p.soil.state),outdoors:p.location.isOutdoors,inSeason:!p.location.isOutdoors||cropIsInSeason(data,{season:c.calendar?.season})});}
    // Garden pots are explicitly excluded from the paddy-near-water shortcut.
    p.soil.state=overnightSoilWater(p.soil.state);
   }
   p.showNextIndex=isSoilWatered(p.soil.state);if(p.location.isOutdoors&&rain(c))water();if(p.heldObject!==null)p.readyForHarvest=true;
   if(p.bush!==null)applyBushAdapter('bushDayUpdate');out.handled=true;break;
  case 'tool':{
   soil();const tool=command.tool;
   if(tool!==null){if(!record(tool)||typeof tool.type!=='string')fail('INVALID_TOOL');
    if(typeof c.adapters?.soilToolAction==='function')applySoilAdapter('soilToolAction',clone(tool));
    else if(tool.type==='wateringCan')water();
    else if(tool.type==='scythe')harvest(out,c,{usingScythe:true});
    else fail('DEPENDENCY_REQUIRED',`Tool ${tool.type} requires soilToolAction`);
    if(p.bush!==null){const r=applyBushAdapter('bushToolAction',clone(tool));if(r.remove)p.bush=null;out.handled=false;break;}
   }
   if(isSoilWatered(p.soil.state))water();
   if(typeof c.adapters?.baseToolAction==='function'){const r=mergeResult(out,c.adapters.baseToolAction(clone(p),tool,c));out.handled=r.handled===true;}
   else{out.baseToolRequired=true;out.effects.push({type:'baseObjectTool',tool:clone(tool)});}break;
  }
  case 'checkForAction':{
   if(command.actorId==null)break;if(!id(command.actorId)||typeof command.probe!=='boolean')fail('INVALID_ACTOR');soil();
   if(command.probe){out.handled=cropReady(p,c)||p.heldObject!==null||(p.bush!==null&&dependency(c,'bushInBloom')(clone(p.bush),c)===true);break;}
   if(c.actorMoving)out.effects.push({type:'haltAfterCheck',value:false});
   if(p.heldObject!==null){if(typeof c.canAddProducts!=='function')fail('DEPENDENCY_REQUIRED','IndoorPot requires inventory capacity provider');if(c.canAddProducts([clone(p.heldObject)])===true){out.produced.push(clone(p.heldObject));p.heldObject=null;p.readyForHarvest=false;out.effects.push({type:'sound',key:'coin'});out.handled=true;}else out.reason='inventory-full';break;}
   if(typeof c.adapters?.soilUseAction==='function'){const r=applySoilAdapter('soilUseAction');if(r.handled){out.handled=true;break;}}
   else if(harvest(out,c)){out.handled=true;break;}
   if(p.soil.crop?.lifecycle.phase>0&&p.soil.maxShake===0)out.effects.push({type:'cropShake',amplitude:Math.PI/32,rate:Math.PI/50},{type:'sound',key:'leafrustle',delayRangeMs:[0,100]});
   if(p.bush!==null)applyBushAdapter('bushUseAction');break;
  }
  case 'playerEntry':out.effects.push({type:'basePlayerEntry'});if(p.soil)out.effects.push({type:'soilPlayerEntry',tile:clone(p.tile)});break;
  case 'tick':
   if(!Number.isFinite(command.elapsedMs)||command.elapsedMs<0)fail('INVALID_ELAPSED_TIME');out.effects.push({type:'baseObjectTick',elapsedMs:command.elapsedMs});soil();
   if(typeof c.adapters?.soilTick==='function')applySoilAdapter('soilTick',command.elapsedMs);else if(p.soil.maxShake!==0)fail('DEPENDENCY_REQUIRED','Shaking soil requires soilTick');
   if(p.bush!==null)applyBushAdapter('bushTick',command.elapsedMs);if(p.bushLoadDirty){if(p.bush)out.effects.push({type:'loadBushSprite'});p.bushLoadDirty=false;}break;
  default:fail('INVALID_POT_COMMAND');
 }
 rebind(p);validateIndoorPot(p,context);if(out.produced.some(v=>!productValid(v)))fail('INVALID_ADAPTER_RESULT');return out;
}
export function indoorPotRenderPlan(p,c={}){
 validateIndoorPot(p,c);if(!p.soil)fail('SOIL_NOT_INITIALIZED');const tileSize=c.tileSize??64;if(!Number.isFinite(tileSize)||tileSize<=0)fail('INVALID_TILE_SIZE');
 const scale=tileSize/64,x=p.tile.x*tileSize,y=p.tile.y*tileSize,layers=[{kind:'pot',frame:p.showNextIndex?1:0,x,y:y-tileSize,width:tileSize,height:tileSize*2,alpha:c.alpha??1,depth:Math.max(0,((p.tile.y+1)*64-24)/10000)+p.tile.x*.00001}];
 if(p.soil.fertilizerId!==null&&p.soil.fertilizerId!=='0')layers.push({kind:'fertilizer',itemId:p.soil.fertilizerId,x:x+4*scale,y:y-12*scale,cropSize:13,depth:(p.tile.y+.65)*64/10000+p.tile.x*.00001});
 if(p.soil.crop){const data=cropData(c,p.soil.crop.seedId);layers.push({kind:'crop',seedId:p.soil.crop.seedId,lifecycle:clone(p.soil.crop.lifecycle),offset:{x:32*scale,y:8*scale},tint:isSoilWatered(p.soil.state)&&p.soil.crop.lifecycle.phase===0&&!data.IsRaised?[180,100,200]:[255,255,255],rotation:p.soil.shakeRotation});}
 if(p.heldObject)layers.push({kind:'heldObject',item:clone(p.heldObject),x,y:y-48*scale,alpha:1,depth:(p.tile.y+.66)*64/10000+p.tile.x*.00001});
 if(p.bush)layers.push({kind:'bush',state:clone(p.bush),offsetY:-24*scale});return {typeDefinitionId:'(BC)',id:p.id,location:clone(p.location),tile:clone(p.tile),layers};
}
