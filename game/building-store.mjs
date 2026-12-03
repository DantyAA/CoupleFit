import {INTERIOR_ITEM_NAMES} from './interior-item-names.mjs';
import {createProjectFurnitureItemProvider} from './project-furniture-item-provider.mjs';
import {createProjectItemRegistry} from './project-item-registry.mjs';
import {applySourceAxeToTree,applySourcePickaxeToResourceClump} from './source-tool-host.mjs';
import {validateTools} from './tool-rules.mjs';
import {INTERIOR_FISH_TANK_RECIPES,upgradeInteriorFishTanks} from './interior-fish-tanks.mjs';
import {giantCropOccupiedPlots,validateGiantCropLedger} from './giant-crop-host.mjs';
import {checkFarmFishFacilityRemoval} from './fish-facility-host.mjs';
import {existingBuildingDefinitionData,buildingMaterialCosts,planBuildingDataPayment,planHouseDesignDataPayment} from './building-data-host.mjs';
import {grassOccupiedPlots,validateGrassLedger} from './grass-host.mjs';
/** Local construction prototype. One storage key contains both materials and
 * placed objects so a write cannot charge without placing. The caller supplies
 * a fresh snapshot of occupied farm plots; cross-key/tab checks are not atomic.
 */
import {createFruitTreeLedger,validateFruitTreeLedger,validateFruitTreeWorld,applyFruitTreeHostCommand,fruitTreeOccupiedPlots,fruitTreeObstacles} from './fruit-tree-host.mjs';
import {totalDays} from './ported/world-date.mjs';
import {createTreeInventory,validateTreeInventory,createPlayerTreeState,upgradePlayerTreeState,applyPlayerTreeCommand,settlePlayerTreeDays,finishPlayerTreeFall,applyTreeHostDrops} from './tree-growth-host.mjs';
import {validateTree} from './ported/terrain/tree.mjs';
import {createFenceLedger} from './fence-host.mjs';
import {validateFenceLedger,validateFenceWorld,applyFenceHostCommand,fenceOccupiedPlots} from './fence-host.mjs';
import {DEFAULT_RESOURCE_CLUMP_SEEDS,validateResourceClumpLedger,validateResourceClumpWorld,initializeResourceClumpLedger,strikeResourceClump,resourceClumpObstacles,resourceClumpOccupiedPlots} from './resource-clump-host.mjs';
import {canTill, tileFromId} from './farm-geometry.mjs';
import {furnitureObstacles, validFurnitureOrientation} from './furniture-collision.mjs';
import {farmFurnitureOverlap} from './farm-furniture-geometry.mjs';
import {TREE_TYPES,checkTreePlacement,treeObstacles,treeGrowthStage} from './tree-planting.mjs';
import {ORIGINAL_FARM_TREES,readOriginalTreeState,removeOriginalTree,activeOriginalTreeResourceNodes} from './fixed-tree-layout.mjs';
import {editOriginalPath,validateOriginalPathRemovals,originalPathTileRect} from './original-paths.mjs';
import {createPlayerPathStore,PLAYER_PATHS_SAVE_KEY} from './player-paths.mjs';
import {cottageLayoutFromBuilding,prepareCottageBuildingMove} from './cottage-building-transition.mjs';
import {createInteriorLayout,applyInteriorLayout,validateInteriorLayout,validateInteriorActors} from './interior-layout.mjs';
import {INTERIOR_DECORATION_RECIPES,upgradeInteriorDecorations} from './interior-decorations.mjs';
export {INTERIOR_DECORATION_RECIPES} from './interior-decorations.mjs';
import {KITCHEN_STATION_RECIPES,isKitchenStationKind,upgradeInteriorKitchenStations,validKitchenOccupiedFurnitureIds} from './interior-kitchen-stations.mjs';
import {DEFAULT_HOUSE_DESIGN,validateHouseDesign} from './house-design.mjs';
import {resizeInteriorForHouse} from './house-interior-resize.mjs';
import {previewCottagePlacement} from './cottage-placement.mjs';
import {COTTAGE_LAYOUT,cottageLayoutAt} from './cottage-layout.mjs';
import {createGarden,validateGarden,applyGardenCommand,gardenOccupiedPlots,gardenReservedPlots} from './garden-rules.mjs';

