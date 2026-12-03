/** GiantCrop.cs + Crop.newDay's giant conversion, without engine globals.
 * Catalog, RNG, conditions and item queries belong to the host. No world data,
 * original art or gameplay catalog is bundled, and no storage is written here. */
import {resourceClumpBoundingBox,resourceClumpOccupiesTile} from '../terrain/resource-clump.mjs';
export {resourceClumpBoundingBox as giantCropBoundingBox,resourceClumpOccupiesTile as giantCropOccupiesTile};
const record=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const int=(v,min=0)=>Number.isSafeInteger(v)&&v>=min;
const text=v=>typeof v==='string'&&v.length>0;
const bad=message=>{throw new TypeError(message||'Invalid giant crop input');};
const clone=v=>structuredClone(v);
function randomValue(random){if(typeof random!=='function')bad('Giant crop RNG is required');const n=random();if(!Number.isFinite(n)||n<0||n>=1)bad('Invalid giant crop RNG value');return n;}
function randomInt(random,min,max){if(!int(min)||!int(max)||max<min||!Number.isSafeInteger(max-min+1))bad('Invalid giant crop random range');return min+Math.floor(randomValue(random)*(max-min+1));}
function chance(value){if(!Number.isFinite(value)||value<0||value>1)bad('Invalid giant crop chance');return value;}
function matches(condition,checkCondition,context){if(condition===null)return true;if(typeof checkCondition!=='function')bad('Giant crop condition resolver is required');const result=checkCondition(condition,clone(context));if(typeof result!=='boolean')bad('Unresolved giant crop condition');return result;}
function point(p){if(!record(p)||!int(p.x)||!int(p.y))bad('Invalid giant crop tile');return {x:p.x,y:p.y};}
function dimensions(p){if(!record(p)||!int(p.x,1)||!int(p.y,1)||p.x>256||p.y>256)bad('Invalid giant crop dimensions');return {x:p.x,y:p.y};}
export function qualifyGiantCropItemId(id){if(!text(id))return null;return id.startsWith('(')?id:`(O)${id}`;}
export function normalizeGiantCropData(input){
 if(!record(input))bad();
 const data={FromItemId:null,HarvestItems:null,Texture:null,TexturePosition:{x:0,y:0},TileSize:{x:3,y:3},Health:3,Chance:.01,Condition:null,CustomFields:null,...clone(input)};
 if(Object.keys(data).some(k=>!['FromItemId','HarvestItems','Texture','TexturePosition','TileSize','Health','Chance','Condition','CustomFields'].includes(k))||data.FromItemId!==null&&!text(data.FromItemId)||data.Texture!==null&&!text(data.Texture)||!int(data.Health,1)||data.Condition!==null&&typeof data.Condition!=='string')bad();
 data.TexturePosition=point(data.TexturePosition);data.TileSize=dimensions(data.TileSize);chance(data.Chance);
 if(data.CustomFields!==null&&(!record(data.CustomFields)||!Object.values(data.CustomFields).every(v=>typeof v==='string')))bad();
 if(data.HarvestItems!==null){if(!Array.isArray(data.HarvestItems)||data.HarvestItems.length>256)bad();data.HarvestItems=data.HarvestItems.map(raw=>{
  if(!record(raw))bad();const drop={Chance:1,Condition:null,ForShavingEnchantment:null,ScaledMinStackWhenShaving:2,ScaledMaxStackWhenShaving:2,...raw};chance(drop.Chance);
  if(drop.Condition!==null&&typeof drop.Condition!=='string'||drop.ForShavingEnchantment!==null&&typeof drop.ForShavingEnchantment!=='boolean')bad();
  for(const key of ['ScaledMinStackWhenShaving','ScaledMaxStackWhenShaving'])if(drop[key]!==null&&!int(drop[key]))bad();
  if(drop.ScaledMinStackWhenShaving!==null&&drop.ScaledMaxStackWhenShaving!==null&&drop.ScaledMinStackWhenShaving>drop.ScaledMaxStackWhenShaving)bad();
  return Object.freeze(drop);
 });}
 return Object.freeze(data);
}
export function giantCropCandidates(catalog,harvestItemId,{qualify=qualifyGiantCropItemId}={}){
 if(!Array.isArray(catalog)||typeof qualify!=='function')bad();const ids=new Set();
 const entries=catalog.map(entry=>{if(!record(entry)||!text(entry.id)||ids.has(entry.id))bad('Invalid giant crop catalog');ids.add(entry.id);return {id:entry.id,data:normalizeGiantCropData(entry.data)};});
 const qualified=qualify(harvestItemId);if(qualified===null)return [];if(!text(qualified))bad('Invalid qualified giant crop item ID');
 return entries.filter(entry=>{if(entry.data.FromItemId===null)return false;const itemId=qualify(entry.data.FromItemId);if(itemId!==null&&!text(itemId))bad('Invalid qualified giant crop item ID');return itemId===qualified;});
}
export function createGiantCrop({id,dataId,tile,data=null}){
 if(!text(id)||!text(dataId))bad();const def=data===null?null:normalizeGiantCropData(data);
 const pos=point(tile),width=def?.TileSize.x??3,height=def?.TileSize.y??3;if(!int(pos.x+width)||!int(pos.y+height))bad('Giant crop footprint overflow');
 return {id,kind:'giant-crop',dataId,tile:pos,width,height,health:def?.Health??3,shakeTimer:0,needsUpdate:true};
}
function validateClump(state){if(!record(state)||!text(state.id)||state.kind!=='giant-crop'||!text(state.dataId)||!int(state.width,1)||!int(state.height,1)||state.width>256||state.height>256||!Number.isFinite(state.health)||state.health<=0||state.health>Number.MAX_SAFE_INTEGER||!Number.isFinite(state.shakeTimer)||typeof state.needsUpdate!=='boolean')bad('Invalid giant crop state');point(state.tile);if(!int(state.tile.x+state.width)||!int(state.tile.y+state.height))bad('Giant crop footprint overflow');}
function rectOverlaps(a,b){return a.tile.x<b.tile.x+b.width&&a.tile.x+a.width>b.tile.x&&a.tile.y<b.tile.y+b.height&&a.tile.y+a.height>b.tile.y;}
function validateWorld(world){
 if(!record(world)||!int(world.revision)||!Array.isArray(world.crops)||!Array.isArray(world.clumps))bad('Invalid giant crop world');
 const ids=new Set(),positions=new Set();for(const crop of world.crops){if(!record(crop)||!text(crop.id)||!text(crop.harvestItemId)||ids.has(crop.id))bad('Invalid giant crop source plant');point(crop);const key=`${crop.x},${crop.y}`;if(positions.has(key))bad('Duplicate giant crop source tile');positions.add(key);ids.add(crop.id);}
 const clumpIds=new Set();for(const clump of world.clumps){if(!record(clump)||!text(clump.id)||clumpIds.has(clump.id)||!int(clump.width,1)||!int(clump.height,1))bad('Invalid world clump');point(clump.tile);if(!int(clump.tile.x+clump.width)||!int(clump.tile.y+clump.height))bad('Invalid world clump footprint');clumpIds.add(clump.id);}
}
/** Run AFTER the anchor's successful daily phase advancement. Neighbours need
 * matching raw harvest IDs, not their own maturity/water/quality checks. */
