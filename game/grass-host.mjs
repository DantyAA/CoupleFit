/** Grass/animal/silo transaction plan. Caller persists returned ledgers together.
 * Does not convert absent silo capacity into free hay or read health records. */
import {createGrass,validateGrass,applyGrassCommand,spreadGrass} from './ported/terrain/grass.mjs';
import {applyAnimalCareCommand,validateAnimalCare} from './animal-care.mjs';
import {FARM_CELL,tileFromId} from './farm-grid.mjs';
import {checkTreePlacement} from './tree-planting.mjs';
import {PLANNED_FARM_BOUNDS} from './world-expansion.mjs';
import {totalDays,dateFromTotalDays} from './ported/world-date.mjs';
export class GrassHostError extends Error{constructor(code,message=code){super(message);this.name='GrassHostError';this.code=code;}}
const fail=c=>{throw new GrassHostError(c);},copy=x=>JSON.parse(JSON.stringify(x)),int=n=>Number.isSafeInteger(n)&&n>=0,record=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
export function grassHostRandom(seed){let v=2166136261;for(const c of String(seed))v=Math.imul(v^c.charCodeAt(0),16777619)>>>0;return()=>{v=(Math.imul(v,1664525)+1013904223)>>>0;return v/4294967296;};}
/** Silos must come from real constructed facilities, not a user capacity field. */
export function createGrassLedger(calendar,{silos=[]}={}){return validateGrassLedger({schemaVersion:1,revision:0,nextId:1,lastDay:totalDays(calendar),patches:[],silos:copy(silos),inventory:{sap:0,rareArtifact:0,mineral4:0},grazing:{},lastOutcome:null});}
export function validateGrassLedger(s){
 if(!record(s)||s.schemaVersion!==1||!int(s.revision)||!int(s.nextId)||s.nextId<1||!int(s.lastDay)||!Array.isArray(s.patches)||s.patches.length>3750||!Array.isArray(s.silos)||s.silos.length>1000||!record(s.inventory)||Object.keys(s.inventory).sort().join(',')!=='mineral4,rareArtifact,sap'||!Object.values(s.inventory).every(int)||!record(s.grazing))fail('INVALID_GRASS_LEDGER');
 const cells=new Set(),ids=new Set();for(const p of s.patches){validateGrass(p);const cell=`${p.tile.x}:${p.tile.y}`;if(p.destroyed||p.numberOfWeeds<1||p.tile.x<0||p.tile.y<0||p.tile.x>=PLANNED_FARM_BOUNDS.width/FARM_CELL||p.tile.y>=PLANNED_FARM_BOUNDS.height/FARM_CELL||ids.has(p.id)||cells.has(cell))fail('INVALID_GRASS_PATCH');ids.add(p.id);cells.add(cell);}
 const siloIds=new Set();for(const silo of s.silos){if(!record(silo)||typeof silo.id!=='string'||!silo.id||siloIds.has(silo.id)||typeof silo.locationId!=='string'||!silo.locationId||typeof silo.hasBuildings!=='boolean'||!int(silo.capacity)||!int(silo.hay)||silo.hay>silo.capacity)fail('INVALID_SILO');siloIds.add(silo.id);}
 for(const g of Object.values(s.grazing))if(!record(g)||g.fullness!==255||!int(g.happiness)||g.happiness>255||!int(g.friendship)||g.friendship>1000)fail('INVALID_GRAZING_PROGRESS');return s;
}
/** Return actual stored and remainder. Source order: current place -> farm ->
 * other places with buildings. No inventory fallback when none are available. */
