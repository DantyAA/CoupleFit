/** Fence.cs rules with host-owned inventory, authority, clock, assets and storage.
 * A result is a transaction PLAN. Commit fences + consumed + drops together.
 */
export class FenceError extends Error {constructor(code,message=code){super(message);this.name='FenceError';this.code=code;}}
const fail=code=>{throw new FenceError(code)};
const own=(o,k)=>Object.hasOwn(o,k),record=o=>o&&typeof o==='object'&&!Array.isArray(o),finite=Number.isFinite,copy=o=>JSON.parse(JSON.stringify(o));
const identifier=s=>typeof s==='string'&&s.length>0&&s.length<=120&&!['__proto__','constructor','prototype'].includes(s);
const integer=n=>Number.isSafeInteger(n)&&n>=0;
const fields=['id','itemId','col','row','health','maxHealth','isGate','gatePosition','gateMotion','repairQueued','heldItemId'];
const directions=Object.freeze([[1,0,100],[-1,0,10],[0,1,500],[0,-1,1000]]);
export const FENCE_DRAW_GUIDE=Object.freeze({0:5,10:9,100:10,1000:3,500:5,1010:8,1100:6,1500:3,600:0,510:2,110:7,1600:0,1610:4,1510:2,1110:7,610:4});
export const FENCE_GATE_CONNECTIONS=Object.freeze([110,1500,1000,500,100,10]);
const pairDirections=Object.freeze({100:[-1,0,10],10:[1,0,100],1000:[0,1,500],500:[0,-1,1000]});
export function normalizeFenceData(data={}){
 if(!record(data))fail('INVALID_FENCE_DATA');
 const result={Health:100,RepairHealthAdjustmentMinimum:0,RepairHealthAdjustmentMaximum:0,Texture:null,PlacementSound:null,RemovalSound:null,RemovalToolIds:[],RemovalToolTypes:[],RemovalDebrisType:14,HeldObjectDrawOffset:{X:0,Y:-20},LeftEndHeldObjectDrawX:-1,RightEndHeldObjectDrawX:0,...copy(data)};
 if(result.RemovalToolIds===null)result.RemovalToolIds=[];if(result.RemovalToolTypes===null)result.RemovalToolTypes=[];
 if(Object.keys(result).some(k=>!['Health','RepairHealthAdjustmentMinimum','RepairHealthAdjustmentMaximum','Texture','PlacementSound','RemovalSound','RemovalToolIds','RemovalToolTypes','RemovalDebrisType','HeldObjectDrawOffset','LeftEndHeldObjectDrawX','RightEndHeldObjectDrawX'].includes(k))||!finite(result.Health)||result.Health<=1||!finite(result.RepairHealthAdjustmentMinimum)||!finite(result.RepairHealthAdjustmentMaximum)||result.RepairHealthAdjustmentMinimum>result.RepairHealthAdjustmentMaximum||result.Health+result.RepairHealthAdjustmentMinimum<=0||![result.Texture,result.PlacementSound,result.RemovalSound].every(v=>v===null||typeof v==='string')||!integer(result.RemovalDebrisType)||![result.RemovalToolIds,result.RemovalToolTypes].every(v=>Array.isArray(v)&&v.every(identifier))||!record(result.HeldObjectDrawOffset)||Object.keys(result.HeldObjectDrawOffset).sort().join(',')!=='X,Y'||![result.HeldObjectDrawOffset.X,result.HeldObjectDrawOffset.Y,result.LeftEndHeldObjectDrawX,result.RightEndHeldObjectDrawX].every(finite))fail('INVALID_FENCE_DATA');
 return result;
}
function dataFor(itemId,catalog){if(!record(catalog)||!own(catalog,itemId))fail('UNKNOWN_FENCE_ITEM');return normalizeFenceData(catalog[itemId]);}
function roll(rng){if(typeof rng!=='function')fail('RANDOM_REQUIRED');const n=rng();if(!finite(n)||n<0||n>=1)fail('INVALID_RANDOM');return n;}
export function validateFences(fences){
 if(!Array.isArray(fences)||fences.length>4000)fail('INVALID_FENCES');const ids=new Set(),cells=new Set();
 for(const f of fences){if(!record(f)||Object.keys(f).sort().join(',')!==[...fields].sort().join(',')||!identifier(f.id)||!identifier(f.itemId)||!integer(f.col)||!integer(f.row)||!finite(f.health)||!finite(f.maxHealth)||f.maxHealth<=0||typeof f.isGate!=='boolean'||!integer(f.gatePosition)||f.gatePosition>88||!Number.isSafeInteger(f.gateMotion)||Math.abs(f.gateMotion)>88||typeof f.repairQueued!=='boolean'||!(f.heldItemId===null||identifier(f.heldItemId))||f.isGate&&f.heldItemId!==null||ids.has(f.id)||cells.has(`${f.col},${f.row}`))fail('INVALID_FENCES');ids.add(f.id);cells.add(`${f.col},${f.row}`);}
 return fences;
}
export function createFence({id,itemId,col,row,isGate=false},{catalog,rng}={}){
 const data=dataFor(itemId,catalog),rolled=(Math.floor(roll(rng)*201)-100)/100,adjustment=isGate?0:rolled;
 const maxHealth=2*(data.Health+adjustment),f={id,itemId,col,row,health:isGate?maxHealth*2:maxHealth,maxHealth,isGate,gatePosition:0,gateMotion:0,repairQueued:false,heldItemId:null};
 validateFences([f]);return f;
}
export function fenceCountsForDrawing(fence,otherItemId,{gateItemId='325'}={}){return (fence.health>1||fence.repairQueued)&&!fence.isGate&&(fence.itemId===otherItemId||otherItemId===gateItemId);}
export function fenceDrawSum(fence,fences,options={}){return directions.reduce((sum,[dx,dy,weight])=>{const n=fences.find(f=>f.col===fence.col+dx&&f.row===fence.row+dy);return sum+(n&&fenceCountsForDrawing(n,fence.itemId,options)?weight:0)},0);}
export function fenceIsPassable(fence){return fence.isGate&&fence.gatePosition>=88;}
function geometry(f,cellSize){if(!finite(cellSize)||cellSize<=0)fail('INVALID_CELL_SIZE');return {id:f.id,x:f.col*cellSize,y:f.row*cellSize,width:cellSize,height:cellSize};}
export function fenceObstacles(fences,{cellSize=48}={}){validateFences(fences);return fences.filter(f=>!fenceIsPassable(f)).map(f=>geometry(f,cellSize));}
export function fenceRenderPlan(fence,fences,{catalog,gateItemId='325',cellSize=48}={}){
 validateFences(fences);const sum=fenceDrawSum(fence,fences,{gateItemId}),data=dataFor(fence.itemId,catalog),intact=fence.health>1||fence.repairQueued;
 const orientation=sum===110?'horizontal':sum===1500?'vertical':({10:'west-end',100:'east-end',1000:'north-end',500:'south-end'})[sum]??'unsupported';
 const offset={...data.HeldObjectDrawOffset};if(sum===10)offset.X=data.RightEndHeldObjectDrawX;if(sum===100)offset.X=data.LeftEndHeldObjectDrawX;
 return {id:fence.id,texture:data.Texture,drawSum:sum,frame:!intact?1:fence.isGate?(orientation==='unsupported'?17:null):FENCE_DRAW_GUIDE[sum],intact,isGate:fence.isGate,orientation,open:fence.gatePosition===88,passable:fenceIsPassable(fence),splitLayers:intact&&fence.isGate&&sum===1500,heldItemId:intact&&!fence.isGate?fence.heldItemId:null,heldOffset:{x:offset.X*cellSize/16,y:offset.Y*cellSize/16},bounds:geometry(fence,cellSize)};
}
export function fenceCanRemoveWithTool(fence,tool,{catalog}={}){
 if(tool===null)return !fence.isGate;if(!record(tool))fail('INVALID_TOOL');const data=dataFor(fence.itemId,catalog),ids=data.RemovalToolIds??[],types=data.RemovalToolTypes??[];
 return ids.includes(tool.id)||types.includes(tool.type)||!ids.length&&!types.length;
}
export function fenceCanRepair(fence,itemId){return fence.health<=1&&itemId===fence.itemId;}
export function fenceProbeDrop(fence,itemId,{gateItemId='325',torchItemId='93'}={}){if(itemId===gateItemId)return false;if(itemId===torchItemId&&fence.heldItemId===null&&!fence.isGate)return true;return !fence.repairQueued&&fenceCanRepair(fence,itemId);}
function toolKind(tool,kind){return tool?.kind===kind;}
function toolValid(tool){if(tool===null)return true;return record(tool)&&identifier(tool.id)&&identifier(tool.type)&&['axe','pickaxe','melee','other'].includes(tool.kind)&&typeof tool.heavyHitter==='boolean';}
/** Commands: toggleGate, installGate, attachTorch, queueRepair, repairNow,
 * elapsedMinutes, tick, tool. add/move/remove placement is host-owned.
 */