export function planGiantCropGrowth(world,{anchorId,anchorState,location,catalog,nextId,randomForCandidate,checkCondition,qualify}={}){
 validateWorld(world);if(!text(anchorId)||!text(nextId)||world.clumps.some(c=>c.id===nextId)||!record(anchorState)||!int(anchorState.phase)||!int(anchorState.phaseCount,1)||anchorState.phase>=anchorState.phaseCount||['dead','inSeason','needsWatering','watered'].some(k=>typeof anchorState[k]!=='boolean')||!record(location)||['outdoors','isFarm','allowGiantCrops'].some(k=>typeof location[k]!=='boolean'))bad();
 const anchor=world.crops.find(c=>c.id===anchorId);if(!anchor)bad('Missing giant crop anchor');
 if(location.outdoors&&(anchorState.dead||!anchorState.inSeason)||!anchorState.watered&&anchorState.needsWatering||anchorState.phase!==anchorState.phaseCount-1||!location.isFarm&&!location.allowGiantCrops)return null;
 const candidates=giantCropCandidates(catalog,anchor.harvestItemId,{qualify});
 for(const candidate of candidates){
  const {id,data}=candidate,context={anchor:clone(anchor),location:clone(location),dataId:id};
  if(data.Chance<1){if(typeof randomForCandidate!=='function')bad('Giant crop daily RNG factory is required');if(randomValue(randomForCandidate(id,clone(anchor)))>=data.Chance)continue;}
  if(!matches(data.Condition,checkCondition,context))continue;
  const removeCropIds=[],sourceCrops=[];let valid=true;
  for(let y=anchor.y;y<anchor.y+data.TileSize.y&&valid;y++)for(let x=anchor.x;x<anchor.x+data.TileSize.x;x++){
   const crop=world.crops.find(c=>c.x===x&&c.y===y);if(!crop||crop.harvestItemId!==anchor.harvestItemId){valid=false;break;}removeCropIds.push(crop.id);sourceCrops.push(clone(crop));
  }
  if(!valid)continue;
  const addClump=createGiantCrop({id:nextId,dataId:id,tile:anchor,data});
  if(world.clumps.some(c=>rectOverlaps(c,addClump)))continue;
  return {expectedRevision:world.revision,removeCropIds,sourceCrops,addClump};
 }
 return null;
}
/** Atomic immutable application for the host's SAME world snapshot. Extra keys
 * (including soil) are retained unchanged; nothing is written to storage. */
