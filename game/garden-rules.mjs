/** Local ornamental flowers. Pure rules; the building ledger owns persistence.
 * Reuses existing land classification and deterministic calendar/weather rules.
 * Cut flowers are decorations, never food or a health reward. */
import {totalDays} from './ported/world-date.mjs';
import {SEASONS,DAYS_PER_SEASON} from './calendar.mjs';
import {weatherForDay} from './weather.mjs';
import {tileFromId} from './farm-grid.mjs';
import {checkTreePlacement,treeObstacles} from './tree-planting.mjs';
import {furnitureObstacles} from './furniture-collision.mjs';
export const GARDEN_SPECIES=Object.freeze({gazania:Object.freeze({name:'勋章菊',seed:'gazaniaSeed',growDays:3}),heliophila:Object.freeze({name:'白野花',seed:'heliophilaSeed',growDays:4})});
export const GARDEN_SEED_SOURCE=Object.freeze({x:1000,y:1180,radius:100,cooldownDays:3,amount:2});
export const gardenReservedPlots=()=>[{id:'garden-seed-source',x:GARDEN_SEED_SOURCE.x,y:GARDEN_SEED_SOURCE.y}];
const keys=['gazaniaSeed','heliophilaSeed','gazania','heliophila','bouquet'],exact=(o,k)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).sort().join(',')===[...k].sort().join(','),integer=n=>Number.isSafeInteger(n)&&n>=0,clone=o=>JSON.parse(JSON.stringify(o));
const error=(code,message)=>({ok:false,code,message});
export function gardenDay(calendar){weatherForDay(calendar);let n;try{n=totalDays(calendar);}catch(error){if(!(error instanceof RangeError))throw error;throw new TypeError('Invalid garden day');}if(n>Number.MAX_SAFE_INTEGER-3)throw new TypeError('Invalid garden day');return n;}
export function createGarden(calendar){return {schemaVersion:1,revision:0,nextId:1,lastDay:gardenDay(calendar),inventory:Object.fromEntries(keys.map(k=>[k,0])),plants:[],planterBeds:[],seedReadyDays:{gazania:0,heliophila:0}};}
export function validateGarden(g){
 if(!exact(g,['schemaVersion','revision','nextId','lastDay','inventory','plants','planterBeds','seedReadyDays'])||g.schemaVersion!==1||!integer(g.revision)||!integer(g.nextId)||g.nextId<1||g.nextId>999999999||!integer(g.lastDay)||g.lastDay>Number.MAX_SAFE_INTEGER-3||!exact(g.inventory,keys)||!Object.values(g.inventory).every(integer)||!exact(g.seedReadyDays,['gazania','heliophila'])||!Object.values(g.seedReadyDays).every(integer)||!Array.isArray(g.planterBeds)||g.planterBeds.length>1000||new Set(g.planterBeds).size!==g.planterBeds.length||g.planterBeds.some(id=>typeof id!=='string'||!/^object-[1-9]\d{0,8}$/.test(id))||!Array.isArray(g.plants)||g.plants.length>1000)return error('INVALID_GARDEN','花园存档格式异常。');
 const ids=new Set(),places=new Set();for(const p of g.plants){const grass=Object.hasOwn(p??{},'tileId'),fields=['id','kind',grass?'tileId':'planterId','growth','settledDay','wateredDay'];if(!exact(p,fields)||!/^flower-[1-9]\d{0,8}$/.test(p.id)||Number(p.id.slice(7))>=g.nextId||ids.has(p.id)||!Object.hasOwn(GARDEN_SPECIES,p.kind)||!integer(p.growth)||p.growth>GARDEN_SPECIES[p.kind].growDays||p.settledDay!==g.lastDay||!(p.wateredDay===-1||p.wateredDay===p.settledDay)||grass&&!tileFromId(p.tileId)||!grass&&(typeof p.planterId!=='string'||!/^object-[1-9]\d{0,8}$/.test(p.planterId)||!g.planterBeds.includes(p.planterId)))return error('INVALID_GARDEN','花株存档格式异常。');const location=grass?p.tileId:p.planterId;if(places.has(location))return error('INVALID_GARDEN','花株位置重复。');places.add(location);ids.add(p.id)}return {ok:true};
}
// Count rainy game days in O(112), even after a very long absence.
const rainy=Array.from({length:112},(_,d)=>weatherForDay({year:1,season:SEASONS[Math.floor(d/28)],day:d%28+1})==='rain');
function rainBefore(day){const years=Math.floor(day/112),remainder=day%112;return years*12+rainy.slice(0,remainder).filter(Boolean).length;}
export function gardenPlantPresentation(plant,calendar){const day=gardenDay(calendar);if(!plant||!Object.hasOwn(GARDEN_SPECIES,plant.kind)||!integer(plant.settledDay)||day<plant.settledDay)throw new TypeError('Invalid flower date');const spec=GARDEN_SPECIES[plant.kind],rain=rainBefore(day)-rainBefore(plant.settledDay),manual=day>plant.settledDay&&plant.wateredDay===plant.settledDay&&!rainy[plant.settledDay%112]?1:0,growth=Math.min(spec.growDays,plant.growth+rain+manual);return {growth,ready:growth>=spec.growDays,wateredToday:plant.wateredDay===day||rainy[day%112],stage:growth>=spec.growDays?'bloom':growth>0?'growing':'seedling'};}
export function gardenOccupiedPlots(garden){if(garden===undefined)return [];if(!validateGarden(garden).ok)throw new TypeError('Invalid garden');return garden.plants.filter(p=>p.tileId).map(p=>({...tileFromId(p.tileId),flowerId:p.id}));}
function plantPoint(plant,buildings){return plant.tileId?tileFromId(plant.tileId):tileFromId(buildings?.objects?.find(o=>o.id===plant.planterId&&o.kind==='planter')?.tileId);}
function seedSourceClear({buildings,occupiedPlots,roadTiles,cottageLayout}){
 try{
  if(!Array.isArray(occupiedPlots)||!Array.isArray(roadTiles)||!Array.isArray(buildings?.objects)||!Array.isArray(buildings?.trees)||!cottageLayout?.protectedArea)return false;
  const source={x:GARDEN_SEED_SOURCE.x-24,y:GARDEN_SEED_SOURCE.y-24,width:48,height:48},home=cottageLayout.protectedArea,rect=p=>({x:p.x-24,y:p.y-24,width:48,height:48}),overlaps=r=>[r.x,r.y,r.width,r.height].every(Number.isFinite)&&source.x<r.x+r.width&&source.x+source.width>r.x&&source.y<r.y+r.height&&source.y+source.height>r.y;
  return ![...furnitureObstacles(buildings.objects),...treeObstacles(buildings.trees),...occupiedPlots.filter(p=>p.id!=='garden-seed-source').map(rect),...roadTiles.map(id=>{const p=tileFromId(id);if(!p)throw Error('Invalid road');return rect(p)}),{x:home.left,y:home.top,width:home.right-home.left,height:home.bottom-home.top}].some(overlaps);
 }catch{return false;}
}
export function applyGardenCommand(garden,command,{calendar,playerPosition,buildings,occupiedPlots,roadTiles,cottageLayout}={}){
 if(!validateGarden(garden).ok)return error('INVALID_GARDEN','花园存档无法读取。');let day;try{day=gardenDay(calendar)}catch{return error('INVALID_DAY','无法确认游戏日期。')}if(day<garden.lastDay)return error('DAY_ROLLBACK','游戏日期早于花园记录。');if(garden.revision===Number.MAX_SAFE_INTEGER)return error('REVISION_LIMIT','花园版本已达上限。');
 const next=clone(garden);for(const p of next.plants){p.growth=gardenPlantPresentation(p,calendar).growth;if(day!==p.settledDay)p.wateredDay=-1;p.settledDay=day}next.lastDay=day;
 const near=p=>p&&playerPosition&&Number.isFinite(playerPosition.x)&&Number.isFinite(playerPosition.y)&&Math.hypot(p.x-playerPosition.x,p.y-playerPosition.y)<=100;
 if(command?.type==='gatherSeeds'){
  if(!exact(command,['type','kind'])||!Object.hasOwn(GARDEN_SPECIES,command.kind))return error('INVALID_COMMAND','请选择花种。');if(!near(GARDEN_SEED_SOURCE))return error('TOO_FAR','请走近采种花丛。');if(!seedSourceClear({buildings,occupiedPlots,roadTiles,cottageLayout}))return error('SOURCE_BLOCKED','采种花丛被地块或物品遮挡，请先清理。');if(day<next.seedReadyDays[command.kind])return error('RESOURCE_RESTING','花种还在恢复，过几天再来。');const seed=GARDEN_SPECIES[command.kind].seed;if(next.inventory[seed]>Number.MAX_SAFE_INTEGER-2)return error('INVENTORY_LIMIT','花种数量已达上限。');next.inventory[seed]+=2;next.seedReadyDays[command.kind]=day+3;
 }else if(command?.type==='plant'){
  const grass=Object.hasOwn(command,'tileId');if(!exact(command,['type','kind',grass?'tileId':'planterId'])||!Object.hasOwn(GARDEN_SPECIES,command.kind))return error('INVALID_COMMAND','种花参数无效。');if(!Array.isArray(occupiedPlots)||!Array.isArray(roadTiles)||!Array.isArray(buildings?.objects)||!Array.isArray(buildings?.trees))return error('INVALID_OCCUPANCY','无法确认土地状态。');
  const location=grass?{tileId:command.tileId}:{planterId:command.planterId},p=plantPoint(location,buildings);if(!near(p))return error('TOO_FAR','请先走近种植位置。');if(next.plants.some(p=>grass?p.tileId===command.tileId:p.planterId===command.planterId))return error('OCCUPIED','这里已经种了花。');
  if(grass){const check=checkTreePlacement(command.tileId,{trees:buildings.trees,objects:buildings.objects,occupiedPlots:[...occupiedPlots,...gardenOccupiedPlots(next),...gardenReservedPlots()],roadTiles,originalTrees:buildings.originalTrees,removedOriginalTiles:buildings.removedOriginalTiles,cottageLayout});if(!check.ok)return check;}
  const seed=GARDEN_SPECIES[command.kind].seed;if(next.inventory[seed]<1)return error('INSUFFICIENT_SEEDS','花种不足，请到花丛采种。');if(next.plants.length>=1000||next.nextId>=999999999)return error('PLANT_LIMIT','花株数量已达上限。');next.inventory[seed]--;if(!grass&&!next.planterBeds.includes(command.planterId))next.planterBeds.push(command.planterId);next.plants.push({id:`flower-${next.nextId++}`,kind:command.kind,...location,growth:0,settledDay:day,wateredDay:-1});
 }else if(['water','harvest','clear'].includes(command?.type)){
  if(!exact(command,['type','id']))return error('INVALID_COMMAND','花株参数无效。');const p=next.plants.find(p=>p.id===command.id);if(!p)return error('NOT_FOUND','花株不存在。');if(!near(plantPoint(p,buildings)))return error('TOO_FAR','请先走近花株。');const view=gardenPlantPresentation(p,calendar);
  if(command.type==='water'){if(view.ready)return error('FLOWER_READY','花已经盛开，可以剪花。');if(view.wateredToday)return error('ALREADY_WATERED','今天已经有足够的水。');p.wateredDay=day;}
  if(command.type==='harvest'){if(!view.ready)return error('NOT_READY','花还没有盛开。');if(next.inventory[p.kind]===Number.MAX_SAFE_INTEGER)return error('INVENTORY_LIMIT','鲜花数量已达上限。');next.inventory[p.kind]++;p.growth=0;p.wateredDay=-1;}
  if(command.type==='clear')next.plants.splice(next.plants.indexOf(p),1);
 }else if(command?.type==='craftBouquet'){
  if(!exact(command,['type']))return error('INVALID_COMMAND','花束参数无效。');if(next.inventory.gazania<2||next.inventory.heliophila<1)return error('INSUFFICIENT_FLOWERS','花束需要两枝勋章菊和一枝白野花。');if(next.inventory.bouquet===Number.MAX_SAFE_INTEGER)return error('INVENTORY_LIMIT','花束数量已达上限。');next.inventory.gazania-=2;next.inventory.heliophila--;next.inventory.bouquet++;
 }else return error('INVALID_COMMAND','未知园艺操作。');
 next.revision++;return {ok:true,next};
}