export function applyFenceCommand(input,command,{catalog,rng,isMaster=true,timeOfDay=600,goldClockBuilt=false,goldClockOff=false,gateItemId='325',torchItemId='93',cellSize=48,canCloseGate}={}){
 validateFences(input);if(!record(command)||!identifier(command.id)||typeof isMaster!=='boolean'||!identifier(gateItemId)||!identifier(torchItemId))fail('INVALID_FENCE_COMMAND');
 const fences=copy(input),f=fences.find(f=>f.id===command.id);if(!f)fail('FENCE_NOT_FOUND');dataFor(f.itemId,catalog);
 const result={fences,consumed:[],drops:[],effects:[],removedIds:[],changedIds:[],handled:false};
 const mark=f=>{if(!result.changedIds.includes(f.id))result.changedIds.push(f.id);};
 const effect=(type,extra={})=>result.effects.push({type,id:f.id,...extra});
 const consume=itemId=>result.consumed.push({itemId,quantity:1});
 const drop=(itemId,source=f)=>result.drops.push({itemId,quantity:1,col:source.col,row:source.row});
 function reset(target,adjustment){const data=dataFor(target.itemId,catalog);target.health=2*(data.Health+(target.isGate?0:adjustment));target.maxHealth=target.health;if(!finite(target.health)||target.health<=0)fail('INVALID_REPAIR_HEALTH');mark(target);}
 function queuedRepair(){if(isMaster&&f.repairQueued){const d=dataFor(f.itemId,catalog),range=d.RepairHealthAdjustmentMaximum-d.RepairHealthAdjustmentMinimum;reset(f,d.RepairHealthAdjustmentMinimum+(range?roll(rng)*range:0));f.repairQueued=false;effect('repair');}}
 function toggle(target,open,counterpart=false){
  if(target.health<=1)return;const sum=fenceDrawSum(target,fences,{gateItemId}),valid=FENCE_GATE_CONNECTIONS.includes(sum),position=valid&&open?88:0;
  if(position===0&&target.gatePosition!==0&&canCloseGate&&canCloseGate(target,geometry(target,cellSize))!==true)fail('GATE_OCCUPIED');
  target.gatePosition=position;target.gateMotion=0;mark(target);result.effects.push({type:'temporaryPassableTile',id:target.id,...geometry(target,cellSize)});
  if(valid&&!counterpart)result.effects.push({type:'sound',id:target.id,sound:'doorClose'});
  if(!counterpart&&pairDirections[sum]){const [dx,dy,match]=pairDirections[sum],pair=fences.find(g=>g.col===target.col+dx&&g.row===target.row+dy&&g.isGate);if(pair&&fenceDrawSum(pair,fences,{gateItemId})===match)toggle(pair,position!==0,true);}
 }
 switch(command.type){
  case 'toggleGate':
   if(!f.isGate||typeof command.open!=='boolean')fail('NOT_A_GATE');toggle(f,command.open);result.handled=f.health>1;break;
  case 'installGate':{
   if(f.isGate)fail('ALREADY_A_GATE');const sum=fenceDrawSum(f,fences,{gateItemId});if(!FENCE_GATE_CONNECTIONS.includes(sum))fail('INVALID_GATE_CONNECTION');
   const pair=pairDirections[sum],candidate=pair?fences.find(g=>g.col===f.col+pair[0]&&g.row===f.row+pair[1]):null;
   if(candidate?.isGate&&!([pair[2],sum<500?110:1500].includes(fenceDrawSum(candidate,fences,{gateItemId}))))fail('INVALID_GATE_PAIR');
   if(directions.some(([dx,dy])=>fences.some(g=>g!==candidate&&g.col===f.col+dx&&g.row===f.row+dy&&g.isGate)))fail('ADJACENT_GATE');
   if(f.heldItemId){drop(f.heldItemId);f.heldItemId=null;effect('removeHeld');}
   f.isGate=true;f.gatePosition=0;f.gateMotion=0;consume(gateItemId);mark(f);result.handled=true;effect('sound',{sound:own(catalog,gateItemId)?dataFor(gateItemId,catalog).PlacementSound:null});break;
  }
  case 'attachTorch':
   if(f.isGate||f.heldItemId!==null)fail('HELD_SLOT_UNAVAILABLE');f.heldItemId=torchItemId;consume(torchItemId);mark(f);result.handled=true;effect('initializeLight',{itemId:torchItemId});effect('sound',{sound:'axe'});break;
  case 'queueRepair':
   if(f.health>1||f.repairQueued||command.itemId!==f.itemId)fail('CANNOT_REPAIR');f.repairQueued=true;consume(command.itemId);mark(f);result.handled=true;effect('sound',{sound:dataFor(f.itemId,catalog).PlacementSound??''});break;
  case 'repairNow':
   if(!isMaster)fail('NOT_MASTER');reset(f,(Math.floor(roll(rng)*201)-100)/100);effect('repair');result.handled=true;break;
  case 'elapsedMinutes':
   if(!integer(command.minutes)||!integer(timeOfDay)||typeof goldClockBuilt!=='boolean'||typeof goldClockOff!=='boolean')fail('INVALID_CLOCK');
   if(!isMaster)break;queuedRepair();if(!goldClockBuilt||goldClockOff){f.health-=command.minutes/1440;if(!finite(f.health))fail('INVALID_CLOCK');mark(f);if(f.health<=-1&&(timeOfDay<=610||timeOfDay>1800)){result.removedIds.push(f.id);fences.splice(fences.indexOf(f),1);effect('decayRemoval');}}break;
  case 'tick':{
   queuedRepair();const position=Math.max(0,Math.min(88,f.gatePosition+f.gateMotion));if(position!==f.gatePosition){f.gatePosition=position;mark(f);}if(position===88&&!FENCE_GATE_CONNECTIONS.includes(fenceDrawSum(f,fences,{gateItemId})))toggle(f,false);if(f.gatePosition===0||f.gatePosition===88)f.gateMotion=0;if(f.heldItemId)effect('tickHeld',{itemId:f.heldItemId});break;
  }
  case 'tool':{
   const tool=command.tool;if(!toolValid(tool))fail('INVALID_TOOL');
   if(f.heldItemId&&tool&&tool.kind!=='melee'&&tool.heavyHitter){drop(f.heldItemId);f.heldItemId=null;mark(f);effect('removeHeld');effect('sound',{sound:'axchop'});}
   else if(f.isGate&&(toolKind(tool,'axe')||toolKind(tool,'pickaxe'))){drop(gateItemId);fences.splice(fences.indexOf(f),1);result.removedIds.push(f.id);effect('sound',{sound:'axchop'});effect('debris',{cosmeticPieces:0,radialPieces:6,debrisType:12});}
   else if(!f.isGate&&fenceCanRemoveWithTool(f,tool,{catalog})){const d=dataFor(f.itemId,catalog);fences.splice(fences.indexOf(f),1);result.removedIds.push(f.id);if(f.maxHealth-f.health<.5)drop(f.itemId);effect('sound',{sound:d.RemovalSound??d.PlacementSound??'hammer'});effect('debris',{cosmeticPieces:4,radialPieces:6,debrisType:d.RemovalDebrisType});}
   // Source returns false even when a tool removed a held object or fence.
   result.handled=false;break;
  }
  default:fail('INVALID_FENCE_COMMAND');
 }
 validateFences(fences);result.changedIds=fences.filter(next=>JSON.stringify(input.find(old=>old.id===next.id))!==JSON.stringify(next)).map(next=>next.id);return result;
}