export function applyGiantCropGrowthPlan(world,plan){
 validateWorld(world);if(!record(plan)||plan.expectedRevision!==world.revision)throw new Error('GIANT_CROP_REVISION_CONFLICT');
 if(world.revision===Number.MAX_SAFE_INTEGER)throw new RangeError('Giant crop revision limit');
 validateClump(plan.addClump);if(!Array.isArray(plan.removeCropIds)||!Array.isArray(plan.sourceCrops)||plan.removeCropIds.length!==plan.addClump.width*plan.addClump.height||plan.sourceCrops.length!==plan.removeCropIds.length||new Set(plan.removeCropIds).size!==plan.removeCropIds.length||world.clumps.some(c=>c.id===plan.addClump.id||rectOverlaps(c,plan.addClump)))bad('Invalid giant crop growth plan');
 const expected=new Set();for(let y=plan.addClump.tile.y;y<plan.addClump.tile.y+plan.addClump.height;y++)for(let x=plan.addClump.tile.x;x<plan.addClump.tile.x+plan.addClump.width;x++)expected.add(`${x},${y}`);
 let harvest=null;for(const id of plan.removeCropIds){const before=plan.sourceCrops.find(c=>c.id===id),current=world.crops.find(c=>c.id===id);if(!before||!current||JSON.stringify(before)!==JSON.stringify(current)||!expected.delete(`${current.x},${current.y}`)||harvest!==null&&current.harvestItemId!==harvest)throw new Error('GIANT_CROP_SOURCE_CHANGED');harvest=current.harvestItemId;}
 if(expected.size)bad('Incomplete giant crop footprint');
 return {...world,revision:world.revision+1,crops:world.crops.filter(c=>!plan.removeCropIds.includes(c.id)),clumps:[...world.clumps,clone(plan.addClump)]};
}
export function adjustGiantCropShavingStack(item,min,max,healthDeducted,{random}={}){
 if(item===null)return null;if(!record(item)||!int(item.stack,1)||!Number.isFinite(healthDeducted)||healthDeducted<0)bad();
 for(const n of [min,max])if(n!==null&&!int(n))bad();
 const scaled=n=>{const value=Math.trunc(n*healthDeducted);if(!int(value))bad('Giant crop shaving quantity overflow');return value;};
 const lower=min===null?null:scaled(min),upper=max===null?null:scaled(max);if(lower!==null&&upper!==null&&lower>upper)bad();
 const next=clone(item);if(lower!==null&&upper!==null)next.stack=randomInt(random,lower,upper);else if(lower!==null&&next.stack<lower)next.stack=lower;else if(upper!==null&&next.stack>upper)next.stack=upper;return next;
}
function dropItem(drop,{random,checkCondition,resolveItem,actor,location,isShaving,healthDeducted}){
 if(randomValue(random)>=drop.Chance||!matches(drop.Condition,checkCondition,{actor,location,isShaving}))return null;
 if(drop.ForShavingEnchantment!==null&&drop.ForShavingEnchantment!==isShaving)return null;
 if(typeof resolveItem!=='function')bad('Giant crop item-query resolver is required');const item=resolveItem(clone(drop),{random,actor:clone(actor),location:clone(location),isShaving});
 if(item===null)return null;if(!record(item)||!text(item.id)||!int(item.stack,1)||item.quality!==undefined&&!int(item.quality))bad('Invalid resolved giant crop item');
 return isShaving?adjustGiantCropShavingStack(item,drop.ScaledMinStackWhenShaving,drop.ScaledMaxStackWhenShaving,healthDeducted,{random}):clone(item);
}
/** Tool damage is GiantCrop's override, NOT ResourceClump's upgrade gate or
 * swingTicker dedup. Host must submit each swing only once under world revision. */
