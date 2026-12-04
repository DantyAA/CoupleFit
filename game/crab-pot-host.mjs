import {PLACEABLE_KIT_COSTS} from './placeable-kit-costs.mjs';
import {applyInstanceBankCommand,validateItemInstanceBank} from './item-instance-bank.mjs';
import * as itemRules from './ported/items/item.mjs';
/** Project pond traps hosted in the single farm snapshot. No original fish data. */
import {createSourceCrabPot,placeCrabPot,validCrabPotLocation,dropBaitInCrabPot,crabPotDayUpdate,checkCrabPotAction,removeCrabPot} from './ported/objects/crab-pot.mjs';
import {createProjectItemRegistry} from './project-item-registry.mjs';
import {FISH} from './fishing-store.mjs';
import {EXPLORATION_ITEMS} from './exploration-rules.mjs';
import {tileFromId,FARM_CELL} from './farm-grid.mjs';
import {totalDays} from './ported/world-date.mjs';
import {grassHostRandom} from './grass-host.mjs';
import {farmPondOpenWater} from './ported/fishing/farm-pond-cast-water.mjs';
import {assertItemInstance,qualifiedItemId} from './ported/items/item.mjs';
const clone=structuredClone,int=n=>Number.isSafeInteger(n)&&n>=0,exact=(v,k)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).sort().join(',')===[...k].sort().join(',');
const fail=code=>{const e=new Error(code);e.code=code;throw e;};
export const CRAB_POT_COST=PLACEABLE_KIT_COSTS.river_trap;
const species=['silverMinnow','moonGoby','blossomDace'];
const junk=['driftwood','wildFiber','pebble','reed','shell'];
const registry=createProjectItemRegistry(),location={id:'couplefit.public-pond'};
function tile(id){const p=tileFromId(id);if(!p||p.id!==id)fail('INVALID_CRAB_POT_TILE');return p;}
const grid=id=>{const p=tile(id);return{x:Math.floor(p.x/FARM_CELL),y:Math.floor(p.y/FARM_CELL)};};
export function createCrabPotLedger(calendar){return{schemaVersion:1,revision:0,nextId:1,lastDay:totalDays(calendar),traps:[]};}
export function validateCrabPotLedger(l,calendar){if(!exact(l,['schemaVersion','revision','nextId','lastDay','traps'])||l.schemaVersion!==1||!int(l.revision)||!int(l.nextId)||l.nextId<1||!int(l.lastDay)||l.lastDay>totalDays(calendar)||!Array.isArray(l.traps)||l.traps.length>2)fail('INVALID_CRAB_POT_LEDGER');const ids=new Set(),tiles=new Set();for(const t of l.traps){const m=/^trap-([1-9]\d*)$/.exec(t?.id);if(!exact(t,['id','tileId','baited','heldItem'])||!m||Number(m[1])>=l.nextId||ids.has(t.id)||tiles.has(t.tileId)||typeof t.baited!=='boolean')fail('INVALID_CRAB_POT_ENTITY');tile(t.tileId);ids.add(t.id);tiles.add(t.tileId);const p=grid(t.tileId);if(!validCrabPotLocation(location,p.x,p.y,world([])))fail('INVALID_CRAB_POT_WATER');if(t.heldItem!==null){assertItemInstance(t.heldItem);const i=t.heldItem;if(!t.baited||i.count!==1||i.quality!==0||!species.includes(i.itemId)&&!junk.includes(i.itemId))fail('INVALID_CRAB_POT_CATCH');const expected=registry.createItem('(O)'+i.itemId);if(!exact(i,Object.keys(expected))||Object.entries(expected).some(([k,v])=>i[k]!==v))fail('INVALID_CRAB_POT_CATCH_METADATA');}}return l;}
function world(traps){return{location,isWaterTile:(l,x,y)=>l.id===location.id&&farmPondOpenWater({x:(x+.5)*48,y:(y+.5)*48}),hasObjectAt:(l,x,y)=>traps.some(t=>{const p=grid(t.tileId);return p.x===x&&p.y===y;}),getTileProperty:()=>null,isCurrentLocation:()=>true,getTileIndexAt:()=>-1};}
function providers(traps,calendar,seed){const day=totalDays(calendar),rng=grassHostRandom(`trap-effect:${seed}:${day}`),create=(id,count=1)=>{const i=registry.createItem(id.startsWith('(')?id:'(O)'+id,count);if(!i)fail('CRAB_POT_ITEM_NOT_REGISTERED');return i;};return{...world(traps),localPlayer:{professions:[]},getFarmerById:id=>id==='self'?{professions:[]}:null,getFishData:()=>new Map(species.map((id,i)=>[id,`${FISH[id].name}/trap/${[.55,.7,1][i]}/0/couplefit_pond/1/4`])),getFishAreaForTile:()=>({CrabPotJunkChance:.15}),getCrabPotFishForTile:()=>['couplefit_pond'],createDaySaveRandom:(...coordinates)=>{const random=grassHostRandom(`trap:${seed}:${day}:${coordinates.join(':')}`);return{nextDouble:random,nextInt:(a,b)=>a+Math.floor(random()*(b-a))};},createObject:(id,count=1,options={})=>{const i=create(id,count);i.quality=options.quality??i.quality;return i;},createItem:id=>{const n=Number(id.replace(/^\(O\)/,''));return create(Number.isInteger(n)&&n>=168&&n<=172?junk[n-168]:id);},uniqueIDForThisGame:0,daysPlayed:day,getLocalPlayerStat:()=>0,randomInt:(a,b)=>a+Math.floor(rng()*(b-a)),getSourceBaitFields:()=>({name:'芦苇饵',preservedParentSheetIndex:null,preserveHasValue:false})};}
function source(t,calendar,seed,traps){const base=registry.createItem('(BC)river_trap'),state=createSourceCrabPot({baseState:{...base,parentSheetIndex:710,tileLocation:grid(t.tileId),owner:'self'}},{}).state;state.bait=t.baited?{...registry.createItem('(O)reed'),category:-21}:null;state.heldObject=clone(t.heldItem);state.readyForHarvest=t.heldItem!==null;state.tileIndexToShow=state.readyForHarvest?714:t.baited?713:710;return state;}
const pack=(t,state)=>({...t,baited:state.bait!==null,heldItem:clone(state.heldObject)});
export function crabPotSourceState(t,calendar,seed,traps){return source(t,calendar,seed,traps);}
export function applyCrabPotAction(farm,command,context={}){
 const original=farm.crabPots??createCrabPotLedger(farm.calendar);validateCrabPotLedger(original,farm.calendar);if(!farm.fishery)fail('CRAB_POT_FISHERY_REQUIRED');if(!command||typeof command.type!=='string')fail('INVALID_CRAB_POT_COMMAND');
 const l=clone(original),materials=clone(farm.exploration.inventory),fishery=clone(farm.fishery),p=providers(l.traps,farm.calendar,fishery.seed);let outcome={type:command.type};
 let bank=farm.itemInstances?clone(farm.itemInstances):undefined;if(bank)validateItemInstanceBank(bank);
 if(l.revision===Number.MAX_SAFE_INTEGER)fail('CRAB_POT_REVISION_LIMIT');
 const near=id=>{const t=tile(id),player=context.player;if(!player||![player.x,player.y].every(Number.isFinite)||Math.hypot(player.x-t.x,player.y-t.y)>190||farmPondOpenWater(player))fail('CRAB_POT_TOO_FAR');};
 if(command.type==='create'){
  if(!exact(command,['type','tileId'])||l.traps.length>=2||l.nextId===Number.MAX_SAFE_INTEGER)fail('INVALID_CRAB_POT_COMMAND');near(command.tileId);const t={id:'trap-'+l.nextId,tileId:command.tileId,baited:false,heldItem:null},g=grid(t.tileId),state=source(t,farm.calendar,fishery.seed,l.traps),placed=placeCrabPot(state,{}, {location,x:g.x*64,y:g.y*64,who:{id:'self'}},p);if(!placed.value)fail('CRAB_POT_PLACEMENT_REJECTED');const kitSlot=bank?.slots.findIndex(item=>item!==null&&qualifiedItemId(item)==='(BC)river_trap')??-1;if(kitSlot>=0)bank=applyInstanceBankCommand(bank,{type:'take',slot:kitSlot,count:1},{itemRules,clockTicks:context.clockTicks}).bank;else{for(const[k,n]of Object.entries(CRAB_POT_COST))if((materials[k]??0)<n)fail('CRAB_POT_MATERIALS_REQUIRED');for(const[k,n]of Object.entries(CRAB_POT_COST))materials[k]-=n;}l.nextId++;l.traps.push(t);outcome.id=t.id;
 }else if(command.type==='day'){
  if(!exact(command,['type']))fail('INVALID_CRAB_POT_COMMAND');const day=totalDays(farm.calendar);if(l.lastDay>=day)return{ledger:l,materials,fishery,outcome:{type:'day',changed:false}};
  l.traps=l.traps.map(t=>pack(t,crabPotDayUpdate(source(t,farm.calendar,fishery.seed,l.traps),p).state));l.lastDay=day;
 }else{
  if(!exact(command,['type','id'])||!['bait','collect','reclaim'].includes(command.type))fail('INVALID_CRAB_POT_COMMAND');const index=l.traps.findIndex(t=>t.id===command.id);if(index<0)fail('CRAB_POT_NOT_FOUND');const t=l.traps[index];near(t.tileId);const state=source(t,farm.calendar,fishery.seed,l.traps);
  if(command.type==='bait'){if((materials.reed??0)<1)fail('CRAB_POT_BAIT_REQUIRED');const r=dropBaitInCrabPot(state,{...registry.createItem('(O)reed'),category:-21},{who:{id:'self'}},p);if(!r.value)fail('CRAB_POT_ALREADY_BAITED');materials.reed--;l.traps[index]=pack(t,r.state);}
  else if(command.type==='reclaim'){if(t.baited||t.heldItem!==null)fail('CRAB_POT_NOT_EMPTY');removeCrabPot(state,{},p);for(const[k,n]of Object.entries(CRAB_POT_COST)){if((materials[k]??0)>Number.MAX_SAFE_INTEGER-n)fail('CRAB_POT_INVENTORY_LIMIT');materials[k]=(materials[k]??0)+n;}l.traps.splice(index,1);}
  else{if(t.heldItem===null)fail('CRAB_POT_NOT_READY');let received=null;const r=checkCrabPotAction(state,{who:{id:'self',isLocalPlayer:true,isMoving:false,facingDirection:0}}, {...p,addItemToInventoryBool:item=>{const id=item.itemId,target=Object.hasOwn(FISH,id)?fishery.inventory:Object.hasOwn(EXPLORATION_ITEMS,id)?materials:null;if(!target||item.count!==1||item.quality!==0||(target[id]??0)>=Number.MAX_SAFE_INTEGER)return{accepted:false,intents:[]};target[id]=(target[id]??0)+1;received=id;return{accepted:true,intents:[]};}});if(!r.value||!received)fail('CRAB_POT_INVENTORY_LIMIT');l.traps[index]=pack(t,r.state);fishery.revision++;outcome.itemId=received;outcome.quantity=1;}
 }
 l.revision++;validateCrabPotLedger(l,farm.calendar);return{ledger:l,materials,fishery,outcome,bank};
}