export function storeGrassHay(silos,count,{locationId='Farm'}={}){
 if(!Array.isArray(silos)||!int(count))fail('INVALID_HAY_STORAGE');const next=copy(silos),ordered=[...next.filter(s=>s.locationId===locationId),...(locationId==='Farm'?[]:next.filter(s=>s.locationId==='Farm')),...next.filter(s=>s.hasBuildings&&s.locationId!==locationId&&s.locationId!=='Farm')];
 let remaining=count;for(const silo of ordered){if(!int(silo.capacity)||!int(silo.hay)||silo.hay>silo.capacity)fail('INVALID_SILO');const amount=Math.min(silo.capacity-silo.hay,remaining);silo.hay+=amount;remaining-=amount;if(!remaining)break;}return{silos:next,stored:count-remaining,remainder:remaining};
}
export function grassOccupiedPlots(ledger){if(ledger==null)return[];validateGrassLedger(ledger);return ledger.patches.map(p=>({id:p.id,x:(p.tile.x+.5)*48,y:(p.tile.y+.5)*48}));}
function target(s,id){const p=s.patches.find(p=>p.id===id);if(!p)fail('GRASS_NOT_FOUND');return p;}
function near(p,position){if(!position||![position.x,position.y].every(Number.isFinite)||Math.hypot(position.x-(p.tile.x+.5)*48,position.y-(p.tile.y+.5)*48)>=100)fail('TOO_FAR');}
function mapContext(calendar,id,options){const day=totalDays(calendar);return{season:calendar.season,isOutdoors:options.isOutdoors??true,allowGrowInWinter:options.allowGrowInWinter??false,allowSurviveInWinter:options.allowSurviveInWinter??null,rng:grassHostRandom(`grass:${id}:${day}`),seededRng:grassHostRandom(`grass-cut:${id}`),visualRng:grassHostRandom(`grass-visual:${id}:${day/28}`),...options.coreContext};}
function applyOutcome(l,p,result,options){
 const i=l.patches.findIndex(e=>e.id===p.id);if(result.removed)l.patches.splice(i,1);else l.patches[i]=result.state;
 const hay=storeGrassHay(l.silos,result.hayRequested,{locationId:options.locationId??'Farm'});l.silos=hay.silos;
 for(const d of result.drops){const key=d.itemId==='(O)114'?'rareArtifact':d.itemId==='(O)92'?'sap':d.debrisType===4?'mineral4':null;if(!key||!int(d.count)||l.inventory[key]>Number.MAX_SAFE_INTEGER-d.count)fail('GRASS_INVENTORY_LIMIT');l.inventory[key]+=d.count;}
 const effects=[...result.effects];if(result.hayRequested&&hay.remainder===0)effects.push({type:'hay-gained',count:result.hayRequested,animate:options.addAnimation!==false});
 return{removed:result.removed,hayRequested:result.hayRequested,hayStored:hay.stored,hayRemainder:hay.remainder,drops:copy(result.drops),effects};
}
/** command {type:'plant',tileId,grassType} consumes a caller-specified actual
 * grassStarter inventory item, never wood or health points. Cut/graze share the
 * exact same patch state so one action cannot duplicate its grass or hay. */