export function performGiantCropToolAction(state,{tool,data=null,rng,checkCondition,resolveItem,actor,location={},qiChallengeActive,qiMessageReceived=false}={}){
 validateClump(state);const random=rng,next=clone(state),result={state:next,removed:false,drops:[],experience:[],stats:[],effects:[],reason:'INVALID_TOOL'};
 if(!record(tool)||tool.type!=='axe')return result;
 if(!int(tool.level)||typeof tool.shaving!=='boolean'||!record(actor)||!text(actor.id)||!int(actor.luckLevel)||tool.ownerId!==undefined&&tool.ownerId!==actor.id||state.dataId==='QiFruit'&&typeof qiChallengeActive!=='boolean'||qiChallengeActive!==undefined&&typeof qiChallengeActive!=='boolean'||typeof qiMessageReceived!=='boolean')bad('Invalid giant crop tool actor');
 const def=data===null?null:normalizeGiantCropData(data),power=Math.floor(tool.level/2)+1,healthDeducted=Math.min(next.health,power);if(!int(power,1))bad();
 result.reason=null;result.effects.push({type:'sound',id:'axchop'},{type:'debris',resource:false,quantity:randomInt(random,4,8)});
 if(next.shakeTimer<=0){next.shakeTimer=100;next.needsUpdate=true;}
 const ctx={random,checkCondition,resolveItem,actor,location,healthDeducted};
 if(tool.shaving&&randomValue(random)<power/5&&def?.HarvestItems){for(const drop of def.HarvestItems){const item=dropItem(drop,{...ctx,isShaving:true});if(item===null)continue;if(state.dataId==='QiFruit'&&!qiChallengeActive)break;if(item.stack>0)result.drops.push({itemId:item.id,count:item.stack,ownerId:actor.id,item,reason:'shaving'});randomValue(random);}}
 next.health-=power;if(next.health>0)return result;
 const xp=50*Math.floor((actor.luckLevel+1)/2);if(!int(xp))bad('Giant crop experience overflow');result.removed=true;result.experience.push({skill:'foraging',amount:xp,ownerId:actor.id});result.effects.push({type:'request-secret-note',actorId:actor.id});
 let notified=qiMessageReceived;
 for(const drop of def?.HarvestItems??[]){let item=dropItem(drop,{...ctx,isShaving:false});if(item===null)continue;
  if(state.dataId==='QiFruit'&&!qiChallengeActive){if(!notified){result.effects.push({type:'qi-message'});notified=true;}if(typeof resolveItem!=='function')bad();item=resolveItem({ItemId:'(O)MysteryBox',MinStack:1,MaxStack:1},{random,actor:clone(actor),location:clone(location),isShaving:false,special:true});if(!record(item)||!text(item.id)||!int(item.stack,1))bad('Unresolved giant crop special item');item=clone(item);}
  else result.effects.push({type:'rich-presence',id:'giantcrop',itemId:item.id});
  result.drops.push({itemId:item.id,count:item.stack,ownerId:actor.id,item,reason:'broken'});
 }
 result.effects.push({type:'debris',resource:false,quantity:randomInt(random,4,8)},{type:'sound',id:'stumpCrack'},{type:'giant-crop-shatter',width:state.width,height:state.height});
 return result;
}
export function giantCropIdFromLegacySpriteIndex(index){if(!Number.isSafeInteger(index))bad();return ({190:'Cauliflower',254:'Melon',276:'Pumpkin'})[index]??String(index);}
/** A descriptor only: host must supply its own licensed sprite/error texture. */
export function giantCropDrawState(state,data=null){
 validateClump(state);const def=data===null?null:normalizeGiantCropData(data);
 return {missingData:def===null,texture:def?.Texture??null,source:def?{x:def.TexturePosition.x,y:def.TexturePosition.y,width:16*def.TileSize.x,height:16*(def.TileSize.y+1)}:null,position:{x:state.tile.x*64-(state.shakeTimer>0?Math.sin(Math.PI*2/state.shakeTimer)*2:0),y:state.tile.y*64-64},scale:4,depth:(state.tile.y+(def?.TileSize.y??2))*64/10000};
}