export const BUILDING_SAVE_KEY = 'couplefit-building-v1';
export const BUILDINGS = Object.freeze({
  // Project recipe, provisional: not an imported original-game price.
  workbench:Object.freeze({name:'制作工作台',cost:Object.freeze({wood:6,stone:2})}),
  fish_pond:Object.freeze({name:'庭院养殖塘',cost:Object.freeze({wood:4,stone:8})}),
  silo: Object.freeze({name:'饲草仓',cost:Object.freeze({wood:8,stone:6})}),
  bench: Object.freeze({name:'木长椅', cost:Object.freeze({wood:4,stone:0})}),
  lantern: Object.freeze({name:'庭院灯', cost:Object.freeze({wood:2,stone:2})}),
  planter: Object.freeze({name:'花箱', cost:Object.freeze({wood:3,stone:2})})
});
// Source data validates the actual catalog's costs; world collision/entry
// geometry continues to come from the existing placement providers.
function placedBuildingData(object){
 const rect=furnitureObstacles([{...object,id:object.id??'candidate'}])[0];
 return existingBuildingDefinitionData(object.kind,BUILDINGS,{size:{x:Math.ceil(rect.width/48),y:Math.ceil(rect.height/48)}});
}
function payBuildingData(raw,materials,message){
 try{return planBuildingDataPayment(raw,{materials}).materials;}
 catch(cause){if(cause.code==='INSUFFICIENT_BUILDING_MATERIALS')fail('INSUFFICIENT_MATERIALS',message);throw cause;}
}
// Provisional local crafting recipes, paid from the same material ledger as
// outdoor construction. No health currency, free grants or unlock gates.
export const MAIN_COTTAGE_HOME_ID='main-cottage';
export const INTERIOR_RECIPES=Object.freeze({
  bench:BUILDINGS.bench.cost,chair:Object.freeze({wood:2,stone:0}),
  table:Object.freeze({wood:6,stone:0}),bed:Object.freeze({wood:8,stone:2}),
  planter:BUILDINGS.planter.cost,lantern:BUILDINGS.lantern.cost,
  rug:Object.freeze({wood:2,stone:0}),...KITCHEN_STATION_RECIPES,...INTERIOR_FISH_TANK_RECIPES
});
const roomFurnitureProvider=createProjectFurnitureItemProvider({names:INTERIOR_ITEM_NAMES,materialRecipes:INTERIOR_RECIPES});
const roomFurnitureRegistry=createProjectItemRegistry({typeDefinitions:[roomFurnitureProvider]});
// Fixed nodes persist their next available game day alongside material balances.
// Positions are world coordinates; rendering and movement are handled by the scene.
export const RESOURCE_NODES = Object.freeze({
  'tree-west':Object.freeze({kind:'wood',x:250,y:720,amount:3,respawnDays:3}),
  'tree-east':Object.freeze({kind:'wood',x:920,y:750,amount:3,respawnDays:3}),
  'stone-south':Object.freeze({kind:'stone',x:1100,y:1000,amount:2,respawnDays:2}),
  'stone-east':Object.freeze({kind:'stone',x:1800,y:1250,amount:2,respawnDays:2})
});
export class BuildingError extends Error {
  constructor(code,message,cause){super(message,{cause});this.name='BuildingError';this.code=code;}
}
const fail=(code,message)=>{throw new BuildingError(code,message);};
const integer=n=>Number.isSafeInteger(n)&&n>=0;
const exact=(o,keys)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).sort().join(',')===[...keys].sort().join(',');
const clone=s=>JSON.parse(JSON.stringify(s));
const sameSnapshot=(a,b)=>a===b||!!a&&!!b&&typeof a==='object'&&typeof b==='object'&&Array.isArray(a)===Array.isArray(b)&&Object.keys(a).length===Object.keys(b).length&&Object.keys(a).every(k=>Object.hasOwn(b,k)&&sameSnapshot(a[k],b[k]));
const validId=id=>typeof id==='string'&&/^object-[1-9]\d{0,8}$/.test(id);
const initial=()=>({schemaVersion:1,revision:0,nextId:1,materials:{wood:12,stone:8},objects:[],resourceReadyDays:{},resourceLastDay:0});
function validate(s){
  if(![1,2,3,4,5,6,7,8,9,10,11,12,13].includes(s?.schemaVersion))fail('UNSUPPORTED_SCHEMA','建造存档版本不支持，原内容已保留。');
  let cottageLayout;try{cottageLayout=cottageLayoutFromBuilding(s);}catch{fail('CORRUPT_SAVE','主屋位置存档格式异常，原内容已保留。');}
  if(s.schemaVersion>=4){try{readOriginalTreeState(s.originalTrees);}catch{fail('CORRUPT_SAVE','原有树木存档格式异常，原内容已保留。');}}
  if(s.schemaVersion>=5){try{validateOriginalPathRemovals(s.removedOriginalTiles);}catch{fail('CORRUPT_SAVE','原有道路存档格式异常，原内容已保留。');}}
  if(!(s.schemaVersion<=2&&(exact(s,['schemaVersion','revision','nextId','materials','objects'])||exact(s,['schemaVersion','revision','nextId','materials','objects','resourceReadyDays','resourceLastDay']))||s.schemaVersion===3&&exact(s,['schemaVersion','revision','nextId','materials','objects','resourceReadyDays','resourceLastDay','trees'])||s.schemaVersion===4&&exact(s,['schemaVersion','revision','nextId','materials','objects','resourceReadyDays','resourceLastDay','trees','originalTrees'])||s.schemaVersion===5&&exact(s,['schemaVersion','revision','nextId','materials','objects','resourceReadyDays','resourceLastDay','trees','originalTrees','removedOriginalTiles'])||s.schemaVersion===6&&exact(s,['schemaVersion','revision','nextId','materials','objects','resourceReadyDays','resourceLastDay','trees','originalTrees','removedOriginalTiles','cottage'])||s.schemaVersion===7&&exact(s,['schemaVersion','revision','nextId','materials','objects','resourceReadyDays','resourceLastDay','trees','originalTrees','removedOriginalTiles','cottage','interiors'])||s.schemaVersion===8&&exact(s,['schemaVersion','revision','nextId','materials','objects','resourceReadyDays','resourceLastDay','trees','originalTrees','removedOriginalTiles','cottage','interiors','houseDesign'])||s.schemaVersion===9&&exact(s,['schemaVersion','revision','nextId','materials','objects','resourceReadyDays','resourceLastDay','trees','originalTrees','removedOriginalTiles','cottage','interiors','houseDesign','garden'])||s.schemaVersion===10&&exact(s,['schemaVersion','revision','nextId','materials','objects','resourceReadyDays','resourceLastDay','trees','originalTrees','removedOriginalTiles','cottage','interiors','houseDesign','garden','resourceClumps'])||s.schemaVersion===11&&exact(s,['schemaVersion','revision','nextId','materials','objects','resourceReadyDays','resourceLastDay','trees','originalTrees','removedOriginalTiles','cottage','interiors','houseDesign','garden','resourceClumps','fences'])||s.schemaVersion===12&&exact(s,['schemaVersion','revision','nextId','materials','objects','resourceReadyDays','resourceLastDay','trees','originalTrees','removedOriginalTiles','cottage','interiors','houseDesign','garden','resourceClumps','fences','treeInventory','treeProgress'])||s.schemaVersion===13&&exact(s,['schemaVersion','revision','nextId','materials','objects','resourceReadyDays','resourceLastDay','trees','originalTrees','removedOriginalTiles','cottage','interiors','houseDesign','garden','resourceClumps','fences','treeInventory','treeProgress','fruitTrees']))||!integer(s.revision)||!integer(s.nextId)||s.nextId<1||s.nextId>999999999
    ||!exact(s.materials,['wood','stone'])||!integer(s.materials.wood)||!integer(s.materials.stone)
    ||!Array.isArray(s.objects)||s.objects.length>1000
    ||!s.objects.every(o=>(exact(o,['id','kind','tileId'])||(s.schemaVersion>=2&&exact(o,['id','kind','tileId','orientation'])&&o.orientation==='side'&&o.kind==='bench'))&&validId(o.id)&&Number(o.id.slice(7))<s.nextId&&typeof o.kind==='string'&&Object.hasOwn(BUILDINGS,o.kind)&&typeof o.tileId==='string'&&canTill(tileFromId(o.tileId),s.originalTrees,s.removedOriginalTiles,cottageLayout))
    ||new Set(s.objects.map(o=>o.id)).size!==s.objects.length||new Set(s.objects.map(o=>o.tileId)).size!==s.objects.length
    ||(s.resourceReadyDays!==undefined&&(!s.resourceReadyDays||typeof s.resourceReadyDays!=='object'||Array.isArray(s.resourceReadyDays)||!Object.entries(s.resourceReadyDays).every(([id,day])=>(Object.hasOwn(RESOURCE_NODES,id)||(s.schemaVersion>=3&&Array.isArray(s.trees)&&s.trees.some(tree=>tree?.id===id)))&&integer(day))))
    ||(s.resourceLastDay!==undefined&&!integer(s.resourceLastDay))
    ||(s.schemaVersion>=3&&(!Array.isArray(s.trees)||s.trees.length>1000||s.trees.some(t=>!(s.schemaVersion>=12?exact(t,['id','kind','tileId','plantedDay','settledDay','lifecycle']):exact(t,['id','kind','tileId','plantedDay']))||!/^tree-[1-9]\d{0,8}$/.test(t.id)||Number(t.id.slice(5))>=s.nextId||!Object.hasOwn(TREE_TYPES,t.kind)||!canTill(tileFromId(t.tileId),s.originalTrees,s.removedOriginalTiles,cottageLayout)||!integer(t.plantedDay))||new Set(s.trees.map(t=>t.id)).size!==s.trees.length||new Set(s.trees.map(t=>t.tileId)).size!==s.trees.length)))
    fail('CORRUPT_SAVE','建造存档格式异常，原内容已保留。');
  if(s.schemaVersion>=7&&(!exact(s.interiors,[MAIN_COTTAGE_HOME_ID])||s.interiors[MAIN_COTTAGE_HOME_ID]?.homeId!==MAIN_COTTAGE_HOME_ID||!validateInteriorLayout(s.interiors[MAIN_COTTAGE_HOME_ID]).ok))
    fail('CORRUPT_SAVE','室内装修存档格式异常，原内容已保留。');
  if(s.schemaVersion>=8&&(!validateHouseDesign(s.houseDesign)||s.interiors[MAIN_COTTAGE_HOME_ID].width!==s.houseDesign.width||s.interiors[MAIN_COTTAGE_HOME_ID].height!==s.houseDesign.depth))fail('CORRUPT_SAVE','房屋设计与室内尺寸不一致，原内容已保留。');
  if(s.schemaVersion>=9){
    if(!validateGarden(s.garden).ok)fail('CORRUPT_SAVE','花园存档格式异常，原内容已保留。');
    if(s.garden.planterBeds.some(id=>!s.objects.some(o=>o.id===id&&o.kind==='planter')))fail('CORRUPT_SAVE','花箱引用已损坏。');
    const flowers=gardenOccupiedPlots(s.garden);
    for(const plant of s.garden.plants){
      if(plant.planterId){if(!s.objects.some(o=>o.id===plant.planterId&&o.kind==='planter'))fail('CORRUPT_SAVE','花箱引用已损坏。');}
      else {const result=checkTreePlacement(plant.tileId,{trees:s.trees,objects:s.objects,occupiedPlots:flowers.filter(p=>p.flowerId!==plant.id),roadTiles:[],originalTrees:s.originalTrees,removedOriginalTiles:s.removedOriginalTiles,cottageLayout});if(!result.ok)fail('CORRUPT_SAVE','花株与现有建筑或树木重叠。');}
    }
  }
  if(s.schemaVersion===10||s.schemaVersion>=11&&s.resourceClumps!==null){try{validateResourceClumpLedger(s.resourceClumps);validateResourceClumpWorld(s.resourceClumps,{buildings:s,cottageLayout});}catch(cause){throw new BuildingError('CORRUPT_SAVE','资源块或场景占地存档异常，原内容已保留。',cause);}}
  if(s.schemaVersion>=11){try{validateFenceLedger(s.fences);validateFenceWorld(s.fences,{buildings:s,cottageLayout});}catch(cause){throw new BuildingError('CORRUPT_SAVE','围栏或场景占地存档异常，原内容已保留。',cause);}}
  if(s.schemaVersion>=12){
    try{validateTreeInventory(s.treeInventory);for(const t of s.trees){validateTree(t.lifecycle);const tile=tileFromId(t.tileId);if(!integer(t.settledDay)||t.lifecycle.id!==t.id||t.lifecycle.treeType!==t.kind||t.lifecycle.tile.x!==Math.floor(tile.x/48)||t.lifecycle.tile.y!==Math.floor(tile.y/48)||t.lifecycle.destroy)throw Error('invalid lifecycle');}}catch(cause){throw new BuildingError('CORRUPT_SAVE','树木生长存档异常，原内容已保留。',cause);}
    if(!exact(s.treeProgress,['foragingExperience','TreesChopped','mossHarvested','lastOutcome'])||!['foragingExperience','TreesChopped','mossHarvested'].every(k=>integer(s.treeProgress[k]))||!(s.treeProgress.lastOutcome===null||typeof s.treeProgress.lastOutcome==='object'))fail('CORRUPT_SAVE','树木经验或采集记录异常，原内容已保留。');
  }
  if(s.schemaVersion>=13){try{validateFruitTreeLedger(s.fruitTrees);validateFruitTreeWorld(s.fruitTrees,{buildings:s,cottageLayout});}catch(cause){throw new BuildingError('CORRUPT_SAVE','果树或场景占地存档异常，原内容已保留。',cause);}}
  // Migrate in memory only; the original is preserved until the next successful write.
  if(s.resourceReadyDays===undefined)s.resourceReadyDays={};
  if(s.resourceLastDay===undefined)s.resourceLastDay=0;
  return s;
}
/** Prepare a copy for the future cottage migration. This never writes storage;
 * the caller must supply a freshly validated snapshot under the farm lock. */