export function applyGrassHostCommand(input,animalCare,command,{calendar,inventory,playerPosition,buildings,occupiedPlots,roadTiles,seedItem=null,animalPositions={},canSpreadTo,supportsFarmAnimalLifecycle=false,supportsAnimalHarvestTools=false,supportsAnimalBreeding=false,...options}={}){
 validateGrassLedger(input);if(!record(command)||!record(inventory)||!Object.values(inventory).every(int))fail('INVALID_GRASS_HOST_COMMAND');const day=totalDays(calendar);if(day<input.lastDay)fail('GRASS_DAY_ROLLBACK');if(input.revision===Number.MAX_SAFE_INTEGER)fail('GRASS_REVISION_LIMIT');
 const ledger=copy(input),nextInventory={...inventory};let nextAnimals=animalCare?copy(animalCare):null,outcome={type:command.type,effects:[]};
 if(command.type==='plant'){
  const tile=tileFromId(command.tileId);if(!tile||![1,7].includes(command.grassType??1)||!record(buildings)||!Array.isArray(occupiedPlots)||occupiedPlots.some(p=>!record(p)||![p.x,p.y].every(Number.isFinite))||!Array.isArray(roadTiles)||roadTiles.some(id=>!tileFromId(id)))fail('INVALID_GRASS_PLACEMENT');
  near({tile:{x:Math.floor(tile.x/48),y:Math.floor(tile.y/48)}},playerPosition);
  const placement=checkTreePlacement(command.tileId,{trees:buildings.trees??[],objects:buildings.objects,occupiedPlots,roadTiles,originalTrees:buildings.originalTrees,removedOriginalTiles:buildings.removedOriginalTiles,cottageLayout:options.cottageLayout});
  if(!placement.ok||occupiedPlots.some(p=>Math.abs(p.x-tile.x)<48&&Math.abs(p.y-tile.y)<48)||roadTiles.includes(command.tileId)||ledger.patches.some(p=>p.tile.x===Math.floor(tile.x/48)&&p.tile.y===Math.floor(tile.y/48)))fail('GRASS_OCCUPIED');
  const starter=seedItem??((command.grassType??1)===7?'blueGrassStarter':'grassStarter');
  if(!Object.hasOwn(nextInventory,starter)||nextInventory[starter]<1)fail('INSUFFICIENT_GRASS_STARTER');if(ledger.patches.length>=3750||ledger.nextId>=Number.MAX_SAFE_INTEGER)fail('GRASS_LIMIT');nextInventory[starter]--;
  const p=createGrass({id:`grass-${ledger.nextId++}`,tile:{x:Math.floor(tile.x/48),y:Math.floor(tile.y/48)},grassType:command.grassType??1,numberOfWeeds:4},{season:calendar.season});ledger.patches.push(p);outcome={...outcome,id:p.id};
 }else if(command.type==='cut'||command.type==='burn'){
  const p=target(ledger,command.id);near(p,playerPosition);
  const tool=command.type==='cut'?options.tool:null;if(command.type==='cut'&&(!tool||tool.kind!=='melee'||!Number.isSafeInteger(tool.weaponType)||typeof tool.isScythe!=='boolean'||typeof tool.itemId!=='string'))fail('REAL_GRASS_TOOL_REQUIRED');
  const result=applyGrassCommand(p,command.type==='cut'?{type:'tool',tool}:{type:'burn',explosion:command.explosion??50},mapContext(calendar,p.id,options));outcome={type:command.type,id:p.id,...applyOutcome(ledger,p,result,options)};
 }else if(command.type==='graze'){
  if(!animalCare||!record(animalCare.state)||!record(animalCare.inventory))fail('ANIMAL_CARE_REQUIRED');validateAnimalCare(animalCare.state);
  const animal=animalCare.state.animals[command.animalId];if(!animal)fail('ANIMAL_NOT_FOUND');const p=target(ledger,command.id),position=animalPositions[command.animalId];if(!position||Math.floor(position.x/48)!==p.tile.x||Math.floor(position.y/48)!==p.tile.y)fail('ANIMAL_NOT_ON_GRASS');
  // Reuse current animal feeding/production eligibility without removing hay
  // from silos. The actual consumed resource is this grass patch. The temporary
  // one-portion feed context is never returned as inventory or persisted.
  const fed=applyAnimalCareCommand(animalCare.state,{...animalCare.inventory,hay:1},{type:'feed',id:command.animalId},{supportsFarmAnimalLifecycle,supportsAnimalHarvestTools,supportsAnimalBreeding});
  const result=applyGrassCommand(p,{type:'reduce',amount:options.grassEatAmount??2,showDebris:options.isCurrentLocation!==false},mapContext(calendar,p.id,options));
  outcome={type:'graze',id:p.id,animalId:command.animalId,...applyOutcome(ledger,p,result,options)};nextAnimals={state:fed.animalCare,inventory:copy(animalCare.inventory)};
  const prior=ledger.grazing[command.animalId]??{fullness:255,happiness:0,friendship:0},happy=options.isRaining!==true&&![5,6].includes(options.animalMood);
  ledger.grazing[command.animalId]={fullness:255,happiness:happy?255:prior.happiness,friendship:happy?Math.min(1000,prior.friendship+(p.grassType===7?16:8)):prior.friendship};outcome.effects.push({type:'animal-eat',animalId:command.animalId,blueGrass:p.grassType===7});
 }else if(command.type==='day'){
  if(day!==ledger.lastDay+1)fail('GRASS_ADVANCE_ONE_DAY');
  const changedSeason=dateFromTotalDays(ledger.lastDay).season!==calendar.season;
  for(const p of [...ledger.patches]){let result=changedSeason?applyGrassCommand(p,{type:'season',onLoad:false},mapContext(calendar,p.id,options)):{state:p,removed:false};if(!result.removed)result=applyGrassCommand(result.state,{type:'day'},mapContext(calendar,p.id,options));applyOutcome(ledger,p,result,options);}
  if(options.spreadEnabled!==false){if(typeof canSpreadTo!=='function')fail('GRASS_SPREAD_MAP_REQUIRED');const spread=spreadGrass(ledger.patches,{rng:grassHostRandom(`spread:${day}`),canSpreadTo,season:calendar.season,allowGrowInWinter:options.allowGrowInWinter??false});const newIds=new Set(spread.spawns.map(s=>s.id));outcome.spawns=[];ledger.patches=spread.grass.map(p=>{if(!newIds.has(p.id))return p;if(ledger.nextId>=Number.MAX_SAFE_INTEGER)fail('GRASS_LIMIT');const next={...p,id:'grass-'+ledger.nextId++};outcome.spawns.push(next.id);return next;});}
  ledger.lastDay=day;
 }else if(command.type==='withdrawHay'){
  if(!int(command.count)||command.count<1)fail('INVALID_HAY_QUANTITY');const silo=ledger.silos.find(s=>s.id===command.siloId);if(!silo||silo.hay<command.count)fail('INSUFFICIENT_SILO_HAY');if((nextInventory.hay??0)>Number.MAX_SAFE_INTEGER-command.count)fail('HAY_INVENTORY_LIMIT');silo.hay-=command.count;nextInventory.hay=(nextInventory.hay??0)+command.count;outcome={type:'withdrawHay',count:command.count};
 }else fail('INVALID_GRASS_HOST_COMMAND');
 ledger.revision++;ledger.lastOutcome=copy(outcome);validateGrassLedger(ledger);return{grassLedger:ledger,animalCare:nextAnimals,inventory:nextInventory,outcome};
}