export function prepareBuildingSnapshotForCottage(snapshot){
  let state;try{state=validate(clone(snapshot));}catch(cause){if(cause instanceof BuildingError)throw cause;throw new BuildingError('CORRUPT_SAVE','建造存档格式异常，原内容已保留。',cause);}
  if(state.schemaVersion>=6)return state;
  state.trees??=[];
  state.originalTrees??=readOriginalTreeState(undefined);
  state.removedOriginalTiles??=[];
  state.schemaVersion=5;
  return validate(state);
}
/** Convert a validated in-game calendar snapshot to a zero-based absolute day. */
export function resourceDay(calendar){
  const seasons=['spring','summer','autumn','winter'];
  if(!calendar||!Number.isSafeInteger(calendar.year)||calendar.year<1||!seasons.includes(calendar.season)||!Number.isSafeInteger(calendar.day)||calendar.day<1||calendar.day>28)fail('INVALID_DAY','无法确认游戏日期。');
  let day;try{day=totalDays(calendar);}catch(cause){if(!(cause instanceof RangeError))throw cause;fail('INVALID_DAY','游戏日期超出范围。');}
  if(!Number.isSafeInteger(day)||day>Number.MAX_SAFE_INTEGER-3)fail('INVALID_DAY','游戏日期超出范围。');
  return day;
}
/** Farm plots include tilled tiles and legacy planted plots in world coordinates. */
export function checkBuildingPlacement(tileId,{kind,orientation,objects=[],occupiedPlots=[],ignoreId,originalTrees,removedOriginalTiles,cottageLayout}={}){
  const tile=typeof tileId==='string'?tileFromId(tileId):null;
  try{readOriginalTreeState(originalTrees);}catch{return {ok:false,code:'INVALID_OCCUPANCY',message:'无法确认原有树木状态。'};}
  if(!tile||!canTill(tile,originalTrees,removedOriginalTiles,cottageLayout))return {ok:false,code:'INVALID_GROUND',message:'请选择远离道路、水面和树木的草地。'};
  if(typeof kind!=='string'||!Object.hasOwn(BUILDINGS,kind)||!validFurnitureOrientation(kind,orientation)||!Array.isArray(objects)||objects.some(o=>!o||!validId(o.id)||typeof o.kind!=='string'||!Object.hasOwn(BUILDINGS,o.kind)||!validFurnitureOrientation(o.kind,o.orientation)||typeof o.tileId!=='string'||!tileFromId(o.tileId))||!Array.isArray(occupiedPlots)||occupiedPlots.some(p=>!p||!Number.isFinite(p.x)||!Number.isFinite(p.y)))
    return {ok:false,code:'INVALID_OCCUPANCY',message:'无法确认当前土地是否空闲。'};
  if(objects.some(o=>o.id!==ignoreId&&o.tileId===tileId))return {ok:false,code:'OCCUPIED',message:'这里已经摆放了家具。'};
  const [candidate]=furnitureObstacles([{id:'candidate',kind,tileId,orientation}]);
  // canTill reserves a 48px tile; extend that conservative test for any
  // portion of the furniture footprint protruding beyond the tile.
  const extraX=Math.max(0,(candidate.width-48)/2),extraY=Math.max(0,(candidate.height-48)/2);
  if([-extraX,extraX].some(dx=>[-extraY,extraY].some(dy=>!canTill({x:tile.x+dx,y:tile.y+dy},originalTrees,removedOriginalTiles,cottageLayout))))
    return {ok:false,code:'INVALID_GROUND',message:'家具太靠近道路、水面或树木。'};
  if(furnitureObstacles(objects.filter(o=>o.id!==ignoreId)).some(r=>candidate.x<=r.x+r.width&&candidate.x+candidate.width>=r.x&&candidate.y<=r.y+r.height&&candidate.y+candidate.height>=r.y))
    return {ok:false,code:'OCCUPIED',message:'这里太靠近其他家具了。'};
  try{if(farmFurnitureOverlap(occupiedPlots,[{id:'candidate',kind,tileId,orientation}]))return {ok:false,code:'FARM_OCCUPIED',message:'这里靠近农田或作物，请选择其他草地。'};}catch{return {ok:false,code:'INVALID_OCCUPANCY',message:'无法确认当前土地是否空闲。'};}
  return {ok:true,tile};
}
export function createBuildingStore({storage,supportsCottageLayout=false,supportsInteriorLayout=false,supportsInteriorDecorations=false,supportsKitchenStations=false,supportsHouseDesign=false,supportsGarden=false,supportsResourceClumps=false,supportsFences=false,supportsTreeLifecycle=false,supportsFruitTrees=false,supportsGrassFacilities=false,supportsFishFacilities=false,supportsWorkbench=false,resourceClumpSeeds=DEFAULT_RESOURCE_CLUMP_SEEDS}={}){
  if(storage===undefined){try{storage=globalThis.localStorage;}catch(cause){throw new BuildingError('STORAGE_UNAVAILABLE','本机建造存档不可用。',cause);}}
  if(!storage||typeof storage.getItem!=='function'||typeof storage.setItem!=='function')fail('STORAGE_UNAVAILABLE','本机建造存档不可用。');
  const read=()=>{try{return storage.getItem(BUILDING_SAVE_KEY);}catch(cause){throw new BuildingError('STORAGE_READ','读取建造存档失败。',cause);}};
  const decode=raw=>{if(raw===null)return initial();let state;try{state=JSON.parse(raw);}catch(cause){throw new BuildingError('CORRUPT_SAVE','建造存档无法解析，原内容已保留。',cause);}return validate(state);};
  const requireCapabilities=state=>{
    if(state.objects.some(o=>o.kind==='workbench')&&!supportsWorkbench)fail('WORKBENCH_NOT_READY','此版本暂不支持制作工作台，请更新游戏。');
    if((state.objects.some(o=>o.kind==='fish_pond')||Object.values(state.interiors??{}).some(r=>r.schemaVersion>=4))&&!supportsFishFacilities)fail('FISH_FACILITIES_NOT_READY','此版本暂不支持水产设施。');
    if(state.objects.some(o=>o.kind==='silo')&&!supportsGrassFacilities)fail('GRASS_FACILITIES_NOT_READY','此版本暂不支持饲草仓。');
    if(state.schemaVersion>=13&&supportsFruitTrees!==true)fail('FRUIT_TREES_NOT_READY','此版本暂不支持果树存档，原内容已保留。');
    if(state.schemaVersion>=12&&supportsTreeLifecycle!==true)fail('TREE_LIFECYCLE_NOT_READY','此版本暂不支持树木生长存档，原内容已保留。');
    if(state.schemaVersion>=11&&supportsFences!==true)fail('FENCES_NOT_READY','此版本暂不支持围栏存档，原内容已保留。');
    if(state.resourceClumps&&supportsResourceClumps!==true)fail('RESOURCE_CLUMPS_NOT_READY','此版本暂不支持资源块，原内容已保留。');
    if(state.schemaVersion>=9&&supportsGarden!==true)fail('GARDEN_NOT_READY','此版本暂不支持花园存档，原内容已保留。');
    if(state.schemaVersion>=8&&supportsHouseDesign!==true)fail('HOUSE_DESIGN_NOT_READY','此版本暂不支持自建房屋存档，原内容已保留。');
    if(state.schemaVersion>=7&&state.interiors[MAIN_COTTAGE_HOME_ID].schemaVersion===3&&supportsKitchenStations!==true)fail('KITCHEN_STATIONS_NOT_READY','此版本暂不支持厨房工作台存档，原内容已保留。');
    if(state.schemaVersion>=7&&state.interiors[MAIN_COTTAGE_HOME_ID].schemaVersion>=2&&supportsInteriorDecorations!==true)fail('INTERIOR_DECORATIONS_NOT_READY','此版本暂不支持桌面布置存档，原内容已保留。');
    if(state.schemaVersion>=7&&supportsInteriorLayout!==true)fail('INTERIOR_LAYOUT_NOT_READY','此版本暂不支持室内装修存档，原内容已保留。');
    if(state.schemaVersion>=6&&supportsCottageLayout!==true)fail('COTTAGE_LAYOUT_NOT_READY','此版本暂不支持已移动主屋的农场，原存档已保留。');
  };
  return Object.freeze({
    load(){const state=decode(read());requireCapabilities(state);return clone(state);},
    // For original-road edits, playerPaths and originalOccupied must be fresh
    // snapshots acquired under the shared farm write lock by the caller.
    // Cottage moves require that same lock for cottageOccupancy: plots, paths,
    // both actors and cat, resources, and a complete prepared v5/v6/v7 buildings snapshot.
    // Interior furnishing actions additionally require fresh nonempty interiorActors
    // and expectedInteriorRevision under that same shared farm write lock.
    commit(command,{expectedRevision,occupiedPlots,roadTiles,calendar,playerPosition,originalOccupied,playerPaths,cottageOccupancy,expectedInteriorRevision,interiorActors,kitchenOccupiedFurnitureIds,expectedGardenRevision,resourceClumpActorId,fenceActors,occupiedIndoorPotFurnitureIds,occupiedFishTankFurnitureIds,fruitTreeActors,emptySoilTileIds}={}){
      const raw=read();let state=decode(raw);
      // Clients must opt in only when their scene and all farm writers understand
      // relocated-house geometry. Older clients cannot overwrite that layout.
      requireCapabilities(state);
      let grassFarmRaw;
      let farmToolLevels={axe:0,pickaxe:0};
      let checkedLegacyPathRaw; // Only set for initial-path edits; recheck before writing.
      if(expectedRevision!==undefined&&(!integer(expectedRevision)||expectedRevision!==state.revision))fail('REVISION_CONFLICT','建造存档已更新，请重新读取。');
      if(!command||typeof command!=='object'||Array.isArray(command))fail('INVALID_COMMAND','未知建造操作。');
      const treeCommand=supportsTreeLifecycle===true&&['treeAction','plantTree','gatherTree','removeTree'].includes(command.type);
      const fruitCommand=command.type==='fruitTreeAction';
      if(fruitCommand&&supportsFruitTrees!==true)fail('FRUIT_TREES_NOT_READY','此版本暂不支持果树。');
      if(treeCommand||fruitCommand){
        if(!supportsFences||!supportsGarden||!supportsHouseDesign||!supportsCottageLayout||!supportsInteriorLayout)fail('TREE_LIFECYCLE_NOT_READY','请使用支持完整农场布局与树木生长的版本。');
        if(!integer(expectedRevision)||expectedRevision!==state.revision)fail('REVISION_CONFLICT','树木状态已变化，请重新读取农场。');
        state=prepareBuildingSnapshotForCottage(state);state.cottage??={x:COTTAGE_LAYOUT.sprite.x,y:COTTAGE_LAYOUT.sprite.y};state.interiors??={[MAIN_COTTAGE_HOME_ID]:createInteriorLayout({homeId:MAIN_COTTAGE_HOME_ID})};state.houseDesign??=clone(DEFAULT_HOUSE_DESIGN);state.garden??=createGarden(calendar);state.resourceClumps??=null;state.fences??=createFenceLedger();state.treeInventory??=createTreeInventory();state.treeProgress??={foragingExperience:0,TreesChopped:0,mossHarvested:0,lastOutcome:null};
        state.trees=state.trees.map(t=>upgradePlayerTreeState(t,calendar));state.schemaVersion=Math.max(12,state.schemaVersion);
      }
      if(fruitCommand){if(!exact(command,['type','command']))fail('INVALID_COMMAND','果树操作参数无效。');state.fruitTrees??=createFruitTreeLedger(calendar);state.schemaVersion=13;}
      try{grassFarmRaw=storage.getItem('couplefit-farm-calendar-v3');if(read()!==raw)fail('REVISION_CONFLICT','建造存档已更新，请重试。');const farm=grassFarmRaw===null?null:JSON.parse(grassFarmRaw);if(farm?.tools){validateTools(farm.tools);farmToolLevels={axe:farm.tools.axe,pickaxe:farm.tools.pickaxe};}if(farm?.giantCrops){validateGiantCropLedger(farm.giantCrops);if(Array.isArray(occupiedPlots))occupiedPlots=[...occupiedPlots,...giantCropOccupiedPlots(farm.giantCrops)];}if(farm?.grass){validateGrassLedger(farm.grass.ledger);if(Array.isArray(occupiedPlots))occupiedPlots=[...occupiedPlots,...grassOccupiedPlots(farm.grass.ledger)];if(command.type==='remove'){const object=state.objects.find(o=>o.id===command.id);if(object?.kind==='silo'&&farm.grass.ledger.silos.some(s=>s.id===object.id&&s.hay>0))fail('SILO_NOT_EMPTY','先取出仓内干草，再拆除饲草仓。');}}}catch(cause){if(cause instanceof BuildingError)throw cause;throw new BuildingError('INVALID_GRASS_STATE','无法确认草场与储草仓库存，未保存。',cause);}
      if(command.type==='place'&&command.kind==='fish_pond'&&!supportsFishFacilities)fail('FISH_FACILITIES_NOT_READY','此版本暂不支持养殖塘。');
      if(command.type==='remove'&&state.objects.some(o=>o.id===command.id&&o.kind==='fish_pond')){
        const farm=grassFarmRaw===null?{calendar:calendar??{year:1,season:'spring',day:1}}:JSON.parse(grassFarmRaw);
        const guard=checkFarmFishFacilityRemoval({farm,storage,target:{kind:'pond',pondId:command.id},facilityRevision:state.revision});
        if(!guard.ok)fail(guard.code??'FISH_FACILITY_OCCUPIED','请先取回塘内鱼和待领取产物，再收回养殖塘。');
      }
      if((command.type==='place'&&command.kind==='silo'||state.objects.some(o=>o.id===command.id&&o.kind==='silo'))&&!supportsGrassFacilities)fail('GRASS_FACILITIES_NOT_READY','此版本暂不支持饲草仓。');
      const workbenchCommand=command.type==='place'&&command.kind==='workbench'||state.objects.some(o=>o.id===command.id&&o.kind==='workbench');
      if(workbenchCommand){
        if(!supportsWorkbench)fail('WORKBENCH_NOT_READY','此版本暂不支持制作工作台，请更新游戏。');
        if(!integer(expectedRevision)||expectedRevision!==state.revision)fail('REVISION_CONFLICT','工作台或农场已变化，请重新读取。');
      }
      const flowerPlots=gardenOccupiedPlots(state.garden),clumpPlots=resourceClumpOccupiedPlots(state.resourceClumps);
      if(Array.isArray(occupiedPlots)&&!fruitCommand)occupiedPlots=[...occupiedPlots,...fruitTreeOccupiedPlots(state.fruitTrees)];
      if(Array.isArray(occupiedPlots)&&command.type!=='fenceAction')occupiedPlots=[...occupiedPlots,...fenceOccupiedPlots(state.fences)];
      if(Array.isArray(occupiedPlots)&&command.type!=='initializeResourceClumps')occupiedPlots=[...occupiedPlots,...clumpPlots];
      if(Array.isArray(occupiedPlots))occupiedPlots=[...occupiedPlots,...flowerPlots,...gardenReservedPlots()];
      const requirePlacement=(tileId,kind,ignoreId,orientation)=>{
        // Explicitly require a farm snapshot; omitting it silently risks crops.
        if(!Array.isArray(occupiedPlots))fail('INVALID_OCCUPANCY','无法确认当前土地是否空闲。');
        const result=checkBuildingPlacement(tileId,{kind,orientation,objects:state.objects,occupiedPlots,ignoreId,originalTrees:state.originalTrees,removedOriginalTiles:state.removedOriginalTiles,cottageLayout:cottageLayoutFromBuilding(state)});
        if(!result.ok)fail(result.code,result.message);
        if(state.trees?.length){const [candidate]=furnitureObstacles([{id:'candidate',kind,tileId,orientation}]);if(treeObstacles(state.trees).some(r=>candidate.x<=r.x+r.width&&candidate.x+candidate.width>=r.x&&candidate.y<=r.y+r.height&&candidate.y+candidate.height>=r.y))fail('OCCUPIED','这里靠近种植的树木。');}
      };
      if(fruitCommand){
        let result;try{result=applyFruitTreeHostCommand(state.fruitTrees,state.materials,command.command,{calendar,buildings:state,cottageLayout:cottageLayoutFromBuilding(state),occupiedPlots,roadTiles,emptySoilTileIds,playerPosition,actors:fruitTreeActors});}catch(cause){throw new BuildingError(cause.code??'FRUIT_TREE_ACTION_FAILED',cause.message,cause);}
        state.fruitTrees=result.ledger;state.materials=result.materials;
      }else if(treeCommand&&command.type!=='plantTree'){
        const action=command.type==='gatherTree'?'shake':command.type==='removeTree'?'axe':command.action;
        if(command.type==='treeAction'&&!exact(command,['type','id','action'])||!['shake','axe','finishFall','fertilize','settleDays'].includes(action))fail('INVALID_COMMAND','未知树木操作。');
        if(action==='settleDays'&&command.id!=='all')fail('INVALID_COMMAND','请统一更新所有玩家树木的游戏日期。');
        const current=state.trees.find(t=>t.id===command.id);
        if(action!=='settleDays'&&!current)fail('NOT_FOUND','这棵树已被移除。');
        if(!['finishFall','settleDays'].includes(action)){const tile=tileFromId(current.tileId);if(!playerPosition||![playerPosition.x,playerPosition.y].every(Number.isFinite)||Math.hypot(playerPosition.x-tile.x,playerPosition.y-tile.y)>=95)fail('TOO_FAR','请先走近这棵树。');}
        if(action==='finishFall'&&!current.lifecycle.falling)fail('TREE_NOT_FALLING','树冠已经落地，无需再次结算。');
        if(action==='fertilize'&&state.treeInventory.treeFertilizer<1)fail('INSUFFICIENT_MATERIALS','需要真实的树木肥料，不能免费施肥。');
        const targets=action==='settleDays'?[...state.trees]:[current],outcomes=[];
        for(const t of targets){
          const options={neighbors:state.trees,player:{id:'self',x:(playerPosition?.x??0)*64/48,y:(playerPosition?.y??0)*64/48},canSpreadSeed:tile=>{if(!Array.isArray(occupiedPlots)||!Array.isArray(roadTiles))fail('INVALID_OCCUPANCY','请先确认当前土地和道路，再更新树木。');return checkTreePlacement('tile-'+tile.x+'-'+tile.y,{trees:state.trees,objects:state.objects,occupiedPlots,roadTiles,originalTrees:state.originalTrees,removedOriginalTiles:state.removedOriginalTiles,cottageLayout:cottageLayoutFromBuilding(state)}).ok;}};
          let result;try{result=action==='settleDays'?settlePlayerTreeDays(t,calendar,options):action==='finishFall'?finishPlayerTreeFall(t,calendar,options):action==='axe'?applySourceAxeToTree(t,calendar,{...options,upgradeLevel:farmToolLevels.axe}):applyPlayerTreeCommand(t,{type:action},calendar,options);}catch(cause){throw new BuildingError(cause.code??'TREE_ACTION_FAILED',cause.message===cause.code?'树木操作未完成，请重新读取后重试。':cause.message,cause);}
          const applied=applyTreeHostDrops(state.materials,state.treeInventory,result.drops);state.materials=applied.materials;state.treeInventory=applied.treeInventory;
          if(action==='fertilize')state.treeInventory.treeFertilizer--;
          const index=state.trees.findIndex(e=>e.id===t.id);if(result.removed){state.trees.splice(index,1);delete state.resourceReadyDays[t.id];}else state.trees[index]=result.tree;
          for(const xp of result.experience){if(state.treeProgress.foragingExperience>Number.MAX_SAFE_INTEGER-xp.amount)fail('EXPERIENCE_LIMIT','树木采集经验已达上限。');state.treeProgress.foragingExperience+=xp.amount;}
          for(const stat of result.stats){if(!Object.hasOwn(state.treeProgress,stat.key)||state.treeProgress[stat.key]>Number.MAX_SAFE_INTEGER-stat.amount)fail('STATISTIC_LIMIT','树木采集统计已达上限。');state.treeProgress[stat.key]+=stat.amount;}
          for(const seed of result.spawns){if(state.trees.length>=1000||state.nextId>=999999999)break;const tileId='tile-'+seed.tile.x+'-'+seed.tile.y;if(options.canSpreadSeed(seed.tile))state.trees.push(createPlayerTreeState({id:'tree-'+state.nextId++,kind:seed.treeType,tileId,plantedDay:resourceDay(calendar)},calendar));}
          outcomes.push({id:t.id,removed:result.removed,falling:result.tree.lifecycle.falling,drops:result.drops.map(d=>({itemId:d.itemId,count:d.count})),effects:result.effects});
        }
        state.treeProgress.lastOutcome={action,outcomes};
      }else if(command.type==='fenceAction'){
        if(supportsFences!==true||supportsGarden!==true||supportsHouseDesign!==true||supportsCottageLayout!==true||supportsInteriorLayout!==true)fail('FENCES_NOT_READY','请使用支持完整农场围栏的版本。');
        if(!exact(command,['type','command']))fail('INVALID_COMMAND','围栏操作参数无效。');
        if(!integer(expectedRevision)||expectedRevision!==state.revision)fail('REVISION_CONFLICT','围栏存档已更新，请重新读取。');
        let result;try{result=applyFenceHostCommand(state.fences,state.materials,command.command,{buildings:state,cottageLayout:cottageLayoutFromBuilding(state),occupiedPlots,roadTiles,playerPosition,fenceActors});}catch(cause){throw new BuildingError(cause.code??'INVALID_FENCE_COMMAND',cause.message,cause);}
        state=prepareBuildingSnapshotForCottage(state);state.cottage??={x:COTTAGE_LAYOUT.sprite.x,y:COTTAGE_LAYOUT.sprite.y};state.interiors??={[MAIN_COTTAGE_HOME_ID]:createInteriorLayout({homeId:MAIN_COTTAGE_HOME_ID})};state.houseDesign??=clone(DEFAULT_HOUSE_DESIGN);state.garden??=createGarden(calendar);state.resourceClumps??=null;state.fences=result.ledger;state.materials=result.materials;state.schemaVersion=Math.max(11,state.schemaVersion);
      }else if(command.type==='initializeResourceClumps'||command.type==='strikeResourceClump'){
        if(supportsResourceClumps!==true||supportsGarden!==true||supportsHouseDesign!==true||supportsCottageLayout!==true||supportsInteriorLayout!==true)fail('RESOURCE_CLUMPS_NOT_READY','请使用支持完整农场资源块的版本。');
        if(!integer(expectedRevision)||expectedRevision!==state.revision)fail('REVISION_CONFLICT','资源块存档已更新，请重新读取。');
        if(!exact(command,command.type==='initializeResourceClumps'?['type']:['type','id','tool','swingTicker']))fail('INVALID_COMMAND','资源块命中参数无效。');
        if(command.type==='initializeResourceClumps'&&state.resourceClumps)fail('CLUMPS_ALREADY_INITIALIZED','自然资源块已初始化，不能重复生成。');
        // The formal scene initializes and applies its first real strike in this
        // one future write. Merely visiting/loading the farm never upgrades it.
        if(!state.resourceClumps){
          state=prepareBuildingSnapshotForCottage(state);state.cottage??={x:COTTAGE_LAYOUT.sprite.x,y:COTTAGE_LAYOUT.sprite.y};
          state.interiors??={[MAIN_COTTAGE_HOME_ID]:createInteriorLayout({homeId:MAIN_COTTAGE_HOME_ID})};state.houseDesign??=clone(DEFAULT_HOUSE_DESIGN);state.garden??=createGarden(calendar);
          try{state.resourceClumps=initializeResourceClumpLedger(resourceClumpSeeds,{buildings:state,cottageLayout:cottageLayoutFromBuilding(state),occupiedPlots,roadTiles});}catch(cause){throw new BuildingError(cause.code??'INVALID_CLUMPS',cause.message,cause);}
          state.schemaVersion=Math.max(10,state.schemaVersion);
        }
        if(command.type==='strikeResourceClump'){
          let result;try{const ledger=state.resourceClumps,context={playerPosition,actorId:resourceClumpActorId,day:resourceDay(calendar)};result=command.tool==='pickaxe'?applySourcePickaxeToResourceClump(ledger,state.materials,command,context):strikeResourceClump(ledger,state.materials,command,context);}catch(cause){throw new BuildingError(cause.code??'INVALID_CLUMP_COMMAND',cause.message,cause);}
          state.resourceClumps=result.ledger;state.materials=result.materials;
        }
      }else if(command.type==='gardenAction'){
        if(supportsGarden!==true||supportsHouseDesign!==true||supportsCottageLayout!==true||supportsInteriorLayout!==true)fail('GARDEN_NOT_READY','请使用支持花园与房屋布局的版本。');
        if(!exact(command,['type','command']))fail('INVALID_COMMAND','园艺参数无效。');
        if(!integer(expectedRevision)||expectedRevision!==state.revision)fail('REVISION_CONFLICT','请先重新读取建造存档。');
        let garden;try{garden=state.garden??createGarden(calendar);}catch{fail('INVALID_DAY','无法确认游戏日期。');}
        if(!integer(expectedGardenRevision)||expectedGardenRevision!==garden.revision)fail('REVISION_CONFLICT','花园已更新，请重新读取。');
        const result=applyGardenCommand(garden,command.command,{calendar,playerPosition,buildings:prepareBuildingSnapshotForCottage(state),occupiedPlots,roadTiles,cottageLayout:cottageLayoutFromBuilding(state)});
        if(!result.ok)fail(result.code,result.message);
        state=prepareBuildingSnapshotForCottage(state);state.cottage??={x:COTTAGE_LAYOUT.sprite.x,y:COTTAGE_LAYOUT.sprite.y};
        state.interiors??={[MAIN_COTTAGE_HOME_ID]:createInteriorLayout({homeId:MAIN_COTTAGE_HOME_ID})};state.houseDesign??=clone(DEFAULT_HOUSE_DESIGN);state.schemaVersion=Math.max(9,state.schemaVersion);state.garden=result.next;
      }else if(command.type==='craftInterior'||command.type==='craftInteriorDecoration'||command.type==='interiorAction'){
        if(supportsCottageLayout!==true)fail('COTTAGE_LAYOUT_NOT_READY','此版本暂不支持室内建造所需的主屋布局。');
        if(supportsInteriorLayout!==true)fail('INTERIOR_LAYOUT_NOT_READY','此版本暂不支持室内装修，原存档已保留。');
        if(!integer(expectedRevision)||expectedRevision!==state.revision)fail('REVISION_CONFLICT','请先重新读取建造存档。');
        const decoration=command.type==='craftInteriorDecoration',surface=['surfacePlace','surfaceTake'].includes(command.command?.type),craft=command.type==='craftInterior'||decoration;
        if((decoration||surface)&&supportsInteriorDecorations!==true)fail('INTERIOR_DECORATIONS_NOT_READY','此版本暂不支持桌面布置，原存档已保留。');
        if(!exact(command,craft?['type','homeId','kind','quantity']:['type','homeId','command']))fail('INVALID_COMMAND','室内操作参数无效。');
        if(command.homeId!==MAIN_COTTAGE_HOME_ID)fail('HOME_MISMATCH','当前只支持已有主屋的室内装修。');
        let room=state.schemaVersion>=7?state.interiors[MAIN_COTTAGE_HOME_ID]:createInteriorLayout({homeId:MAIN_COTTAGE_HOME_ID});
        if(craft){
          const recipes=decoration?INTERIOR_DECORATION_RECIPES:INTERIOR_RECIPES;
          if(typeof command.kind!=='string'||!Object.hasOwn(recipes,command.kind)||!integer(command.quantity)||command.quantity<1||command.quantity>99||decoration&&command.quantity!==1)fail('INVALID_COMMAND','家具配方或制作数量无效。');
          if(!decoration&&!roomFurnitureRegistry.exists('(F)'+command.kind))fail('FURNITURE_TYPE_UNAVAILABLE','家具类型尚未接入。');
          const workstation=!decoration&&isKitchenStationKind(command.kind),fishTank=!decoration&&command.kind==='fish_tank';
          if(fishTank&&(!supportsFishFacilities||!supportsKitchenStations||!supportsInteriorDecorations))fail('FISH_FACILITIES_NOT_READY','请使用支持完整室内水产设施的版本。');
          if(workstation&&supportsKitchenStations!==true)fail('KITCHEN_STATIONS_NOT_READY','此版本暂不支持厨房工作台，原内容已保留。');
          if(workstation&&supportsInteriorDecorations!==true)fail('INTERIOR_DECORATIONS_NOT_READY','厨房工作台需要完整桌面布置支持，原内容已保留。');
          if(decoration||workstation){if(!integer(expectedInteriorRevision)||expectedInteriorRevision!==room.revision)fail('REVISION_CONFLICT','室内存档已更新，请重新读取。');const actors=validateInteriorActors(room,interiorActors);if(!actors.ok)fail(actors.code,'请先确认室内所有角色的位置。');}
          if(expectedInteriorRevision!==undefined&&(!integer(expectedInteriorRevision)||expectedInteriorRevision!==room.revision))fail('REVISION_CONFLICT','室内存档已更新，请重新读取。');
          if(room.revision===Number.MAX_SAFE_INTEGER)fail('REVISION_LIMIT','室内存档版本已达上限。');
          const currentInventory=decoration?(room.decorationInventory??{}):room.inventory;
          if((currentInventory[command.kind]??0)>999-command.quantity)fail('INVENTORY_LIMIT','室内家具数量已达上限。');
          const recipe=recipes[command.kind],wood=recipe.wood*command.quantity,stone=recipe.stone*command.quantity;
          const bouquets=decoration?(recipe.bouquet??0)*command.quantity:0;
          // The flower arrangement consumes its real harvested bouquet in the
          // same snapshot as stone and the newly crafted tabletop object.
          if(bouquets){
            if(supportsGarden!==true)fail('GARDEN_NOT_READY','制作插花花瓶需要完整花园支持。');
            if(!state.garden)fail('INSUFFICIENT_FLOWERS','制作插花花瓶需要一束真实采收的鲜花。');
            if(!integer(expectedGardenRevision)||expectedGardenRevision!==state.garden.revision)fail('REVISION_CONFLICT','花园库存已更新，请重新读取。');
            if(state.garden.inventory.bouquet<bouquets)fail('INSUFFICIENT_FLOWERS','制作插花花瓶需要一束真实采收的鲜花。');
            if(state.garden.revision===Number.MAX_SAFE_INTEGER)fail('REVISION_LIMIT','花园版本已达上限。');
          }
          if(state.materials.wood<wood||state.materials.stone<stone)fail('INSUFFICIENT_MATERIALS','制作家具的材料不足。');
          if(bouquets){state.garden.inventory.bouquet-=bouquets;state.garden.revision++;}
          state.materials.wood-=wood;state.materials.stone-=stone;room=fishTank?upgradeInteriorFishTanks(room):decoration?upgradeInteriorDecorations(room):workstation?upgradeInteriorKitchenStations(room):clone(room);(decoration?room.decorationInventory:room.inventory)[command.kind]+=command.quantity;room.revision++;
        }else{
          const furnishing=['place','move','rotate','reclaim','surfacePlace','surfaceTake'].includes(command.command?.type);
          if(occupiedIndoorPotFurnitureIds!==undefined&&(!Array.isArray(occupiedIndoorPotFurnitureIds)||occupiedIndoorPotFurnitureIds.some(id=>typeof id!=='string')))fail('INVALID_POT_OCCUPANCY','无法确认室内盆栽占用，请重新读取。');
          if(command.command?.type==='reclaim'&&occupiedIndoorPotFurnitureIds?.includes(command.command.id))fail('POT_OCCUPIED','花盆里还有植物，请先处理植物再收回家具。');
          if(furnishing&&(!Array.isArray(interiorActors)||interiorActors.length===0))fail('INVALID_ACTORS','请先确认室内所有角色的位置。');
          let checkedTankIds=occupiedFishTankFurnitureIds;
          if(command.command?.type==='reclaim'&&room.furniture.some(f=>f.id===command.command.id&&f.kind==='fish_tank')){
            const farm=grassFarmRaw===null?{calendar:calendar??{year:1,season:'spring',day:1}}:JSON.parse(grassFarmRaw);
            const guard=checkFarmFishFacilityRemoval({farm,storage,target:{kind:'tank',homeId:command.homeId,furnitureId:command.command.id},facilityRevision:state.revision});
            if(!guard.ok)fail(guard.code??'FISH_TANK_OCCUPIED','请先取回缸内鱼，再收回展示缸。');
            checkedTankIds=[];
          }
          if(command.command?.type==='place'&&!roomFurnitureRegistry.exists('(F)'+command.command.kind))fail('FURNITURE_TYPE_UNAVAILABLE','家具类型尚未接入。');
          const result=applyInteriorLayout(room,command.command,{homeId:MAIN_COTTAGE_HOME_ID,expectedRevision:expectedInteriorRevision,actors:interiorActors,kitchenOccupiedFurnitureIds,occupiedFishTankFurnitureIds:checkedTankIds});
          if(!result.ok)fail(result.code,'室内操作无效：'+result.code);room=result.next;
        }
        state=prepareBuildingSnapshotForCottage(state);
        state.cottage??={x:COTTAGE_LAYOUT.sprite.x,y:COTTAGE_LAYOUT.sprite.y};
        state.schemaVersion=Math.max(7,state.schemaVersion);state.interiors={[MAIN_COTTAGE_HOME_ID]:room};
      }else if(command.type==='buildHouse'){
        if(supportsHouseDesign!==true)fail('HOUSE_DESIGN_NOT_READY','此版本暂不支持房屋改建，原内容已保留。');
        if(supportsCottageLayout!==true||supportsInteriorLayout!==true)fail('INTERIOR_LAYOUT_NOT_READY','请使用支持完整房屋布局的版本。');
        if(!exact(command,['type','design'])||!validateHouseDesign(command.design))fail('INVALID_HOUSE_DESIGN','房屋设计参数无效。');
        if(!integer(expectedRevision)||expectedRevision!==state.revision)fail('REVISION_CONFLICT','请先重新读取建造存档。');
        const building=prepareBuildingSnapshotForCottage(state),oldRoom=state.schemaVersion>=7?state.interiors[MAIN_COTTAGE_HOME_ID]:createInteriorLayout({homeId:MAIN_COTTAGE_HOME_ID});
        if(!integer(expectedInteriorRevision)||expectedInteriorRevision!==oldRoom.revision)fail('REVISION_CONFLICT','室内布局已更新，请重新读取。');
        if(!Array.isArray(interiorActors)||interiorActors.length!==0)fail('INTERIOR_OCCUPIED','请先让所有人离开住所，再从屋外改建。');
        if(!validKitchenOccupiedFurnitureIds(kitchenOccupiedFurnitureIds,oldRoom))fail('INVALID_KITCHEN_OCCUPANCY','无法确认厨房物品，请重新读取后改建。');
        if(!cottageOccupancy||![5,6,7,8,9,10,11,12,13].includes(cottageOccupancy.buildings?.schemaVersion)||!sameSnapshot(cottageOccupancy.buildings,building))fail('REVISION_CONFLICT','农场布局已变化或不完整，请重新读取。');
        const previous=state.houseDesign??DEFAULT_HOUSE_DESIGN,anchor=state.cottage??{x:COTTAGE_LAYOUT.sprite.x,y:COTTAGE_LAYOUT.sprite.y},resized=resizeInteriorForHouse(oldRoom,command.design,{actors:interiorActors});
        if(!resized.ok)fail(resized.code,'房间无法改成这个尺寸，请先调整家具和通路。');
        const preview=previewCottagePlacement(anchor,{...cottageOccupancy,plots:Array.isArray(cottageOccupancy.plots)?[...cottageOccupancy.plots,...flowerPlots,...gardenReservedPlots()]:cottageOccupancy.plots,buildings:building,design:command.design}),dimensionsChanged=previous.width!==command.design.width||previous.depth!==command.design.depth;
        // Recoloring the original house reserves no new land. Historical roads
        // under that house remain untouched; any dimension change checks the
        // entire candidate footprint, entrance and both human access routes.
        if(!preview.ok&&(dimensionsChanged||preview.code==='INVALID_OCCUPANCY'))fail(preview.code,preview.message);
        const layout=cottageLayoutAt(anchor.x,anchor.y,command.design);
        let payment;try{payment=planHouseDesignDataPayment(previous,command.design,{materials:state.materials,exteriorSize:{x:Math.ceil(layout.sprite.width/48),y:Math.ceil(layout.sprite.height/48)}});}
        catch(cause){if(cause.code==='INSUFFICIENT_BUILDING_MATERIALS')fail('INSUFFICIENT_MATERIALS','改建房屋的木材或石材不足。');throw cause;}
        if(oldRoom.revision===Number.MAX_SAFE_INTEGER)fail('REVISION_LIMIT','室内存档版本已达上限。');
        const nextRoom=resized.next;nextRoom.revision=oldRoom.revision+1;
        state=building;state.materials=payment.materials;
        state.schemaVersion=Math.max(8,state.schemaVersion);state.cottage={...anchor};state.houseDesign=clone(command.design);state.interiors={[MAIN_COTTAGE_HOME_ID]:nextRoom};
      }else if(command.type==='moveCottage'){
        if(supportsCottageLayout!==true)fail('COTTAGE_LAYOUT_NOT_READY','此版本暂不支持移动主屋，原存档已保留。');
        if(!exact(command,['type','anchor']))fail('INVALID_COMMAND','主屋位置参数无效。');
        if(!integer(expectedRevision)||expectedRevision!==state.revision)fail('REVISION_CONFLICT','请先重新读取建造存档。');
        const building=prepareBuildingSnapshotForCottage(state);
        // A matching revision alone is insufficient: callers must supply the
        // complete validated layout used for their occupancy decision. Compare
        // structure rather than property insertion order, then trust our copy.
        if(!cottageOccupancy||![5,6,7,8,9,10,11].includes(cottageOccupancy.buildings?.schemaVersion)||!sameSnapshot(cottageOccupancy.buildings,building))fail('REVISION_CONFLICT','农场布局已变化或不完整，请重新读取。');
        try{state=prepareCottageBuildingMove(building,command.anchor,{expectedRevision,occupancy:{...cottageOccupancy,plots:Array.isArray(cottageOccupancy.plots)?[...cottageOccupancy.plots,...flowerPlots,...gardenReservedPlots()]:cottageOccupancy.plots,buildings:building}}).next;}
        catch(cause){throw new BuildingError(cause.code??'INVALID_OCCUPANCY',cause.message,cause);}
      }else if(command.type==='removeOriginalPath'||command.type==='restoreOriginalPath'){
        if(!exact(command,['type','tileId'])||typeof command.tileId!=='string')fail('INVALID_COMMAND','道路参数无效。');
        if(!integer(expectedRevision)||expectedRevision!==state.revision)fail('REVISION_CONFLICT','请先重新读取建造存档。');
        // Decode through the existing validator against the exact captured raw
        // value, without granting the temporary store write access to storage.
        let legacyRaw;try{legacyRaw=storage.getItem(PLAYER_PATHS_SAVE_KEY);}catch(cause){throw new BuildingError('STORAGE_READ','读取旧道路存档失败。',cause);}
        let paths;try{paths=createPlayerPathStore({storage:{getItem:()=>legacyRaw,setItem:()=>{throw new Error('read only');}}}).load();}
        catch{fail('LEGACY_PATH_STATE','旧道路存档无法读取，原内容已保留。');}
        if(paths.removedOriginalTiles.length)fail('LEGACY_PATH_STATE','旧道路移除记录需要先迁移，原内容已保留。');
        // Compare fields rather than JSON property ordering; reject incomplete,
        // stale or malformed caller snapshots even when the saved key is absent.
        if(!exact(playerPaths,['schemaVersion','revision','tiles','removedOriginalTiles'])||playerPaths.schemaVersion!==paths.schemaVersion||playerPaths.revision!==paths.revision||!Array.isArray(playerPaths.tiles)||!Array.isArray(playerPaths.removedOriginalTiles)||playerPaths.removedOriginalTiles.length!==0||playerPaths.tiles.length!==paths.tiles.length||playerPaths.tiles.some((t,i)=>!exact(t,['tileId','style'])||t.tileId!==paths.tiles[i].tileId||t.style!==paths.tiles[i].style))fail('REVISION_CONFLICT','道路状态已变化或未提供，请重新读取。');
        checkedLegacyPathRaw=legacyRaw;
        let occupied=originalOccupied;
        if(command.type==='restoreOriginalPath'){
          if(!Array.isArray(originalOccupied))fail('INVALID_OCCUPANCY','无法确认土地是否空闲。');
          try{occupied=[...originalOccupied,...furnitureObstacles(state.objects),...treeObstacles(state.trees??[]),...fruitTreeObstacles(state.fruitTrees),...[...flowerPlots,...gardenReservedPlots()].map(p=>({x:p.x-24,y:p.y-24,width:48,height:48})),...paths.tiles.map(t=>originalPathTileRect(t.tileId))];}
          catch{fail('INVALID_OCCUPANCY','无法确认土地、家具和树木的位置。');}
        }
        try{state.removedOriginalTiles=editOriginalPath(state.removedOriginalTiles??[],{type:command.type==='removeOriginalPath'?'remove':'restore',tileId:command.tileId},{occupied});}
        catch(cause){throw new BuildingError('ORIGINAL_PATH_EDIT',cause.message,cause);}
        state.trees??=[];state.originalTrees??=readOriginalTreeState(undefined);
      }else if(command.type==='plantTree'){
        if(!exact(command,['type','kind','tileId'])||!Object.hasOwn(TREE_TYPES,command.kind))fail('INVALID_COMMAND','树木类型无效。');
        const result=checkTreePlacement(command.tileId,{trees:state.trees??[],objects:state.objects,occupiedPlots,roadTiles,originalTrees:state.originalTrees,removedOriginalTiles:state.removedOriginalTiles,cottageLayout:cottageLayoutFromBuilding(state)});if(!result.ok)fail(result.code,result.message);
        const day=resourceDay(calendar),cost=TREE_TYPES[command.kind].woodCost;
        const seedKey=command.kind==='shade'?'shadeSeed':'blossomSeed';
        if(state.materials.wood<cost&&!(treeCommand&&state.treeInventory[seedKey]>0))fail('INSUFFICIENT_MATERIALS','材料不足。');
        if((state.trees?.length??0)>=1000||state.nextId>=999999999)fail('OBJECT_LIMIT','树木数量已达上限。');
        const planted={id:'tree-'+state.nextId++,kind:command.kind,tileId:command.tileId,plantedDay:day};
        if(treeCommand){if(state.treeInventory[seedKey]>0)state.treeInventory[seedKey]--;else state.materials.wood-=cost;state.trees.push(createPlayerTreeState(planted,calendar));state.treeProgress.lastOutcome={action:'plant',outcomes:[{id:planted.id,removed:false,falling:false,drops:[],effects:[]}]};}
        else{state.materials.wood-=cost;(state.trees??=[]).push(planted);}
      }else if(command.type==='removeTree'){
        if(!exact(command,['type','id'])||typeof command.id!=='string'||!/^tree-[1-9]\d{0,8}$/.test(command.id))fail('INVALID_COMMAND','树木参数无效。');
        const i=(state.trees??[]).findIndex(t=>t.id===command.id);if(i<0)fail('NOT_FOUND','树木不存在。');
        const cost=TREE_TYPES[state.trees[i].kind].woodCost;if(state.materials.wood>Number.MAX_SAFE_INTEGER-cost)fail('MATERIAL_LIMIT','材料数量已达上限。');
        delete state.resourceReadyDays[state.trees[i].id];state.trees.splice(i,1);state.materials.wood+=cost;
      }else if(command.type==='gatherTree'){
        if(!exact(command,['type','id'])||typeof command.id!=='string')fail('INVALID_COMMAND','树木参数无效。');
        if(!integer(expectedRevision)||expectedRevision!==state.revision)fail('REVISION_CONFLICT','请先重新读取建造存档。');
        const tree=(state.trees??[]).find(t=>t.id===command.id);if(!tree)fail('NOT_FOUND','树木不存在。');
        const tile=tileFromId(tree.tileId),day=resourceDay(calendar);
        if(!playerPosition||!Number.isFinite(playerPosition.x)||!Number.isFinite(playerPosition.y)||Math.hypot(playerPosition.x-tile.x,playerPosition.y-tile.y)>=95)fail('TOO_FAR','请先走近树木。');
        if(treeGrowthStage(tree,day)!=='mature')fail('NOT_MATURE','树木长成后才能拾取落枝。');
        if(day<state.resourceLastDay)fail('DAY_ROLLBACK','游戏日期早于上次采集日期，无法采集。');
        if(day<(state.resourceReadyDays[tree.id]??0))fail('RESOURCE_RESTING','落枝还在恢复，请过几天再来。');
        if(state.materials.wood>Number.MAX_SAFE_INTEGER-2)fail('MATERIAL_LIMIT','材料数量已达上限。');
        state.materials.wood+=2;state.resourceReadyDays[tree.id]=day+3;state.resourceLastDay=day;
      }else if(command.type==='removeOriginalTree'){
        if(!exact(command,['type','id'])||typeof command.id!=='string')fail('INVALID_COMMAND','树木参数无效。');
        if(!integer(expectedRevision)||expectedRevision!==state.revision)fail('REVISION_CONFLICT','请先重新读取建造存档。');
        const tree=ORIGINAL_FARM_TREES.find(t=>t.id===command.id);
        if(!tree)fail('NOT_FOUND','树木不存在。');
        if(!playerPosition||!Number.isFinite(playerPosition.x)||!Number.isFinite(playerPosition.y)||Math.hypot(playerPosition.x-tree.x,playerPosition.y-tree.y)>100)fail('TOO_FAR','请先走近树木。');
        let next;try{next=removeOriginalTree(state.originalTrees,tree.id);}catch{fail('NOT_FOUND','树木已经移除。');}
        const wood=3;if(state.materials.wood>Number.MAX_SAFE_INTEGER-wood)fail('MATERIAL_LIMIT','材料数量已达上限。');
        state.originalTrees=next;state.trees??=[];state.materials.wood+=wood;
      }else if(command.type==='gather'){
        if(!exact(command,['type','nodeId'])||typeof command.nodeId!=='string'||!Object.hasOwn(RESOURCE_NODES,command.nodeId))fail('INVALID_COMMAND','采集点不存在。');
        const node=RESOURCE_NODES[command.nodeId],day=resourceDay(calendar);
        if(node.kind==='wood'&&!activeOriginalTreeResourceNodes(state.originalTrees).includes(command.nodeId))fail('NOT_FOUND','采集点已经移除。');
        if(!playerPosition||!Number.isFinite(playerPosition.x)||!Number.isFinite(playerPosition.y)||Math.hypot(playerPosition.x-node.x,playerPosition.y-node.y)>100)fail('TOO_FAR','请先走近采集点。');
        if(day<state.resourceLastDay)fail('DAY_ROLLBACK','游戏日期早于上次采集日期，无法采集。');
        if(day<(state.resourceReadyDays[command.nodeId]??0))fail('RESOURCE_RESTING','资源正在恢复，请过几天再来。');
        if(state.materials[node.kind]>Number.MAX_SAFE_INTEGER-node.amount)fail('MATERIAL_LIMIT','材料数量已达上限。');
        state.materials[node.kind]+=node.amount;
        state.resourceReadyDays[command.nodeId]=day+node.respawnDays;state.resourceLastDay=day;
      }else if(command.type==='place'){
        if(!(exact(command,['type','kind','tileId'])||exact(command,['type','kind','tileId','orientation']))||typeof command.kind!=='string'||!Object.hasOwn(BUILDINGS,command.kind)||!validFurnitureOrientation(command.kind,command.orientation))fail('INVALID_COMMAND','家具类型无效。');
        requirePlacement(command.tileId,command.kind,undefined,command.orientation);
        if(state.objects.length>=1000||state.nextId>=999999999)fail('OBJECT_LIMIT','家具数量已达上限。');
        state.materials=payBuildingData(placedBuildingData({kind:command.kind,tileId:command.tileId,orientation:command.orientation}),state.materials,'材料不足。');
        state.objects.push({id:`object-${state.nextId++}`,kind:command.kind,tileId:command.tileId,...(command.orientation==='side'?{orientation:'side'}:{})});
      }else if(command.type==='move'){
        if(!(exact(command,['type','id','tileId'])||exact(command,['type','id','tileId','orientation']))||!validId(command.id))fail('INVALID_COMMAND','家具参数无效。');
        const object=state.objects.find(o=>o.id===command.id);if(!object)fail('NOT_FOUND','家具不存在。');
        if(state.garden?.plants.some(p=>p.planterId===object.id))fail('PLANTER_OCCUPIED','花箱中还有花，请先明确清除花株。');
        const orientation=command.orientation??object.orientation;
        if(!validFurnitureOrientation(object.kind,orientation))fail('INVALID_COMMAND','家具方向无效。');
        requirePlacement(command.tileId,object.kind,object.id,orientation);object.tileId=command.tileId;
        if(orientation==='side')object.orientation='side';else delete object.orientation;
      }else if(command.type==='rotate'){
        if(!exact(command,['type','id'])||!validId(command.id))fail('INVALID_COMMAND','家具参数无效。');
        const object=state.objects.find(o=>o.id===command.id);if(!object)fail('NOT_FOUND','家具不存在。');
        if(state.garden?.plants.some(p=>p.planterId===object.id))fail('PLANTER_OCCUPIED','花箱中还有花，请先明确清除花株。');
        if(object.kind!=='bench')fail('INVALID_COMMAND','这个家具暂不支持旋转。');
        const orientation=object.orientation==='side'?'normal':'side';
        requirePlacement(object.tileId,object.kind,object.id,orientation);
        if(orientation==='side')object.orientation='side';else delete object.orientation;
      }else if(command.type==='remove'){
        if(!exact(command,['type','id'])||!validId(command.id))fail('INVALID_COMMAND','家具参数无效。');
        const i=state.objects.findIndex(o=>o.id===command.id);if(i<0)fail('NOT_FOUND','家具不存在。');
        const object=state.objects[i],cost=buildingMaterialCosts(placedBuildingData(object).BuildMaterials);
        if(state.garden?.plants.some(p=>p.planterId===object.id))fail('PLANTER_OCCUPIED','花箱中还有花，请先明确清除花株。');
        if(state.materials.wood>Number.MAX_SAFE_INTEGER-cost.wood||state.materials.stone>Number.MAX_SAFE_INTEGER-cost.stone)fail('MATERIAL_LIMIT','材料数量已达上限。');
        if(state.garden?.planterBeds.includes(object.id)){state.garden.planterBeds=state.garden.planterBeds.filter(id=>id!==object.id);if(state.garden.revision===Number.MAX_SAFE_INTEGER)fail('REVISION_LIMIT','花园版本已达上限。');state.garden.revision++;}
        state.objects.splice(i,1);
        state.materials.wood+=cost.wood;state.materials.stone+=cost.stone;
      }else fail('INVALID_COMMAND','未知建造操作。');
      if(command.type!=='moveCottage'){
        if(state.revision===Number.MAX_SAFE_INTEGER)fail('REVISION_LIMIT','建造存档版本已达上限。');
        state.revision++;
      }
      state.schemaVersion=state.schemaVersion>=6?state.schemaVersion:state.removedOriginalTiles!==undefined?5:state.originalTrees!==undefined?4:state.trees===undefined?2:3;validate(state);
      if(storage.getItem('couplefit-farm-calendar-v3')!==grassFarmRaw)fail('REVISION_CONFLICT','草场库存已变化，建筑未保存。');
      if(read()!==raw)fail('REVISION_CONFLICT','建造存档已更新，请重试。');
      if(checkedLegacyPathRaw!==undefined){let current;try{current=storage.getItem(PLAYER_PATHS_SAVE_KEY);}catch(cause){throw new BuildingError('STORAGE_READ','读取旧道路存档失败。',cause);}if(current!==checkedLegacyPathRaw)fail('REVISION_CONFLICT','道路存档已更新，请重试。');}
      try{storage.setItem(BUILDING_SAVE_KEY,JSON.stringify(state));}catch(cause){throw new BuildingError('STORAGE_WRITE','建造保存失败，操作未保存。',cause);}
      return clone(state);
    }
  });
}
