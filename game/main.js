import {getPetFlowerInterests} from './pet-flower-interests.mjs';
import {createWorldSignMoveControls} from './world-sign-move-controls.mjs';
import {hasPlaceableKit,PLACEABLE_KIT_COSTS} from './placeable-kit-costs.mjs';
import {createCameraZoomSetting,FARM_ZOOM,zoomToSlider,sliderToZoom} from './camera-zoom-setting.mjs';
import {createSourceNoticeHost} from './source-notice-host.mjs';
import {farmClockProjection} from './day-time-hud-host.mjs';
import {bindProjectBooleanOption,bindProjectOptionButton,bindProjectRangeOption} from './options-controls-host.mjs';
import {farmBroadcastForecast} from './tv-forecast-host.mjs';
import {createCrabPotView} from './crab-pot-view.mjs';
import {preloadCrabPotAssets,createCrabPotLayer} from './crab-pot-scene.mjs';
import {createWorldSignLayer} from './world-sign-scene.mjs';
import {preloadWorldSignAssets} from './world-sign-art.mjs';
import {createWorldSignView} from './world-sign-view.mjs';
import {worldSignPoints,worldSignObstacles} from './world-sign-geometry.mjs';
import {createStorageChestLayer} from './storage-chest-scene.mjs';
import {createWorkbenchView} from './workbench-view.mjs';
import {getWorkbenchMaterialView} from './workbench-host.mjs';
import {WORKBENCH_RECIPE_CATALOG,STORAGE_CHEST_KIT_ID} from './workbench-catalog.mjs';
import {KITCHEN_ATLAS_URL,KITCHEN_ATLAS_KEY,KITCHEN_ART_FRAMES} from './cooperative-kitchen-art.mjs';
import {createStorageChestLedger} from './storage-chest-host.mjs';
import {createItemInstanceBank} from './item-instance-bank.mjs';
import {createStorageChestView} from './storage-chest-view.mjs';
import {storageChestPoints,storageChestObstacles} from './storage-chest-geometry.mjs';
import chestAtlasUrl from '../assets/2d/storage/oak-chest-atlas-v1.png';
import {snapshotFarmMap,createFarmMapView} from './farm-map-view.mjs';
import './farm-map-view.css';
import {foodBuffView} from './food-buff-host.mjs';
import {mountQuestJournal} from './quest-journal-view.mjs';
import {createProjectItemRegistry} from './project-item-registry.mjs';
import {createProjectToolItemProvider} from './project-tool-item-provider.mjs';
import {createTools} from './tool-rules.mjs';
import {createSourceSoilInput} from './source-soil-input.mjs';
import {createSourceHoe} from './ported/tools/hoe.mjs';
import {createSourceWateringCan} from './ported/tools/watering-can.mjs';
import {soilToolTiles} from './ported/tools/charged-soil-tool.mjs';
import {createSourceSoilWorld,sourceSoilTileForPoint,sourceSoilFacing} from './source-soil-world.mjs';
import {createPondManagementTransactions} from './ported/fishing/pond-management-transactions.mjs';
import {projectPondPanel} from './ported/fishing/pond-panel-state.mjs';
import {createFishPondPanel} from './ported/fishing/pond-view.mjs';
import {createFarmPondCastWater} from './ported/fishing/farm-pond-cast-water.mjs';
import {bindFishingCastHold} from './ported/fishing/cast-hold-input.mjs';
import {preloadFishingCastSceneAssets,createFishingCastSceneLayer} from './ported/fishing/cast-scene-layer.mjs';
import {PUBLIC_POND_ROD,publicPondFixedTarget,resolvePublicPondCast,CAST_REFUSALS} from './public-pond-cast-host.mjs';
import './fishing-world-cast.css';
import {getWorkshopView} from './life-workshop.mjs';
import {giantCropOccupiedPlots,giantCropObstacles} from './giant-crop-host.mjs';
import {createGiantCropScene,giantCropPoint,giantCropApproachPoints} from './giant-crop-scene.mjs';
import {createGrassScene,ensureGrassTextures} from './grass-scene.mjs';
import {grassOccupiedPlots} from './grass-host.mjs';
import {GRASS_SHOP} from './grass-farm-bridge.mjs';
import {FRUIT_TREE_CATALOG,applyFruitTreeHostCommand,fruitTreeOccupiedPlots,fruitTreeObstacles} from './fruit-tree-host.mjs';
import {playerTreeRenderPlan,playerTreeObstacles} from './tree-growth-host.mjs';
import {FENCE_CATALOG,FENCE_GATE_ITEM_ID,fenceOccupiedPlots} from './fence-host.mjs';
import {occupiedIndoorPotFurnitureIds as occupiedPotFurniture} from './indoor-pot-host.mjs';
import {fenceObstacles,fenceDrawSum,FENCE_GATE_CONNECTIONS} from './ported/terrain/fence.mjs';
import {createFenceScene} from './fence-scene.mjs';
import {DEFAULT_RESOURCE_CLUMP_SEEDS,initializeResourceClumpLedger,resourceClumpObstacles,resourceClumpOccupiedPlots} from './resource-clump-host.mjs';
import {createResourceClumpScene,resourceClumpPoint,resourceClumpTargetId,resourceClumpApproachPoints} from './resource-clump-scene.mjs';
import {currentCropData} from './ported/farming/current-crop-adapter.mjs';
import {soilNeedsWatering} from './ported/farming/soil-water.mjs';
import {previewCottagePlacement} from './cottage-placement.mjs';
import {COTTAGE_LAYOUT} from './cottage-layout.mjs';
import {cottageLayoutFromBuilding} from './cottage-building-transition.mjs';
import {getIslandEvents, ISLAND_EVENTS, EVENT_CHOICES} from './island-events.mjs';
import Phaser from 'phaser';
import {createBodyProfiles,calculateBMI,shapeFromBMI,BODY_PROFILES_KEY} from './body-profile.mjs';
import {createWeightLinks,readLatestLocalWeight,WEIGHT_LINKS_KEY} from './health-weight-link.mjs';
import {openBodyProfileDialog} from './body-profile-dialog.mjs';
import {createCompanionFollow} from './companion-follow.mjs';
import {createCharacterMotion, playWalkDirection, steerManualVelocity, navigationApproachSpeed, strideTimeScale} from './character-motion.mjs';
import {createFurnitureNavigation,furnitureOverlapsActor,furnitureObstacles} from './furniture-collision.mjs';
import {createUnifiedSoilStores} from './unified-soil.mjs';
import {createFarmTerrainStore,FARM_TERRAIN_SAVE_KEY} from './farm-terrain.mjs';
import {createLegacySoilStore,LEGACY_SOIL_SAVE_KEY} from './legacy-soil.mjs';
import {plotOverlapsFurniture} from './farm-furniture-geometry.mjs';
import {previewBuildPlacement} from './build-preview.mjs';
import {createBuildingStore,BUILDINGS,BUILDING_SAVE_KEY,RESOURCE_NODES,resourceDay,prepareBuildingSnapshotForCottage,MAIN_COTTAGE_HOME_ID} from './building-store.mjs';
import {tileAt,tileFromId,canTill,FARM_CELL} from './farm-geometry.mjs';
import {createPlayerPathStore,PLAYER_PATHS_SAVE_KEY,pathOccupiesRect,checkPathPlacement} from './player-paths.mjs';
import {createPlayerPathRenderer} from './player-path-renderer.mjs';
import {createOriginalPathRenderer} from './original-path-renderer.mjs';
import {createOutdoorMaterials} from './outdoor-materials.mjs';
import {createOutdoorLife} from './outdoor-life.mjs';
import {createWorldCameraGestures} from './world-camera-gestures.mjs';
import {treeObstacles,treeGrowthStage,TREE_TYPES,checkTreePlacement} from './tree-planting.mjs';
import {ORIGINAL_FARM_TREES, visibleOriginalTrees, activeOriginalTreeResourceNodes, readOriginalTreeState} from './fixed-tree-layout.mjs';
import {PLANNED_FARM_BOUNDS} from './world-expansion.mjs';
import {soilEdgeTopology} from './terrain-soil-edges.mjs';
import {CROPS,OVERWORLD_SAVE_KEY} from './overworld-systems.mjs';
import {CALENDAR_SAVE_KEY} from './calendar.mjs';
import {createDayClock,advanceDayClock,formatDayClock,DAY_CLOCK_KEY} from './day-clock.mjs';
import {cropPresentation} from './crop-presentation.mjs';
import {createSourceSeasonAtmosphere,createSourceLanternLayer} from './source-weather-scene.mjs';
import {weatherForDay,nextWeather} from './weather.mjs';
import {createFarmCalendarStore,FARM_CALENDAR_SAVE_KEY,LEGACY_FARM_CALENDAR_SAVE_KEY,COOKING_RECIPES,harvestYield} from './farm-calendar-store.mjs';
import {withFarmWriteLock} from './farm-write-lock.mjs';
import {createKitchenView} from './kitchen-view.mjs';
import {openPetRoom} from './pet-room.mjs';
import {openInteriorWorld} from './interior-scene.mjs';
import {getKitchenOccupiedFurnitureIds} from './cooperative-kitchen.mjs';
import {DEFAULT_HOUSE_DESIGN} from './house-design.mjs';
import {openHouseConstruction} from './house-construction-controls.mjs';
import {houseExteriorTexture} from './house-exterior-renderer.mjs';
import {GARDEN_SPECIES,GARDEN_SEED_SOURCE,createGarden,applyGardenCommand,gardenPlantPresentation,gardenOccupiedPlots,gardenReservedPlots} from './garden-rules.mjs';
import {createGardenView} from './garden-view.mjs';
import {createGardenIcon} from './garden-art.mjs';
import {createContextActions} from './context-actions.mjs';
import {preloadGardenAssets,createGardenLayer} from './garden-scene-layer.mjs';
import {createInteriorLayout} from './interior-layout.mjs';
import {createCottageDoorway} from './cottage-doorway.mjs';
import {createCottageDoorAnimation,cottageDoorBounds} from './cottage-door-animation.mjs';
import {createLocalHealthCatView} from './local-health-cat.mjs';
import {createInventoryView} from './inventory-view.mjs';
import {FISH,FISHING_SAVE_KEY,FISHING_SAVE_V2_KEY} from './fishing-store.mjs';
import {createFarmFishingStore,readFarmFishery,readFishFacility,FISH_PRODUCE_CATALOG,canAddProduce,fisherySnapshot,pondHabitatFor,POND_HABITAT_CONFIG,POND_REQUEST_CATALOG} from './fish-facility-host.mjs';
import {fishPondSceneViews,fishPondApproachPoints} from './fish-facility-scene.mjs';
import {preloadFishPondSceneAssets,createFishPondSceneLayer} from './ported/fishing/fish-pond-scene-layer.mjs';
import {createAquacultureCommands} from './ported/fishing/aquaculture-commands.mjs';
import {mountFishFacilityPanel} from './ported/fishing/facility-panel-mount.mjs';
import {pondProductionView} from './ported/fishing/pond-production.mjs';
import {exportLocalFarm} from './farm-export.mjs';
import {createFishingView} from './fishing-view.mjs';
import {createFishingAttempt} from './fishing-attempt.mjs';
import {createAnimalView} from './animal-view.mjs';
import {EXPLORATION_ITEMS, EXPLORATION_NODES} from './exploration-rules.mjs';
import {REGION_LAYOUTS} from './region-layout.mjs';
import {createExplorationView} from './exploration-view.mjs';
import {createIslandAlbum,ISLAND_ALBUM_LIMIT,ISLAND_ALBUM_BACKUP_MAX_BYTES} from './island-album.mjs';
import {createIslandMemories} from './island-memories.mjs';
import './fishing-view.css';
import './inventory-view.css';
import './exploration-view.css';
import './animal-view.css';
import catUrl from '../assets/2d/silver-cat.png';
import catSheetUrl from '../assets/2d/silver-cat-blink.webp';
import cottageUrl from '../assets/2d/cottage.webp';
import winterCottageUrl from '../assets/2d/cottage-winter.webp';
import pondUrl from '../assets/2d/farm-pond.webp';
import winterPondUrl from '../assets/2d/farm-pond-winter.webp';
import treeUrl from '../assets/2d/cherry-tree.webp';
import autumnTreeUrl from '../assets/2d/tree-autumn.webp';
import summerTreeUrl from '../assets/2d/tree-summer.webp';
import winterTreeUrl from '../assets/2d/tree-winter.webp';
import maleUrl from '../assets/2d/avatar-male.webp';
import maleIdleBackUrl from '../assets/2d/avatar-male-idle-back.webp';
import maleIdleSideUrl from '../assets/2d/avatar-male-idle-side.webp';
import maleHoeUrl from '../assets/2d/avatar-male-hoe.webp';
import malePlantUrl from '../assets/2d/avatar-male-plant.webp';
import maleWaterUrl from '../assets/2d/avatar-male-water-v2.webp';
import maleHarvestUrl from '../assets/2d/avatar-male-harvest.webp';
import maleBuildUrl from '../assets/2d/avatar-male-build.webp';
import maleAdjustUrl from '../assets/2d/avatar-male-adjust.webp';
import maleWalkUrl from '../assets/2d/avatar-male-walk.webp';
import maleWalkBackUrl from '../assets/2d/avatar-male-walk-back.webp';
import maleWalkFrontUrl from '../assets/2d/avatar-male-walk-front.webp';
import femaleUrl from '../assets/2d/avatar-female.webp';
import femaleIdleBackUrl from '../assets/2d/avatar-female-idle-back.webp';
import femaleIdleSideUrl from '../assets/2d/avatar-female-idle-side.webp';
import femaleWalkUrl from '../assets/2d/avatar-female-walk.webp';
import femaleWalkBackUrl from '../assets/2d/avatar-female-walk-back.webp';
import femaleWalkFrontUrl from '../assets/2d/avatar-female-walk-front-v2.png';
import maleRigIdleUrl from '../assets/2d/avatar-male-rig-idle.png';
import maleRigInteractUrl from '../assets/2d/avatar-male-rig-interact-experiment.png';
import femaleRigIdleUrl from '../assets/2d/avatar-female-rig-idle.png';
import grassUrl from '../assets/2d/grass.webp';
import autumnGrassUrl from '../assets/2d/grass-autumn.webp';
import summerGrassUrl from '../assets/2d/grass-summer.webp';
import winterGrassUrl from '../assets/2d/grass-winter.webp';
import cobbleUrl from '../assets/2d/cobble.webp';
import soilUrl from '../assets/2d/soil.webp';
import thirstyUrl from '../assets/2d/crop-thirsty.png';
import readyUrl from '../assets/2d/crop-ready.png';
import strawberryUrl from '../assets/2d/strawberry.webp';
import carrotUrl from '../assets/2d/carrot.webp';
import pumpkinUrl from '../assets/2d/pumpkin.webp';
import seedlingUrl from '../assets/2d/seedling.webp';
import carrotYoungUrl from '../assets/2d/carrot-young.webp';
import strawberryYoungUrl from '../assets/2d/strawberry-young.webp';
import pumpkinYoungUrl from '../assets/2d/pumpkin-young.webp';
import benchUrl from '../assets/2d/garden-bench.webp';
import benchSideUrl from '../assets/2d/garden-bench-side.webp';
import stoneUrl from '../assets/2d/resource-stones.webp';
import lanternUrl from '../assets/2d/garden-lantern.webp';
import planterUrl from '../assets/2d/garden-planter.webp';

// Direct visits to the built game should install the same root-scoped offline
// shell as the health entry. Development runs keep Vite's normal network flow.
if(import.meta.env.PROD && 'serviceWorker' in navigator)
 navigator.serviceWorker.register(new URL('../sw.js',location.href)).catch(()=>{});

const cameraZoomSetting=createCameraZoomSetting(localStorage);
const $=id=>document.getElementById(id), bodyProfiles=createBodyProfiles(), weightLinks=createWeightLinks(), store=createFarmCalendarStore({supportsCooperativeKitchen:true,supportsCropLifecycle:true,supportsUnifiedSoil:true,supportsIndoorPots:true,supportsGrass:true,supportsGiantCrops:true,supportsFarmAnimalLifecycle:true,supportsAnimalHarvestTools:true,supportsAnimalBreeding:true,supportsFishery:true,supportsSourceSoilTools:true,supportsItemInstances:true,supportsQuestJournal:true,supportsIslandOrders:true,supportsQuestDeliveryBasket:true,supportsFoodBuffs:true,supportsStorageChests:true,supportsWorldSigns:true,supportsCrabPots:true}), soilStores=createUnifiedSoilStores({store,onCommit:next=>{save=next}}), terrainStore=soilStores.terrain, legacySoilStore=soilStores.legacy, buildingStore=createBuildingStore({supportsCottageLayout:true,supportsInteriorLayout:true,supportsInteriorDecorations:true,supportsKitchenStations:true,supportsHouseDesign:true,supportsGarden:true,supportsResourceClumps:true,supportsFences:true,supportsTreeLifecycle:true,supportsFruitTrees:true,supportsGrassFacilities:true,supportsFishFacilities:true,supportsWorkbench:true,resourceClumpSeeds:DEFAULT_RESOURCE_CLUMP_SEEDS}), pathStore=createPlayerPathStore();
const fishPondOption=document.createElement('option');fishPondOption.value='fish_pond';fishPondOption.textContent='养殖塘 · 木4 石8';$('build-kind').append(fishPondOption);
let selectedPondCastTarget=null;
let pendingGardenAction=null,houseConstruction=null,gardenSeedKind=null,selectedTool='hand';
let profiles=null, profileEditorOpen=false, save, terrain, legacySoil, buildings, paths, world, target=null, destination=null, route=[], currentCrop='carrot', room=null, selectedPlot=null, pendingFarmAction=null, pendingFarmWrite=null, movingFurniture=null, pendingExploration=null, localStateUnavailable=false, farmBatchMode=false, cottagePreview=false;
const sourceNotice=createSourceNoticeHost($('notice'),{getFallback:()=>localStateUnavailable?'本机存档无法读取，已暂停修改，请检查后重试。':'',reducedMotion:()=>window.matchMedia('(prefers-reduced-motion: reduce)').matches});
let activeFoodEffect=null;
function renderFoodEffect(){activeFoodEffect=foodBuffView(save.foodBuffs);const badge=$('food-effect-status');badge.hidden=!activeFoodEffect;badge.textContent=activeFoodEffect?.label??'';badge.title=activeFoodEffect?`${activeFoodEffect.name} · ${activeFoodEffect.description}`:'';}
const ACTOR_NAV_RADIUS=20;
const cottageDoorway=createCottageDoorway();
function currentCottage(){return cottageLayoutFromBuilding(buildings)}
function worldBlockers(){const b=currentCottage().blocker;return [[b.x,b.y,b.width,b.height],[1480,475,380,165]]}
function cancelNavigation(){pendingGardenAction=null;target=null;destination=null;route=[];pendingFarmAction=null;pendingExploration=null}
function interruptWorkForMovement(){contextActions?.close();const interrupted=Boolean(pendingFarmAction||world?.actionSprite||pendingFarmWrite&&!pendingFarmWrite.cancelled);if(pendingFarmWrite)pendingFarmWrite.cancelled=true;if(world?.actionSprite)world.stopFarmAction();cancelNavigation();if(interrupted)toast('已取消操作，没有消耗物品。');}
function pathWithClearanceExit(nav,start,end){const direct=nav.findPath(start,end);if(direct||nav.isWalkable(start))return direct;const exit=nav.findClearanceExit(start),onward=exit&&nav.findPath(exit,end);return onward?[exit,...onward]:null}
function navigateTo(point){if(!world?.navigator||!world.player?.body)return false;const body=world.player.body,offset={x:body.center.x-world.player.x,y:body.center.y-world.player.y};const start={x:body.center.x,y:body.center.y},end={x:point.x+offset.x,y:point.y+offset.y};const path=pathWithClearanceExit(world.navigator,start,end);if(!path){cancelNavigation();toast('那里暂时无法到达，请换个位置试试。');return false}destination={...point};route=path.map(p=>({x:p.x-offset.x,y:p.y-offset.y}));target=route.shift()||null;world.blockedFor=0;return true}
try{save=store.load();terrain=terrainStore.load();legacySoil=legacySoilStore.load();buildings=buildingStore.load();paths=pathStore.load()}catch(e){$('notice').textContent=e.message;throw e}
// The clock is bound to the farm date but saved separately from farm mutations:
// frequent clock checkpoints must not invalidate an in-flight inventory write.
const clockDate=calendar=>`${calendar.year}:${calendar.season}:${calendar.day}`;
let dayClock=createDayClock(),clockDay=clockDate(save.calendar),clockDirty=false,clockCheckpoint=0,clockDisplay='';
function readClock(){
 try{const raw=localStorage.getItem(DAY_CLOCK_KEY);if(!raw)return null;const data=JSON.parse(raw);if(!data||typeof data.date!=='string')return null;formatDayClock(data.clock);return data}catch{return null}
}
function loadClockForDate(){const date=clockDate(save.calendar);if(date===clockDay)return;clockDay=date;const stored=readClock();dayClock=stored?.date===date?stored.clock:createDayClock();clockDirty=false;clockDisplay=''}
{const stored=readClock();if(stored?.date===clockDay)dayClock=stored.clock}
function renderClock(){const clock=farmClockProjection(save.calendar,dayClock),label=`${SEASON_NAMES[save.calendar.season]} · ${clock.dateText} ${clock.timeText}`;if(label!==clockDisplay){$('game-date').textContent=label;clockDisplay=label}}
function checkpointClock(){
 if(!clockDirty||localStateUnavailable)return;
 try{
  // A different tab may already have advanced the farm day. Never resurrect an
  // old day's clock or overwrite a later value from another tab.
  if(clockDate(store.load().calendar)!==clockDay)return;
  const stored=readClock();if(stored?.date===clockDay&&stored.clock.minute>dayClock.minute)dayClock=stored.clock;
  localStorage.setItem(DAY_CLOCK_KEY,JSON.stringify({date:clockDay,clock:dayClock}));clockDirty=false;
 }catch{ /* Keep the in-memory time; retry at the next checkpoint. */ }
}
function tickClock(delta){
 loadClockForDate();
 const active=!document.hidden&&document.hasFocus()&&!room&&!profileEditorOpen&&!$('dialog').open&&!localStateUnavailable;
 const previous=dayClock.minute;dayClock=advanceDayClock(dayClock,{deltaMs:Math.max(0,delta),active});
 if(dayClock.minute!==previous)clockDirty=true;
 clockCheckpoint+=Math.min(Math.max(delta,0),100);
 if(clockCheckpoint>=5000){checkpointClock();clockCheckpoint=0}
 renderClock();
}
window.addEventListener('pagehide',checkpointClock);
window.addEventListener('blur',checkpointClock);
document.addEventListener('visibilitychange',()=>{if(document.hidden)checkpointClock()});

let profileReadSequence=0;
async function reloadBodyProfiles(){
 const sequence=++profileReadSequence;let base,links;
 try{base=bodyProfiles.load();links=weightLinks.load();if(links.self==='manual'&&links.partner==='manual')profiles=base}catch(e){profiles=null;toast(e.message);return}
 try{
  const resolved=await Promise.all(['self','partner'].map(async role=>{
   if(links[role]==='manual')return base[role];
   const latest=await readLatestLocalWeight(links[role]);const weightKg=latest?.weightKg??null;
   return {...base[role],weightKg,bmi:calculateBMI({heightCm:base[role].heightCm,weightKg})};
  }));
  if(sequence===profileReadSequence)profiles={schemaVersion:1,self:resolved[0],partner:resolved[1]};
 }catch(e){if(sequence===profileReadSequence){profiles=null;toast(e.message)}}
}
reloadBodyProfiles();
window.addEventListener('storage',e=>{if(e.key===BODY_PROFILES_KEY||e.key===WEIGHT_LINKS_KEY||e.key===null)reloadBodyProfiles()});
window.addEventListener('focus',()=>reloadBodyProfiles());
if(typeof BroadcastChannel==='function'){const channel=new BroadcastChannel('couplefit-local-health-changes');channel.onmessage=e=>{if(e.data==='records-changed')reloadBodyProfiles()}}
function farmStances(plot){return [{x:plot.x-58,y:plot.y},{x:plot.x+58,y:plot.y}]}
function isAtFarmStance(plot){return world.navigator.isWalkable(world.player.body.center)&&farmStances(plot).some(point=>Math.hypot(point.x-world.player.x,point.y-world.player.y)<16)}
function approachPlot(plot){
 // The available frames face sideways; stand beside the plot so the tool reaches it.
 const points=farmStances(plot);
 points.sort((a,b)=>Math.hypot(a.x-world.player.x,a.y-world.player.y)-Math.hypot(b.x-world.player.x,b.y-world.player.y));
 const body=world.player.body,offset={x:body.center.x-world.player.x,y:body.center.y-world.player.y},start={x:body.center.x,y:body.center.y};
 for(const point of points){const path=pathWithClearanceExit(world.navigator,start,{x:point.x+offset.x,y:point.y+offset.y});if(path){destination=point;route=path.map(p=>({x:p.x-offset.x,y:p.y-offset.y}));target=route.shift()||null;world.blockedFor=0;return true}}
 cancelNavigation();toast('这块土地暂时无法到达，请换个位置试试。');return false
}
function toast(message){sourceNotice.show(message)}
// Keep the main HUD compact while preserving the existing action handlers.
const hudGroups=[...document.querySelectorAll('.hud-group')];
for(const group of hudGroups){
 group.addEventListener('toggle',()=>{if(group.open)for(const other of hudGroups)if(other!==group&&!other.contains(group)&&!group.contains(other))other.open=false});
 group.addEventListener('click',event=>{if(event.target.closest('.hud-panel button'))group.open=false});
}
document.addEventListener('pointerdown',event=>{for(const group of hudGroups)if(group.open&&!group.contains(event.target))group.open=false});
document.addEventListener('keydown',event=>{if(event.key!=='Escape')return;const open=hudGroups.find(group=>group.open);if(open){open.open=false;open.querySelector('summary')?.focus();event.preventDefault()}});
// Leave the initial hint visible briefly, then clear the center of the scene.
if($('notice').textContent==='点击草地选择，走近后锄地种植。')sourceNotice.show($('notice').textContent);
const SEASON_NAMES={spring:'春',summer:'夏',autumn:'秋',winter:'冬'};
function sync(){ renderFoodEffect();world?.storageChestLayer?.sync(save.storageChests??{chests:[]});world?.worldSignLayer?.sync(save.worldSigns);world?.crabPotLayer?.sync(save.crabPots);const chestLayout=JSON.stringify([save.storageChests?.chests.map(c=>[c.id,c.tileId])??[],save.worldSigns?.signs.map(c=>[c.id,c.tileId])??[]]);if(world?.player&&chestLayout!==world.lastStorageChestLayout){world.lastStorageChestLayout=chestLayout;world.refreshFurnitureCollision();}const questReady=Object.values(save.questJournal?.entries??{}).filter(q=>q.accepted&&q.remaining===0&&!q.claimed).length;$('quest-journal').textContent=questReady?`委托手记 · ${questReady}`:'委托手记';loadClockForDate();renderClock();for(const option of $('crop').options){const def=CROPS[option.value];if(def)option.textContent=`${def.name}种子 ×${save.inventory[def.seed]} · 需浇水 ${def.waters} 天${def.bonusSeasons.includes(save.calendar.season)?' · 当季丰收':''}${def.regrowDays?' · 可再生':''}`} $('game-weather').textContent=weatherForDay(save.calendar)==='rain'?'小雨 · 作物已浇水':'慢慢走，慢慢生活'; $('status').textContent=`亲密 ${save.pet.affection} · 陪伴 ${save.pet.interactions} 次`; world?.drawPlots();world?.drawPlayerPaths();world?.drawTrees();world?.drawBuildings();world?.drawGarden();world?.drawResources();world?.drawResourceClumps();world?.grassLayer?.sync();refreshGiantCropScene();refreshFishPonds();refreshGrassSupplies();updateHotbar();updateGatherInfo();refreshBuildPreview();if(buildings){$('build-materials').textContent=`木材 ${buildings.materials.wood} · 石材 ${buildings.materials.stone}`;if($('fence-inventory'))$('fence-inventory').textContent=`收回的木栏 ${buildings.fences?.inventory.woodFence??0} · 门件 ${buildings.fences?.inventory.gateKit??0}（摆放优先使用）`;}updatePlotInfo() }
const legacyPlots=Array.from({length:12},(_,i)=>({id:`field-${i+1}`,x:410+(i%4)*64,y:720+Math.floor(i/4)*58}));
function fencePoint(entity){return {id:`fence:${entity.id}`,x:(entity.col+.5)*FARM_CELL,y:(entity.row+.5)*FARM_CELL};}
function plotById(id){if(id?.startsWith('giant-crop:')){const e=save.giantCrops?.entities.find(e=>`giant-crop:${e.id}`===id);return e?giantCropPoint(e):null;}if(id?.startsWith('fence:')){const f=buildings.fences?.entities.find(f=>`fence:${f.id}`===id);return f?fencePoint(f):null;}if(id?.startsWith('resource-clump:')){const e=effectiveResourceClumpLedger()?.entities.find(e=>!e.destroyed&&resourceClumpTargetId(e.id)===id);return e?resourceClumpPoint(e):null;}if(id==='pond-fishing')return {id,x:1480,y:630};return id==='garden-seed-source'?{id,...GARDEN_SEED_SOURCE}:legacyPlots.find(p=>p.id===id)||tileFromId(id||'')}
function cropNeedsWatering(plot){const data=plot?currentCropData(plot.crop):null;return soilNeedsWatering({hasCrop:Boolean(plot),ready:Boolean(plot&&cropPresentation(plot).indicator==='ready'),regrows:Boolean(data&&data.RegrowDays>0),needsWater:data?.NeedsWatering??true})}
function soilIsWatered(id){return save.schemaVersion>=5?save.soil.watered.includes(id):Boolean(save.plots[id]?.wateredToday)}
function soilExists(id){return terrain.tiles.includes(id)||legacySoil.plots.includes(id)||Boolean(save.plots[id])}
function baseFarmOccupiedPlots(){const ids=new Set([...terrain.tiles,...legacySoil.plots,...Object.keys(save.plots)]);return [...ids].map(plotById).filter(Boolean).concat(gardenOccupiedPlots(buildings?.garden),gardenReservedPlots(),fenceOccupiedPlots(buildings?.fences),giantCropOccupiedPlots(save?.giantCrops),grassOccupiedPlots(save?.grass?.ledger).map(p=>({...p,id:`tile-${Math.floor(p.x/FARM_CELL)}-${Math.floor(p.y/FARM_CELL)}`,grassId:p.id})),fruitTreeOccupiedPlots(buildings?.fruitTrees).map(p=>({...p,id:`tile-${Math.floor(p.x/FARM_CELL)}-${Math.floor(p.y/FARM_CELL)}`,fruitTreeId:p.id})));}
let pendingClumpCacheKey=null,pendingClumpCache;
function effectiveResourceClumpLedger(){if(buildings?.resourceClumps)return buildings.resourceClumps;if(!buildings||!save||!terrain||!legacySoil||!paths)return undefined;const key=JSON.stringify([buildings.revision,save.revision,terrain.revision,legacySoil.revision,paths.revision]);if(key!==pendingClumpCacheKey){pendingClumpCacheKey=key;try{pendingClumpCache=initializeResourceClumpLedger(DEFAULT_RESOURCE_CLUMP_SEEDS,{buildings:prepareBuildingSnapshotForCottage(buildings),cottageLayout:currentCottage(),occupiedPlots:baseFarmOccupiedPlots(),roadTiles:paths.tiles.map(t=>t.tileId)});}catch{pendingClumpCache=undefined;}}return pendingClumpCache;}
function allPlots(){return baseFarmOccupiedPlots().concat(resourceClumpOccupiedPlots(effectiveResourceClumpLedger()),storageChestPoints(save.storageChests),worldSignPoints(save.worldSigns));}
let targetContext=null,sourceSoilInputs=[];
function clearSourceSoilInputs(){for(const input of sourceSoilInputs)input.destroy();sourceSoilInputs=[];}
const contextActionsBase=createContextActions({onAction:id=>{
 const context=targetContext;if(!context||selectedPlot!==context.target||context.generation!==modalWriteGeneration||room||profileEditorOpen||$('dialog').open||localStateUnavailable)throw Error('目标已变化，请重新选择。');
 const run=context.actions.get(id);if(!run)throw Error('这个目标没有该操作。');contextActions.close();return run();
}});
const contextActions={show:view=>{clearSourceSoilInputs();return contextActionsBase.show(view)},close:()=>{clearSourceSoilInputs();contextActionsBase.close()},destroy:()=>{clearSourceSoilInputs();contextActionsBase.destroy()}};
const sourceContextObserver=new MutationObserver(()=>{if($('context-actions')?.hidden)clearSourceSoilInputs();});
sourceContextObserver.observe($('context-actions'),{attributes:true,attributeFilter:['hidden']});
function tickPendingGarden(){
 const pending=pendingGardenAction;if(!pending)return;const p=plotById(pending.place);
 if(!p||room||profileEditorOpen||$('dialog').open||document.hidden||selectedPlot!==pending.place||pending.generation!==modalWriteGeneration||pending.revision!==buildings.revision){pendingGardenAction=null;return;}
 if(!world?.actionSprite&&Math.hypot(world.player.x-p.x,world.player.y-p.y)<=95){pendingGardenAction=null;performGardenAction(pending.command);}
}
function showTargetActions(p,point){
 if(!p||room||profileEditorOpen||$('dialog').open||localStateUnavailable){contextActions.close();return;}
 const choices=[],runs=new Map(),near=Math.hypot(world.player.x-p.x,world.player.y-p.y)<=100;
 const add=(id,label,run,{detail,icon,disabled=false}={})=>{choices.push({id,label,detail,icon,disabled});runs.set(id,run);};
 const toolIcon=id=>$(`${id}`)?.querySelector('.hud-art,svg')?.cloneNode(true);
 const plant=flowerAt(p),object=buildings.objects.find(o=>o.tileId===p.id),tree=buildings.trees?.find(t=>t.tileId===p.id),crop=save.plots[p.id],fruitTree=fruitTreeAt(p),grass=grassAt(p);
 const gardenChoice=(id,label,command,kind)=>{
  const result=applyGardenCommand(buildings.garden??createGarden(save.calendar),command,{calendar:save.calendar,playerPosition:{x:p.x,y:p.y},buildings,occupiedPlots:allPlots(),roadTiles:paths.tiles.map(t=>t.tileId),cottageLayout:currentCottage()});
  if(result.ok)add(id,label,()=>performGardenAction(command),{icon:kind?createGardenIcon(kind):undefined,detail:near?'': '走近后操作'});
 };
 let title='这片草地',description=near?'选择要进行的操作':'选择后会先走近目标';
 const worldSign=save.worldSigns?.signs.find(s=>s.tileId===p.id);
 const storageChest=save.storageChests?.chests.find(c=>c.tileId===p.id);
 const giant=save.giantCrops?.entities.find(e=>`giant-crop:${e.id}`===p.id);
 const fence=buildings.fences?.entities.find(f=>`fence:${f.id}`===p.id);
 const clump=effectiveResourceClumpLedger()?.entities.find(e=>!e.destroyed&&resourceClumpTargetId(e.id)===p.id);
 if(worldSign){title='庭院标牌';description='用持有物品标记田地或小路，原物品保留。';add('open-world-sign','更换标牌图案',()=>approachStoragePoint(p,()=>openWorldSign(worldSign.id)));add('move-world-sign','移动标牌',()=>approachStoragePoint(p,()=>world.signMoveControls.begin(worldSign.id)),{detail:'选择附近空地，图案保留，不消耗材料'});add('reclaim-world-sign','收回标牌',()=>approachStoragePoint(p,()=>performWorldSignAction({type:'reclaim',signId:worldSign.id})),{detail:'返还2份枯木，展示图案随标牌清除'});
 }else if(storageChest){title='橡木储物箱';description=`已用 ${storageChest.items.filter(Boolean).length}/36 格 · 品质与风味独立保留。`;add('open-storage-chest','打开储物箱',()=>approachStoragePoint(p,()=>openStorageChest(storageChest.id)));add('reclaim-storage-chest','收起空箱',()=>approachStoragePoint(p,()=>performStorageChestAction({type:'reclaim',chestId:storageChest.id})),{disabled:storageChest.items.some(Boolean),detail:'返还4份枯木，需先取空物品'});
 }else if(giant){title='巨型南瓜';description=`占地 ${giant.width}×${giant.height} · 坚固度 ${giant.health} · 用斧头逐次收获，原耕地保留。`;add('strike-giant-crop','用斧头收获',()=>strikeMapGiantCrop(giant.id),{detail:'破裂后产物进入现有南瓜背包'});
 }else if(fence){title=fence.isGate?'庭院木门':'木围栏';description=fence.isGate?(fence.gatePosition===88?'门已打开，可以穿行。':'门已关闭，点击打开。'):'相邻木栏会自动连接，可以用木材安装门。';
  if(fence.isGate)add('toggle-fence-gate',fence.gatePosition===88?'关上木门':'打开木门',()=>performFenceAction({type:'toggleGate',id:fence.id,open:fence.gatePosition!==88}),{detail:near?'':'走近后操作'});
  else if(FENCE_GATE_CONNECTIONS.includes(fenceDrawSum(fence,buildings.fences.entities,{gateItemId:FENCE_GATE_ITEM_ID})))add('install-fence-gate','安装木门',()=>performFenceAction({type:'installGate',id:fence.id}),{detail:'优先使用门件，否则消耗4木材'});
  if(fence.health<=1)add('repair-fence','修补围栏',()=>performFenceAction({type:'repair',id:fence.id}),{detail:'使用一件木围栏或2木材'});
  if(!$('build-controls').hidden)add('remove-fence','拆下围栏或木门',()=>performFenceAction({type:'remove',id:fence.id}),{detail:'完整材料以围栏或门件返入背包'});
 }else if(clump){title='天然矿石';description=`剩余坚固度 ${Math.max(0,clump.health)} · 用基础镐逐次开采，击碎后获得石材。`;add('strike-resource-clump','用镐开采',()=>strikeMapResourceClump(clump.id),{detail:near?'逐次挥动工具':'先走近矿石再开采'});
 }else if(p.id==='pond-fishing'){
  title='池畔钓鱼';description=selectedPondCastTarget?'水点已选好，走到南岸后长按抛竿，松手投向这里。':'在南岸抛竿，咬钩后提竿，再按住收线。';
  add('crab-pots','查看柳编鱼笼',()=>approachStoragePoint(p,openCrabPots),{detail:'材料制作、芦苇投饵、隔日捕获'});
  add('fish','坐在池边钓鱼',()=>{if(Math.hypot(world.player.x-p.x,world.player.y-p.y)<=105)$('fish').click();else if(approachPlot(p))pendingFarmAction={type:'fish',plotId:p.id};});
 }else if(p.id==='garden-seed-source'){
  title='野花采种地';description='采种不会移除花丛，每3个游戏日恢复。';
  for(const [kind,spec] of Object.entries(GARDEN_SPECIES))gardenChoice('gatherSeeds-'+kind,'采集'+spec.name+'花种',{type:'gatherSeeds',kind},kind);
 }else if(plant){
  title=GARDEN_SPECIES[plant.kind].name;const view=gardenPlantPresentation(plant,save.calendar);description=view.ready?'花已经盛开，剪花后仍会再开。':view.wateredToday?'今天水分充足，等待新的一天生长。':'这株花需要浇水。';
  gardenChoice(view.ready?'harvest-flower':'water-flower',view.ready?'剪下鲜花':'给花浇水',{type:view.ready?'harvest':'water',id:plant.id},plant.kind);
  add('clear-flower','移除这株花',()=>{if(window.confirm('移除这株花？花种不会返还，已收取的鲜花保留。'))performGardenAction({type:'clear',id:plant.id});},{detail:'清理位置，不返还花种'});
 }else if(crop){
  title=CROPS[crop.crop].name;if(crop.watered>=CROPS[crop.crop].waters)add('harvest','收获',()=>action('harvest'),{icon:toolIcon('harvest')});
  if(cropNeedsWatering(crop)&&!preflightCropAction('water',p,currentCrop))add('water','使用浇水壶',()=>action('water'),{icon:toolIcon('water')});else description=crop.watered>=CROPS[crop.crop].waters?'已经成熟，可以收获。':'今天已经浇过水，等待新的一天生长。';
 }else if(grass){title=grass.grassType===7?'蓝色牧草':'牧草丛';description=`剩余草株 ${grass.numberOfWeeds}/4 · 可以穿行；割尽后有机会收进真实饲草仓。`;add('cut-grass','用镰刀割草',()=>performGrassAction({type:'cut',id:grass.id}),{disabled:!save.grass?.scythe,detail:save.grass?.scythe?'':'在建造菜单草场用品购入镰刀'});for(const [id,a]of Object.entries(save.animalCare.state.animals))if(a.fedDay!==save.animalCare.state.day)add('graze-'+id,`让${a.name}过来吃草`,()=>{try{world.grassLayer.leadToGrass(id,grass.id);toast(`${a.name}正在走向草地。`);}catch(e){toast(e.message);}});
 }else if(object?.kind==='workbench'){title='制作工作台';description='可使用随身物品和周围8格储物箱里的材料。';add('open-workbench','开始制作',()=>approachStoragePoint(p,()=>openWorkbench(object.id)));
 }else if(object?.kind==='fish_pond'){title='养殖塘';description='同种鱼儿共同生活，繁育幼鱼，按游戏日期生产鱼卵。';add('manage-fish-pond','照料养殖塘',()=>openMapFishPond(object.id));
 }else if(object?.kind==='silo'){title='饲草仓';const stored=save.grass?.ledger.silos.find(v=>v.id===object.id)?.hay??0;description=`干草 ${stored}/20 · 只接收镰割获得的干草。`;add('withdraw-silo-hay','取出1份干草',()=>performGrassAction({type:'withdrawHay',siloId:object.id,count:1}),{disabled:stored<1});
 }else if(fruitTree){title=FRUIT_TREE_CATALOG[fruitTree.dataId].DisplayName;description=fruitTreeDescription(fruitTree);if(!fruitTree.falling){add('shake-fruit-tree','摇树收取果实',()=>performFruitTreeAction({type:'shake',id:fruitTree.id}));add('axe-fruit-tree',fruitTree.stump?'砍除果树桩':'使用斧头',()=>performFruitTreeAction({type:'tool',id:fruitTree.id,tool:'axe'}));}
 }else if(tree){title=TREE_TYPES[tree.kind].name;description=treeDescription(tree);const day=resourceDay(save.calendar);if(!tree.lifecycle?.falling){add('gatherTree','摇一摇树木',()=>editPlayerTree('gather'));add('axeTree',tree.lifecycle?.stump?'砍除树桩':'使用斧头',()=>editPlayerTree('remove'));}}
 else{
  if(object)title=BUILDINGS[object.kind].name;
  if(soilExists(p.id)&&!object){
   title=soilIsWatered(p.id)?'湿润的土地':'已开垦的土地';if(!soilIsWatered(p.id))add('water','先给土地浇水',()=>action('water'),{icon:toolIcon('water')});for(const [kind,spec] of Object.entries(CROPS))if(!preflightCropAction('plant',p,kind))add('plant-'+kind,'种'+spec.name,()=>{currentCrop=kind;$('crop').value=kind;action('plant',kind);},{detail:`持有种子 ${save.inventory[spec.seed]} 个`,icon:createGardenIcon('seedPacket')});
  }else{
   if(!object&&!soilExists(p.id)&&!preflightCropAction('till',p,currentCrop)){if((save.grass?.supplies.grassStarter??0)>0)add('plant-grass','种下牧草',()=>performGrassAction({type:'plant',tileId:p.id,grassType:1}));if((save.grass?.supplies.blueGrassStarter??0)>0)add('plant-blue-grass','种下蓝色牧草',()=>performGrassAction({type:'plant',tileId:p.id,grassType:7}));}
   if(!object&&!preflightCropAction('till',p,currentCrop))add('till','使用锄头开垦',()=>action('till'),{icon:toolIcon('till')});
   if(!object||object.kind==='planter')for(const [kind,spec] of Object.entries(GARDEN_SPECIES))if((buildings.garden?.inventory[spec.seed]??0)>0)gardenChoice('plant-'+kind,'栽种'+spec.name,{type:'plant',kind,...(object?{planterId:object.id}:{tileId:p.id})},kind);
  }
 }
 if(!worldSign&&!storageChest&&!crop&&!object&&!tree&&!fruitTree&&!grass&&!soilExists(p.id)&&canTill(p,buildings.originalTrees,buildings.removedOriginalTiles,currentCottage()))add('create-storage-chest','制作并摆放储物箱',()=>approachStoragePoint(p,()=>performStorageChestAction({type:'create',tileId:p.id}),{placing:true}),{detail:'优先使用储物箱套件，否则消耗4份枯木 · 36格',disabled:(save.exploration.inventory.driftwood??0)<4&&!save.itemInstances?.slots.some(item=>item?.qualifiedItemId===STORAGE_CHEST_KIT_ID)});
 if(!worldSign&&!storageChest&&!crop&&!object&&!tree&&!fruitTree&&!grass&&!soilExists(p.id)&&canTill(p,buildings.originalTrees,buildings.removedOriginalTiles,currentCottage()))add('create-world-sign',hasPlaceableKit(save.itemInstances,'world_sign')?'摆放庭院标牌':'制作庭院标牌',()=>approachStoragePoint(p,()=>performWorldSignAction({type:'create',tileId:p.id}),{placing:true}),{detail:hasPlaceableKit(save.itemInstances,'world_sign')?'使用背包中的标牌套件':`消耗${PLACEABLE_KIT_COSTS.world_sign.driftwood}份枯木，可展示持有物品图案`,disabled:(save.exploration.inventory.driftwood??0)<PLACEABLE_KIT_COSTS.world_sign.driftwood&&!hasPlaceableKit(save.itemInstances,'world_sign')});
 if(!choices.length)description+=' 暂时没有可用操作，可以在背包查看持有物品。';
 targetContext={target:p.id,generation:modalWriteGeneration,actions:runs};contextActions.show({title,description,actions:choices,point});bindSourceSoilContext(p);
}
function flowerAt(p){const object=buildings.objects.find(o=>o.tileId===p.id&&o.kind==='planter');return buildings.garden?.plants.find(f=>f.tileId===p.id||object&&f.planterId===object.id);}
function gardenIntent(p){
 if(p.id==='garden-seed-source')return {type:'gatherSeeds',kind:gardenSeedKind??'gazania'};
 const plant=flowerAt(p);if(plant){const view=gardenPlantPresentation(plant,save.calendar);return view.ready?{type:'harvest',id:plant.id}:view.wateredToday?null:{type:'water',id:plant.id};}
 if(gardenSeedKind){const planter=buildings.objects.find(o=>o.tileId===p.id&&o.kind==='planter');return {type:'plant',kind:gardenSeedKind,...(planter?{planterId:planter.id}:{tileId:p.id})};}return null;
}
const gardenCancel=document.createElement('button');gardenCancel.id='garden-cancel';gardenCancel.style.display='none';gardenCancel.hidden=true;gardenCancel.textContent='收起花种';$('quick-farm-action').insertAdjacentElement('afterend',gardenCancel);
gardenCancel.onclick=()=>{gardenSeedKind=null;gardenCancel.hidden=true;updatePlotInfo();};
const gardenClear=document.createElement('button');gardenClear.id='garden-clear';gardenClear.textContent='移除所选花株';gardenClear.hidden=true;$('tree-category').querySelector('.build-category-panel').append(gardenClear);
gardenClear.onclick=()=>{const p=plotById(selectedPlot),plant=p&&flowerAt(p);if(plant&&window.confirm('移除这株花？花种不会返还，已经剪下的鲜花会保留。'))performGardenAction({type:'clear',id:plant.id});};
function updateHotbar(){
 const seed=gardenSeedKind?GARDEN_SPECIES[gardenSeedKind].seed:CROPS[currentCrop].seed,count=gardenSeedKind?(buildings?.garden?.inventory[seed]??0):(save?.inventory[seed]??0),name=gardenSeedKind?GARDEN_SPECIES[gardenSeedKind].name:CROPS[currentCrop].name;
 if($('hotbar-seed-count'))$('hotbar-seed-count').textContent=String(count);if($('hotbar-seed-name'))$('hotbar-seed-name').textContent=name;
 $('plant').setAttribute('aria-label',`${name}种子，${count}个`);
}
function selectTool(tool,{preserveSourceHold=false}={}){
 if(!['hand','till','water','plant'].includes(tool)||room||profileEditorOpen)return;if(!preserveSourceHold)clearSourceSoilInputs();selectedTool=tool;
 if(tool!=='plant'){gardenSeedKind=null;gardenCancel.hidden=true;}
 for(const node of document.querySelectorAll('[data-hotbar-tool]')){const selected=node.dataset.hotbarTool===tool;node.setAttribute('aria-pressed',String(selected));node.dataset.selected=String(selected);}
 document.body.dataset.heldTool=tool;updateHotbar();updatePlotInfo();
}
function useSelectedTool(p){
 if(!p||!$('build-controls').hidden||room||profileEditorOpen||$('dialog').open)return;
 const flower=flowerAt(p),intent=gardenIntent(p);
 if(flower||gardenSeedKind){if(intent&&(selectedTool==='plant'&&intent.type==='plant'||selectedTool==='water'&&intent.type==='water'||selectedTool==='hand'&&intent.type==='harvest'))performGardenAction();return;}
 if(selectedTool==='hand'){const crop=save.plots[p.id];if(crop&&crop.watered>=CROPS[crop.crop].waters)action('harvest');return;}
 if(['till','water','plant'].includes(selectedTool))(farmBatchMode?batchFarmAction(selectedTool):action(selectedTool));
}
document.addEventListener('keydown',event=>{if(event.target?.closest?.('input,textarea,select,[contenteditable=true]')||$('dialog').open||room||profileEditorOpen)return;const tool=({1:'hand',2:'till',3:'water',4:'plant'})[event.key];if(tool){event.preventDefault();selectTool(tool);}if(event.key==='Escape'){selectTool('hand');}});
function renderGardenContext(p){
 gardenCancel.hidden=!gardenSeedKind;
 const plant=flowerAt(p),source=p.id==='garden-seed-source';gardenClear.hidden=!plant||$('build-controls').hidden;if(!plant&&!source&&!gardenSeedKind)return false;
 const intent=gardenIntent(p),near=world&&Math.hypot(world.player.x-p.x,world.player.y-p.y)<=100;
 let detail=source?'野花采种地 · 花种每3个游戏日恢复':plant?`${GARDEN_SPECIES[plant.kind].name} · ${gardenPlantPresentation(plant,save.calendar).ready?'花开了，可以剪花':gardenPlantPresentation(plant,save.calendar).wateredToday?'今天水分充足':'需要浇花'}`:`准备栽种${GARDEN_SPECIES[gardenSeedKind].name} · 草地或花箱，无需锄地`;
 let issue=null;if(intent){const preview=applyGardenCommand(buildings.garden??createGarden(save.calendar),intent,{calendar:save.calendar,playerPosition:{x:p.x,y:p.y},buildings,occupiedPlots:allPlots(),roadTiles:paths.tiles.map(t=>t.tileId),cottageLayout:currentCottage()});if(!preview.ok)issue=preview.message;}
 $('plot-info').hidden=false;$('plot-info').textContent=`${detail}${issue?' · '+issue:near?'':' · 走近后操作'}`;
 const quick=$('quick-farm-action');quick.hidden=!intent;quick.dataset.action='garden';quick.dataset.gardenAction=intent?.type??'';quick.disabled=Boolean(issue||localStateUnavailable||world?.actionSprite||pendingFarmWrite);
 quick.textContent=intent?({gatherSeeds:'采集花种',plant:'栽种'+GARDEN_SPECIES[intent.kind]?.name,water:'浇花',harvest:'剪花'})[intent.type]:'';
 if(!intent)quick.disabled=false;return true;
}
function gardenViewSnapshot(){return {garden:buildings.garden,calendar:save.calendar,buildings,playerPosition:{x:world.player.x,y:world.player.y},buildingRevision:buildings.revision};}
function commitGarden(command,expected){
 save=store.load();terrain=terrainStore.load();legacySoil=legacySoilStore.load();buildings=buildingStore.load();paths=pathStore.load();
 buildings=buildingStore.commit({type:'gardenAction',command},{expectedRevision:expected.buildingRevision,expectedGardenRevision:expected.gardenRevision,calendar:save.calendar,playerPosition:{x:world.player.x,y:world.player.y},occupiedPlots:allPlots(),roadTiles:paths.tiles.map(t=>t.tileId)});
 syncAfterSave();return gardenViewSnapshot();
}
function performGardenAction(override=null){
 const p=plotById(selectedPlot);if(!p||!world||room||profileEditorOpen||$('dialog').open||world.actionSprite||pendingFarmWrite||localStateUnavailable)return;
 const command=override??gardenIntent(p);if(!command)return;
 if(Math.hypot(world.player.x-p.x,world.player.y-p.y)>100){if(approachPlot(p))pendingGardenAction={command,place:p.id,generation:modalWriteGeneration,revision:buildings.revision};toast('正在走近花园。');return;}
 cancelNavigation();const expected={buildingRevision:buildings.revision,gardenRevision:buildings.garden?.revision??0},generation=modalWriteGeneration,place=p.id;
 world.playFarmAction(command.type==='plant'?'plant':command.type==='water'?'water':'harvest',p,async()=>{
  const pending={cancelled:false};pendingFarmWrite=pending;
  try{await withFarmWriteLock(()=>{if(pending.cancelled||document.hidden||room||profileEditorOpen||$('dialog').open||selectedPlot!==place||generation!==modalWriteGeneration)throw Error('园艺操作已取消，没有消耗物品。');commitGarden(command,expected);if(command.type==='plant'&&(buildings.garden.inventory[GARDEN_SPECIES[command.kind].seed]??0)===0){gardenSeedKind=null;gardenCancel.hidden=true;}toast(({plant:'花种已经种下，记得浇花。',water:'花已经浇过水了。',harvest:'剪下的鲜花已收入花园收纳，花株会再次开花。',gatherSeeds:'花种已收入背包。',clear:'花株已移除，花箱保留为空的可种植容器。'})[command.type]);});}
  catch(error){toast(error.message||'园艺操作未保存。');refreshLocalState();}finally{if(pendingFarmWrite===pending)pendingFarmWrite=null;updatePlotInfo();}
 });
}
function liveTreeStage(tree,day){return tree.lifecycle?(tree.lifecycle.growthStage>=5?'mature':tree.lifecycle.growthStage>=2?'young':'sapling'):treeGrowthStage(tree,day);}
function treeDescription(tree){const life=tree.lifecycle;return `${TREE_TYPES[tree.kind].name} · ${life?.falling?'正在倒下':life?.stump?'树桩':liveTreeStage(tree,resourceDay(save.calendar))==='mature'?'已经长成':'正在生长'} · 摇树收集种子，用斧头逐次砍伐`; }
function updatePlotInfo(){
 const p=plotById(selectedPlot);let suggested=null;
 if(!p){$('plot-info').hidden=true;$('quick-farm-action').hidden=true;for(const id of ['till','plant','water','harvest']){$(id).removeAttribute('data-suggested');$(id).removeAttribute('aria-description')}return}
 $('plot-info').hidden=false;
 if(p.id.startsWith('giant-crop:')){const e=save.giantCrops?.entities.find(e=>`giant-crop:${e.id}`===p.id);$('plot-info').textContent=e?`巨型南瓜 · 坚固度 ${e.health} · 用斧头收获`:'';$('quick-farm-action').hidden=true;return;}
 if(p.id.startsWith('resource-clump:')){const e=effectiveResourceClumpLedger()?.entities.find(e=>!e.destroyed&&resourceClumpTargetId(e.id)===p.id);$('plot-info').textContent=e?`天然矿石 · 剩余坚固度 ${Math.max(0,e.health)} · 点击矿石使用镐开采`:'';$('quick-farm-action').hidden=true;return;}
 const grass=grassAt(p);if(grass){$('plot-info').textContent=`牧草 ${grass.numberOfWeeds}/4 · 镰割或让动物吃草`;$('quick-farm-action').hidden=true;return;}
 const selectedFruitTree=fruitTreeAt(p);if(selectedFruitTree){$('plot-info').textContent=fruitTreeDescription(selectedFruitTree);$('quick-farm-action').hidden=true;return;}
 if(renderGardenContext(p))return;
 if(p.id.startsWith('fence:')){const f=buildings.fences?.entities.find(f=>`fence:${f.id}`===p.id);$('plot-info').textContent=f?(f.isGate?'庭院木门 · 点击开关':'木围栏 · 相邻自动连接'):'';$('quick-farm-action').hidden=true;return;}
 const crop=save.plots[p.id],object=buildings?.objects.find(o=>o.tileId===p.id),tree=(buildings?.trees??[]).find(t=>t.tileId===p.id);let detail=tree?treeDescription(tree):object?`${BUILDINGS[object.kind].name} · 可以收回`:soilExists(p.id)?legacySoil.plots.includes(p.id)?'旧耕地 · 可播种':'已开垦 · 可播种':canTill(p,buildings.originalTrees,buildings.removedOriginalTiles,currentCottage())?'草地 · 可以锄地':'这里不能开垦或建造';
 if(!crop&&!object&&!tree&&!soilExists(p.id)){try{detail=preflightCropAction('till',p,currentCrop)||'草地 · 可以锄地'}catch{detail='土地状态暂时不可用'}}
 const playerPath=paths.tiles.find(path=>path.tileId===p.id);if(playerPath&&!crop&&!object&&!tree)detail=playerPath.style==='wood'?'玩家木路 · 素材尚未接入，可在建造菜单移除':'玩家石路 · 可在建造菜单移除';
 if(crop){const c=CROPS[crop.crop];detail=crop.watered>=c.waters?`${c.name} · 已成熟 · 收获 ${harvestYield(crop.crop,save.calendar.season)} 个${c.bonusSeasons.includes(save.calendar.season)?'（当季 +1）':''}`:`${c.name} · ${crop.wateredToday?'今日已浇水':'需要浇水'} · 生长 ${crop.watered}/${c.waters}天`;if(c.regrowDays)detail+=' · 可再生'}
 const near=world&&Phaser.Math.Distance.Between(world.player.x,world.player.y,p.x,p.y)<95;const text=`${detail}${near?'':' · 走近后操作'}`;if($('plot-info').textContent!==text)$('plot-info').textContent=text;
 if($('build-controls').hidden&&!object&&!tree&&!localStateUnavailable){const candidate=crop?(crop.watered>=CROPS[crop.crop].waters?'harvest':crop.wateredToday?null:'water'):soilExists(p.id)?'plant':'till';
  try{if(candidate&&!preflightCropAction(candidate,p,currentCrop))suggested=candidate}catch{/* Invalid snapshots never produce an action shortcut. */}}
 if($('build-controls').hidden&&tree&&!localStateUnavailable){const day=resourceDay(save.calendar);if(liveTreeStage(tree,day)==='mature'&&day>=(buildings.resourceReadyDays[tree.id]??0))suggested='gatherTree'}
 const quick=$('quick-farm-action');quick.disabled=false;delete quick.dataset.gardenAction;quick.hidden=!suggested||['till','plant','water','harvest'].includes(suggested);quick.dataset.action=suggested||'';
 if(suggested){const actionLabel={till:'锄地',plant:`种${CROPS[currentCrop].name}`,water:'浇水',harvest:'收获',gatherTree:'拾落枝'}[suggested],batch=farmBatchMode&&suggested!=='gatherTree',label=batch?`范围${actionLabel}`:actionLabel;if(quick.textContent!==label)quick.textContent=label;quick.setAttribute('aria-label',batch?`对所选地块附近进行范围${actionLabel}`:`对所选位置${actionLabel}`)}
 for(const id of ['till','plant','water','harvest']){if(id===suggested){if($(id).dataset.suggested!=='true'){$(id).setAttribute('data-suggested','true');$(id).setAttribute('aria-description','当前地块建议使用')}}else{$(id).removeAttribute('data-suggested');$(id).removeAttribute('aria-description')}}
}
$('quick-farm-action').onclick=()=>{const id=$('quick-farm-action').dataset.action;if(id==='garden')performGardenAction();else if(id==='gatherTree')editPlayerTree('gather');else if(['till','plant','water','harvest'].includes(id))(farmBatchMode?batchFarmAction(id):action(id))};

function observeMemory(id){try{createIslandMemories().observe(id)}catch{/* Farm progress remains valid even when the optional journal cannot be written. */}}
// Preserve implicit historical soil before removing its crop. A failed farm
// write can leave a redundant marker, but cannot remove that crop or its soil.
// This ordering is not a cross-tab or cross-key transaction.
function preserveImplicitSoil(id){
 terrain=terrainStore.load();legacySoil=legacySoilStore.load();
 if(!terrain.tiles.includes(id)&&!legacySoil.plots.includes(id)){
  legacySoil=legacySoilStore.preserve(id,{expectedRevision:legacySoil.revision});
  if(!legacySoilStore.load().plots.includes(id))throw Error('旧耕地未能确认保存，作物没有移除。');
 }
}
// Rendering is downstream of persistence: never report a completed write as failed.
function syncAfterSave(){try{sync()}catch(error){console.error('Saved game state but failed to refresh the scene',error);toast('操作已保存，画面暂未更新，请刷新查看。')}}
function commit(command){
 try{if(command.type==='harvest'&&save.plots[command.plotId]&&!CROPS[save.plots[command.plotId].crop].regrowDays)preserveImplicitSoil(command.plotId);save=store.commit(command,{expectedRevision:save.revision,...(command.type==='sourceSoilTool'?{sourceToolContext:grassContextSnapshot()}:{})})}
 catch(e){toast(e.message);if(e.code==='REVISION_CONFLICT'){try{save=store.load();sync()}catch{}}return false}
 const memoryId=({pet:'first_hello',feed:'first_hello',play:'first_hello',gift:'first_hello',plant:'garden_beginning',harvest:'harvest_day'})[command.type];if(memoryId)observeMemory(memoryId);syncAfterSave();return true;
}
class FarmScene extends Phaser.Scene{
 constructor(){super('farm');this.dirs={}}
 preload(){preloadCrabPotAssets(this);preloadWorldSignAssets(this);if(!this.textures.exists(KITCHEN_ATLAS_KEY))this.load.image(KITCHEN_ATLAS_KEY,KITCHEN_ATLAS_URL);this.load.image('storage-chest-atlas',chestAtlasUrl);preloadGardenAssets(this);preloadFishingCastSceneAssets(this);preloadFishPondSceneAssets(this);this.load.spritesheet('male-rig-interact',maleRigInteractUrl,{frameWidth:543,frameHeight:724});this.load.spritesheet('male-rig-idle',maleRigIdleUrl,{frameWidth:543,frameHeight:724});this.load.spritesheet('female-rig-idle',femaleRigIdleUrl,{frameWidth:543,frameHeight:724});this.load.image('pond',pondUrl);this.load.image('pond-winter',winterPondUrl);this.load.image('cat',catUrl);this.load.spritesheet('cat-blink',catSheetUrl,{frameWidth:543,frameHeight:724});this.load.image('cottage',cottageUrl);this.load.image('cottage-winter',winterCottageUrl);this.load.image('cherry',treeUrl);this.load.image('tree-autumn',autumnTreeUrl);this.load.image('tree-summer',summerTreeUrl);this.load.image('tree-winter',winterTreeUrl);this.load.image('male',maleUrl);this.load.image('male-idle-back',maleIdleBackUrl);this.load.image('male-idle-side',maleIdleSideUrl);this.load.spritesheet('male-hoe',maleHoeUrl,{frameWidth:543,frameHeight:724});this.load.spritesheet('male-plant',malePlantUrl,{frameWidth:543,frameHeight:724});this.load.spritesheet('male-water',maleWaterUrl,{frameWidth:543,frameHeight:724});this.load.spritesheet('male-harvest',maleHarvestUrl,{frameWidth:543,frameHeight:724});this.load.spritesheet('male-build',maleBuildUrl,{frameWidth:543,frameHeight:724});this.load.spritesheet('male-adjust',maleAdjustUrl,{frameWidth:543,frameHeight:724});this.load.spritesheet('male-walk',maleWalkUrl,{frameWidth:543,frameHeight:724});this.load.spritesheet('male-walk-back',maleWalkBackUrl,{frameWidth:543,frameHeight:724});this.load.spritesheet('male-walk-front',maleWalkFrontUrl,{frameWidth:543,frameHeight:724});this.load.image('female',femaleUrl);this.load.image('female-idle-back',femaleIdleBackUrl);this.load.image('female-idle-side',femaleIdleSideUrl);this.load.spritesheet('female-walk',femaleWalkUrl,{frameWidth:543,frameHeight:724});this.load.spritesheet('female-walk-back',femaleWalkBackUrl,{frameWidth:543,frameHeight:724});this.load.spritesheet('female-walk-front',femaleWalkFrontUrl,{frameWidth:543,frameHeight:724});this.load.image('grass',grassUrl);this.load.image('grass-autumn',autumnGrassUrl);this.load.image('grass-summer',summerGrassUrl);this.load.image('grass-winter',winterGrassUrl);this.load.image('cobble',cobbleUrl);this.load.image('soil',soilUrl);this.load.image('crop-thirsty',thirstyUrl);this.load.image('crop-ready',readyUrl);this.load.image('strawberry',strawberryUrl);this.load.image('carrot',carrotUrl);this.load.image('pumpkin',pumpkinUrl);this.load.image('seedling',seedlingUrl);this.load.image('carrot-young',carrotYoungUrl);this.load.image('strawberry-young',strawberryYoungUrl);this.load.image('pumpkin-young',pumpkinYoungUrl);this.load.image('bench',benchUrl);this.load.image('bench-side',benchSideUrl);this.load.image('resource-stones',stoneUrl);this.load.image('lantern',lanternUrl);this.load.image('planter',planterUrl)}
 create(){world=this;ensureGrassTextures(this);const {width:W,height:H}=PLANNED_FARM_BOUNDS;this.physics.world.setBounds(0,0,W,H);this.cameras.main.setBounds(0,0,W,H);// Repeating ground textures and independent objects let the world stay explorable.
 const counterFrame=KITCHEN_ART_FRAMES.kitchen_counter;if(!this.textures.get(KITCHEN_ATLAS_KEY).has('workbench'))this.textures.get(KITCHEN_ATLAS_KEY).add('workbench',0,counterFrame.x,counterFrame.y,counterFrame.width,counterFrame.height);this.events.on('workbench-interact',({id})=>{const bench=buildings.objects.find(o=>o.id===id&&o.kind==='workbench');if(bench){selectedPlot=bench.tileId;approachStoragePoint(tileFromId(bench.tileId),()=>openWorkbench(id));}});
 this.crabPotLayer=createCrabPotLayer(this,{canInteract:()=>$('build-controls').hidden&&!room});this.events.on('crab-pot-interact',()=>{selectedPlot='pond-fishing';approachStoragePoint(plotById(selectedPlot),openCrabPots);});this.storageChestLayer=createStorageChestLayer(this);this.worldSignLayer=createWorldSignLayer(this,{canInteract:()=>$('build-controls').hidden&&!room&&!this.signMoveControls?.active});this.signMoveControls=createWorldSignMoveControls({scene:this,getFarm:()=>save,getContext:()=>({...storageChestContextSnapshot(),buildings,roadTiles:paths.tiles.map(t=>t.tileId),soil:save.soil??{tiles:terrain.tiles,legacyPlots:legacySoil.plots}}),getVersion:()=>[save.revision,buildings.revision,paths.revision,modalWriteGeneration].join(':'),enabled:()=>!room&&!profileEditorOpen&&!$('dialog').open&&!document.hidden&&document.hasFocus()&&$('build-controls').hidden,commit:(command,options)=>withFarmWriteLock(()=>{if(!options.isCurrent())throw Error('移动已取消，原标牌保持不变。');save=store.commit({type:'worldSignAction',command},{expectedRevision:options.expectedFarmRevision,worldSignContext:storageChestContextSnapshot()});syncAfterSave();}),onMessage:toast});this.events.on('world-sign-interact',({id})=>{const sign=save.worldSigns?.signs.find(s=>s.id===id);if(sign){selectedPlot=sign.tileId;approachStoragePoint(tileFromId(sign.tileId),()=>openWorldSign(id));}});this.events.once('shutdown',()=>this.storageChestLayer.destroy());this.events.on('storage-chest-interact',({id})=>{const chest=save.storageChests?.chests.find(c=>c.id===id);if(chest){selectedPlot=chest.tileId;approachStoragePoint(tileFromId(chest.tileId),()=>openStorageChest(id));}});this.seasonGraphics=this.add.graphics().setScrollFactor(0).setDepth(100000);this.sourceAtmosphere=createSourceSeasonAtmosphere();this.sourceLanterns=createSourceLanternLayer(this);this.events.once('shutdown',()=>this.sourceLanterns.destroy());
 this.outdoorMaterials=createOutdoorMaterials(this,{width:W,height:H});
 this.ground=this.add.tileSprite(0,0,W,H,this.outdoorMaterials.textureKey('grass')).setOrigin(0).setTileScale(.35).setDepth(-3);
 this.originalPathRenderer=createOriginalPathRenderer(this,{width:W,height:H,groundTexture:this.outdoorMaterials.textureKey('grass')});this.events.once('shutdown',()=>this.originalPathRenderer?.destroy());
 this.outdoorLife=createOutdoorLife(this);this.events.once('shutdown',()=>{this.outdoorLife.destroy();this.outdoorMaterials.destroy()});
 this.pondSprite=this.add.image(1480,475,'pond').setDisplaySize(510,340).setDepth(-1);this.fishingCastLayer=createFishingCastSceneLayer(this);this.fishPondLayer=createFishPondSceneLayer(this);
 this.add.text(1480,635,'池塘 · 走近钓鱼',{fontFamily:'sans-serif',fontSize:'13px',color:'#65452f',backgroundColor:'#f6e4c6',padding:{x:7,y:4}}).setOrigin(.5).setDepth(636);
 this.pathRenderer=createPlayerPathRenderer(this,PLANNED_FARM_BOUNDS);this.events.once('shutdown',()=>this.pathRenderer?.destroy());this.plantedTreeSprites=new Map();this.lastPlantedTreeRender=null;this.resourceSprites=new Map();this.plotGraphics=this.add.graphics().setDepth(2);this.createConnectedSoilTextures();this.soilSprites=new Map();this.plotSprites=new Map();this.cropIndicators=new Map();this.buildingSprites=new Map();
 // Soft contact shadows are separate from sprites and never affect collision or saves.
 if(!this.textures.exists('contact-shadow')){const texture=this.textures.createCanvas('contact-shadow',128,128),ctx=texture.getContext(),gradient=ctx.createRadialGradient(64,64,4,64,64,64);gradient.addColorStop(0,'rgba(61,53,34,0.38)');gradient.addColorStop(.55,'rgba(61,53,34,0.15)');gradient.addColorStop(1,'rgba(61,53,34,0)');ctx.fillStyle=gradient;ctx.fillRect(0,0,128,128);texture.refresh()}
 // Independent sprites are anchored to their feet so that depth follows world Y.
 this.cottageSprite=this.add.image(currentCottage().sprite.x,currentCottage().sprite.y,'cottage').setOrigin(.5,1).setDisplaySize(currentCottage().sprite.width,currentCottage().sprite.height).setDepth(currentCottage().sprite.y);
 this.cottageDoorAnimation=createCottageDoorAnimation(this,{getCottage:currentCottage,getTexture:()=>this.cottageSprite.texture.key});
 this.treeSprites=[];for(const {id,x,y,size} of ORIGINAL_FARM_TREES){const shadow=this.add.image(x,y+4,'contact-shadow').setDisplaySize(size*.43,size*.12).setDepth(y-.1);this.treeSprites.push({id,shadow,sprite:this.add.image(x,y,'cherry').setOrigin(.5,.9).setDisplaySize(size,size*1.04).setDepth(y),size})}
 this.anims.create({key:'walk-female',frames:this.anims.generateFrameNumbers('female-walk',{start:0,end:3}),frameRate:6,repeat:-1});this.anims.create({key:'walk-female-back',frames:this.anims.generateFrameNumbers('female-walk-back',{start:0,end:3}),frameRate:6,repeat:-1});this.anims.create({key:'walk-female-front',frames:this.anims.generateFrameNumbers('female-walk-front',{start:0,end:3}),frameRate:6,repeat:-1});this.companionFollow=createCompanionFollow();this.characterMotion=createCharacterMotion();this.partnerMotion=createCharacterMotion();this.travelSpeed=0;this.reduceMotion=window.matchMedia('(prefers-reduced-motion: reduce)');this.anims.create({key:'walk-male',frames:this.anims.generateFrameNumbers('male-walk',{start:0,end:3}),frameRate:6,repeat:-1});this.anims.create({key:'walk-male-back',frames:this.anims.generateFrameNumbers('male-walk-back',{start:0,end:3}),frameRate:6,repeat:-1});this.anims.create({key:'walk-male-front',frames:this.anims.generateFrameNumbers('male-walk-front',{start:0,end:3}),frameRate:6,repeat:-1});this.partner=this.add.image(680,550,'female').setOrigin(.5,.83).setDisplaySize(105,140).setDepth(550);this.partnerMotion.reset({x:this.partner.x,y:this.partner.y});this.player=this.physics.add.sprite(620,600,'male').setOrigin(.5,.85).setDisplaySize(105,140).setDepth(600);this.player.body.setSize(240,150).setOffset(420,1050);this.player.setCollideWorldBounds(true);
 // Small foot-level blockers avoid treating the whole decorative sprite as solid.
 this.furniturePhysics=[];this.refreshFurnitureCollision();
 this.anims.create({key:'cat-idle-blink',frames:this.anims.generateFrameNumbers('cat-blink',{frames:[0,1,2,3,0]}),frameRate:10,repeat:0});this.cat=this.add.sprite(665,625,'cat-blink',0).setDisplaySize(54,50).setDepth(625);this.catNextBlink=0;this.catFollow=createCompanionFollow({speed:130,stopDistance:60,resumeDistance:90,autonomous:true,farmCuriosity:true});this.restoreCottageSpawns();this.cameras.main.centerOn(this.player.x,this.player.y+155);this.cameras.main.startFollow(this.player,true,.08,.08);this.cameras.main.setFollowOffset(0,-155);this.cameras.main.setScroll(this.player.x-this.cameras.main.width/2,this.player.y+155-this.cameras.main.height/2);this.cameras.main.setZoom(cameraZoomSetting.read());farmZoomControl.refresh();this.giantCropLayer=createGiantCropScene(this);this.giantCropLayer.render(save.giantCrops);this.grassLayer=createGrassScene(this,{getState:()=>save,onGraze:grazeAnimalAtGrass,onError:e=>toast(e.message)});this.grassLayer.sync();this.keys=this.input.keyboard.addKeys('W,A,S,D,UP,DOWN,LEFT,RIGHT',false);const mapTap=p=>{if(this.cameraGestures?.wasGesture(p.id))return;if(this.signMoveControls?.active){this.signMoveControls.choose(p);return;}if(this.cat.getBounds().contains(p.worldX,p.worldY)){$('pet-room').click();return}interruptWorkForMovement();this.stopFarmAction();const giant=this.giantCropLayer?.hitAt(save.giantCrops,p.worldX,p.worldY);if(giant){const point=giantCropPoint(giant);selectedPlot=point.id;this.drawPlots();updatePlotInfo();showTargetActions(point,{x:p.x,y:p.y});return;}const fence=this.fenceLayer?.hitAt(buildings.fences?.entities??[],p.worldX,p.worldY);if(fence){const point=fencePoint(fence);selectedPlot=point.id;this.drawPlots();updatePlotInfo();showTargetActions(point,{x:p.x,y:p.y});return;}const clump=this.resourceClumpLayer?.hitAt(effectiveResourceClumpLedger(),p.worldX,p.worldY);if(clump){const point=resourceClumpPoint(clump);selectedPlot=point.id;this.drawPlots();updatePlotInfo();showTargetActions(point,{x:p.x,y:p.y});return;}const placedPond=buildings.objects.find(o=>o.kind==='fish_pond'&&furnitureObstacles([o]).some(r=>p.worldX>=r.x&&p.worldX<=r.x+r.width&&p.worldY>=r.y&&p.worldY<=r.y+r.height));if(placedPond){selectedPlot=placedPond.tileId;updatePlotInfo();showTargetActions(plotById(selectedPlot),{x:p.x,y:p.y});return;}const pondWater=createFarmPondCastWater(this.pondSprite);if($('build-controls').hidden&&pondWater?.({x:p.worldX,y:p.worldY})){selectedPondCastTarget={x:p.worldX,y:p.worldY};selectedPlot='pond-fishing';updatePlotInfo();showTargetActions(plotById(selectedPlot),{x:p.x,y:p.y});return;}selectedPondCastTarget=null;if($('build-controls').hidden&&Math.hypot(p.worldX-1480,p.worldY-630)<65){selectedPlot='pond-fishing';navigateTo(plotById(selectedPlot));updatePlotInfo();showTargetActions(plotById(selectedPlot),{x:p.x,y:p.y});return;}if(Math.hypot(p.worldX-GARDEN_SEED_SOURCE.x,p.worldY-GARDEN_SEED_SOURCE.y)<36){selectedPlot='garden-seed-source';navigateTo(GARDEN_SEED_SOURCE);this.drawPlots();updatePlotInfo();showTargetActions(plotById(selectedPlot),{x:p.x,y:p.y});return;}const legacy=legacyPlots.find(q=>soilExists(q.id)&&Math.abs(q.x-p.worldX)<24&&Math.abs(q.y-p.worldY)<24);const tile=tileAt(p.worldX,p.worldY);const plot=legacy||((!$('build-controls').hidden||canTill(tile,buildings.originalTrees,buildings.removedOriginalTiles,currentCottage())||tile&&soilExists(tile.id))?tile:null);selectedPlot=plot?.id??null;if(plot&&(legacy||canTill(plot,buildings.originalTrees,buildings.removedOriginalTiles,currentCottage())||soilExists(plot.id))){const dx=this.player.x-plot.x,dy=this.player.y-plot.y,d=Math.hypot(dx,dy);if(!legacy&&!soilExists(plot.id)&&canTill(plot,buildings.originalTrees,buildings.removedOriginalTiles,currentCottage())&&$('build-controls').hidden){if(Math.hypot(this.player.x-p.worldX,this.player.y-p.worldY)>8)navigateTo({x:p.worldX,y:p.worldY});else cancelNavigation()}else if(d>80)approachPlot(plot);else cancelNavigation()}else if(!plot){const layout=currentCottage(),door=cottageDoorBounds(layout),onDoor=p.worldX>=door.x-10&&p.worldX<=door.x+door.width+10&&p.worldY>=door.y&&p.worldY<=door.y+door.height+12;const onDoorstep=Math.hypot(p.worldX-layout.kitchen.x,p.worldY-layout.kitchen.y)<=45&&p.worldY<=layout.kitchen.y+15;navigateTo(onDoor||onDoorstep?{x:layout.kitchen.x,y:layout.kitchen.y-10}:{x:p.worldX,y:p.worldY})}if(cottagePreview)cancelNavigation();this.drawPlots();updatePlotInfo();refreshBuildPreview();showTargetActions(plot,{x:p.x,y:p.y});};
 this.contactShadows=[{subject:this.player,image:this.add.image(this.player.x,this.player.y+6,'contact-shadow').setDisplaySize(60,18),offset:6},{subject:this.partner,image:this.add.image(this.partner.x,this.partner.y+6,'contact-shadow').setDisplaySize(60,18),offset:6},{subject:this.cat,image:this.add.image(this.cat.x,this.cat.y+19,'contact-shadow').setDisplaySize(38,12),offset:19}];
 for(const role of ['male','female'])this.anims.create({key:`rig-idle-${role}`,frames:this.anims.generateFrameNumbers(`${role}-rig-idle`,{start:0,end:3}),frameRate:4,repeat:-1});
 this.rigIdleSelf=this.add.sprite(0,0,'male-rig-idle').setVisible(false).play('rig-idle-male');this.rigIdlePartner=this.add.sprite(0,0,'female-rig-idle').setVisible(false).play('rig-idle-female');
 this.input.on('pointerdown',p=>{if(p.event.target.tagName!=='CANVAS'||room||profileEditorOpen||$('dialog').open)return;
  const tile=tileAt(p.worldX,p.worldY),object=!$('build-controls').hidden&&!cottagePreview&&!movingFurniture&&!this.actionSprite&&!pendingFarmAction&&!pendingFarmWrite&&tile&&buildings.objects.find(o=>o.tileId===tile.id);
  if(object&&Math.hypot(this.player.x-tile.x,this.player.y-tile.y)<95){this.furnitureDrag={pointerId:p.id,startX:p.x,startY:p.y,id:object.id,source:tile.id,dragging:false};return}
  // A touch becomes a map tap only after release without a drag or cancellation.
  this.pendingMapTap={pointerId:p.id,startX:p.x,startY:p.y};
 });
 this.input.on('pointermove',p=>{const tap=this.pendingMapTap;if(tap&&tap.pointerId===p.id&&Math.hypot(p.x-tap.startX,p.y-tap.startY)>=12)this.pendingMapTap=null;const drag=this.furnitureDrag;if(!drag||drag.pointerId!==p.id||!p.isDown)return;if($('build-controls').hidden||room||profileEditorOpen||$('dialog').open){this.furnitureDrag=null;if(drag.dragging){movingFurniture=null;updateBuildMode()}return}
  if(!drag.dragging&&Math.hypot(p.x-drag.startX,p.y-drag.startY)<12)return;
  if(!drag.dragging){drag.dragging=true;interruptWorkForMovement();this.stopFarmAction();movingFurniture=drag.id;updateBuildMode()}
  const tile=tileAt(p.worldX,p.worldY);selectedPlot=tile?.id??null;this.drawPlots();updatePlotInfo();refreshBuildPreview();
 });
 this.input.on('pointerup',p=>{
  const tap=this.pendingMapTap;if(tap&&tap.pointerId===p.id){this.pendingMapTap=null;
   if(!this.cameraGestures?.wasGesture(p.id)&&!['pointercancel','touchcancel'].includes(p.event?.type)&&!room&&!profileEditorOpen&&!$('dialog').open&&Math.hypot(p.x-tap.startX,p.y-tap.startY)<12){
    if(!$('build-controls').hidden&&!cottagePreview&&!movingFurniture){const hit=Object.entries(RESOURCE_NODES).find(([,node])=>resourceNodeVisible(node)&&Math.hypot(p.worldX-node.x,p.worldY-node.y)<36);if(hit){gatherResource(hit[0]);return}}mapTap(p);
   }
  }
  const drag=this.furnitureDrag;if(!drag||drag.pointerId!==p.id)return;this.furnitureDrag=null;
  if(this.cameraGestures?.wasGesture(p.id)||['pointercancel','touchcancel'].includes(p.event?.type)||room||profileEditorOpen||$('dialog').open||$('build-controls').hidden){if(drag.dragging){movingFurniture=null;updateBuildMode()}return}
  if(!drag.dragging){mapTap(p);return}const tile=tileAt(p.worldX,p.worldY);selectedPlot=tile?.id??null;this.drawPlots();updatePlotInfo();refreshBuildPreview();
  if(!tile||tile.id===drag.source){movingFurniture=null;updateBuildMode();toast('家具保持原位。');return}$('build-move').click();
 });
 this.input.on('pointerupoutside',p=>{if(this.pendingMapTap?.pointerId===p.id)this.pendingMapTap=null;const drag=this.furnitureDrag;if(!drag||drag.pointerId!==p.id)return;this.furnitureDrag=null;if(drag.dragging){movingFurniture=null;updateBuildMode();toast('已取消移动家具。')}});
 this.cameraReturn=document.createElement('button');this.cameraReturn.id='camera-return';this.cameraReturn.className='farm-camera-return';this.cameraReturn.type='button';this.cameraReturn.textContent='回到人物';this.cameraReturn.hidden=true;this.cameraReturn.onclick=()=>{this.cameraFree=false;this.cameraReturn.hidden=true;this.cameras.main.startFollow(this.player,true,.08,.08);this.cameras.main.setFollowOffset(0,-155)};document.body.append(this.cameraReturn);
 this.cameraGestures=createWorldCameraGestures(this,{enabled:()=>!room&&!profileEditorOpen&&!$('dialog').open&&!this.furnitureDrag,onPanBegin:()=>{this.cameraFree=true;this.cameraReturn.hidden=false},onMultiTouch:()=>{this.pendingMapTap=null;if(this.furnitureDrag?.dragging){movingFurniture=null;updateBuildMode()}this.furnitureDrag=null},minZoom:FARM_ZOOM.min,maxZoom:FARM_ZOOM.max});this.events.once('shutdown',()=>this.cameraReturn.remove());
 this.drawPlots();sync();}
 drawPlayerPaths(){if(this.pathRenderer&&paths)this.pathRenderer.update(paths);if(this.originalPathRenderer&&buildings)this.originalPathRenderer.update(buildings.removedOriginalTiles??[])}
 drawTrees(){if(!this.treeSprites)return;renderFruitTrees(this);const winter=save.calendar.season==='winter';const layout=currentCottage();this.cottageSprite.setPosition(layout.sprite.x,layout.sprite.y).setDepth(layout.sprite.y).setDisplaySize(layout.sprite.width,layout.sprite.height);const cottage=houseExteriorTexture(this,winter?'cottage-winter':'cottage',buildings.houseDesign??DEFAULT_HOUSE_DESIGN),pond=winter?'pond-winter':'pond';if(this.cottageSprite.texture.key!==cottage)this.cottageSprite.setTexture(cottage).setDisplaySize(layout.sprite.width,layout.sprite.height);if(this.pondSprite.texture.key!==pond)this.pondSprite.setTexture(pond).setDisplaySize(510,340);const sourceGround=({summer:'grass-summer',autumn:'grass-autumn',winter:'grass-winter'})[save.calendar.season]||'grass',ground=this.outdoorMaterials.textureKey(sourceGround);this.outdoorMaterials.setSeason(save.calendar.season);this.originalPathRenderer?.setGroundTexture(ground);this.pathRenderer?.setGroundTexture(ground);if(this.ground.displayTexture.key!==ground)this.ground.setTexture(ground).setSize(PLANNED_FARM_BOUNDS.width,PLANNED_FARM_BOUNDS.height).setTileScale(.35);const texture=({summer:'tree-summer',autumn:'tree-autumn',winter:'tree-winter'})[save.calendar.season]||'cherry';const visibleTrees=new Set(visibleOriginalTrees(buildings.originalTrees).map(tree=>tree.id));for(const {id,sprite,shadow,size} of this.treeSprites){const visible=visibleTrees.has(id);sprite.setVisible(visible);shadow.setVisible(visible);if(sprite.texture.key!==texture)sprite.setTexture(texture).setDisplaySize(size,size*1.04)}const treeDay=resourceDay(save.calendar),treeKey=JSON.stringify([texture,treeDay,buildings.trees??[]]);if(treeKey!==this.lastPlantedTreeRender){for(const sprite of this.plantedTreeSprites.values())sprite.destroy();this.plantedTreeSprites.clear();for(const tree of buildings.trees??[]){const tile=tileFromId(tree.tileId),stage=liveTreeStage(tree,treeDay);if(!tile)continue;const key=stage==='sapling'?'seedling':tree.kind==='blossom'?'cherry':texture,size=stage==='sapling'?38:stage==='young'?110:200;const image=this.add.image(tile.x,tile.y,key).setOrigin(.5,.9).setDisplaySize(size,size*1.04).setDepth(tile.y);this.plantedTreeSprites.set(tree.id,image);if(tree.lifecycle?.stump&&!tree.lifecycle.falling){const source=image.texture.getSourceImage();image.setCrop(0,source.height*.76,source.width,source.height*.24);}if(tree.lifecycle?.falling)animatePlayerTreeFall(this,tree,image);}this.lastPlantedTreeRender=treeKey}}
 restoreCottageSpawns(onlyBlocked=false){
  if(buildings.schemaVersion<6||!this.cat||!this.navigator)return;
  this.player.body.updateFromGameObject();
  const approach=currentCottage().approach,occupied=[];
  const subjects=[{kind:'player',sprite:this.player,offset:{x:this.player.body.center.x-this.player.x,y:this.player.body.center.y-this.player.y}},
   {kind:'partner',sprite:this.partner,offset:{x:0,y:20}},{kind:'cat',sprite:this.cat,offset:{x:0,y:18}}];
  for(const subject of subjects){
   const {sprite,offset}=subject,center={x:sprite.x+offset.x,y:sprite.y+offset.y};
   if(onlyBlocked&&this.navigator.isWalkable(center)){occupied.push(center);continue}
   let chosen=null;
   for(const dy of [48,96,144,192,240,-48]){
    for(const dx of [0,-72,72,-144,144,-216,216]){
     const point={x:approach.x+dx,y:approach.y+dy};
     if(occupied.every(p=>Math.hypot(p.x-point.x,p.y-point.y)>=48)&&this.navigator.isWalkable(point)&&this.navigator.findPath(point,approach)){chosen=point;break}
    }
    if(chosen)break;
   }
   if(!chosen)throw Error('主屋附近没有安全的进入位置，请检查布局。');
   if(subject.kind==='player'){this.player.body.reset(chosen.x-offset.x,chosen.y-offset.y);this.characterMotion.reset({x:this.player.x,y:this.player.y})}
   else sprite.setPosition(chosen.x-offset.x,chosen.y-offset.y);
   if(subject.kind==='partner')this.partnerMotion.reset({x:sprite.x,y:sprite.y});
   occupied.push(chosen);
  }
 }
 refreshFurnitureCollision(){cancelNavigation();for(const entry of this.furniturePhysics||[]){entry.collider.destroy();entry.zone.destroy()}this.furniturePhysics=[];const obstacles=worldBlockers().map(([x,y,width,height])=>({x:x-width/2,y:y-height/2,width,height}));const treeRects=[...worldSignObstacles(save.worldSigns),...storageChestObstacles(save.storageChests),...giantCropObstacles(save.giantCrops),...fruitTreeObstacles(buildings.fruitTrees),...(buildings.schemaVersion>=12?playerTreeObstacles(buildings.trees??[]):treeObstacles(buildings.trees??[])),...visibleOriginalTrees(buildings.originalTrees).map(({x,y})=>({x:x-14,y:y-11,width:28,height:22}))];const snapshot=createFurnitureNavigation({width:PLANNED_FARM_BOUNDS.width,height:PLANNED_FARM_BOUNDS.height,cellSize:24,radius:ACTOR_NAV_RADIUS,obstacles:[...obstacles,...treeRects,...resourceClumpObstacles(effectiveResourceClumpLedger()),...fenceObstacles(buildings.fences?.entities??[])],objects:buildings.objects});this.navigator=snapshot.navigator;for(const r of [...obstacles,...snapshot.furniture,...treeRects,...resourceClumpObstacles(effectiveResourceClumpLedger()),...fenceObstacles(buildings.fences?.entities??[])]){const zone=this.add.zone(r.x+r.width/2,r.y+r.height/2,r.width,r.height);this.physics.add.existing(zone,true);const collider=this.physics.add.collider(this.player,zone);this.furniturePhysics.push({zone,collider})}}
 drawFences(){if(!this.fenceLayer)this.fenceLayer=createFenceScene(this,{catalog:FENCE_CATALOG,gateItemId:FENCE_GATE_ITEM_ID,cellSize:FARM_CELL});this.fenceLayer.render(buildings.fences?.entities??[]);}
 drawResourceClumps(){if(!this.resourceClumpLayer)this.resourceClumpLayer=createResourceClumpScene(this);this.drawFences();this.resourceClumpLayer.render(effectiveResourceClumpLedger());}
 drawResources(){if(!this.resourceSprites)return;for(const [id,node] of Object.entries(RESOURCE_NODES)){let item=this.resourceSprites.get(id);if(!item){const image=node.kind==='stone'?this.add.image(node.x,node.y,'resource-stones').setDisplaySize(70,55).setDepth(node.y):null;const label=this.add.text(node.x,node.y-48,node.kind==='wood'?'拾落枝':'拾石料',{fontFamily:'sans-serif',fontSize:'13px',color:'#65452f',backgroundColor:'#f6e4c6',padding:{x:7,y:4}}).setOrigin(.5).setDepth(node.y+1);item={image,label};this.resourceSprites.set(id,item)}const show=resourceNodeVisible(node),wait=Math.max(0,(buildings.resourceReadyDays[id]??0)-resourceDay(save.calendar));item.image?.setVisible(show);item.label.setText(wait?`休息中 · ${wait} 天`:node.kind==='wood'?'拾落枝':'拾石料').setVisible(show&&!$('build-controls').hidden)}}
 drawBuildings(){if(!this.buildingSprites)return;ensureGrassTextures(this);for(const sprite of this.buildingSprites.values())sprite.destroy();this.buildingSprites.clear();for(const object of buildings.objects){const tile=tileFromId(object.tileId);if(tile){if(object.kind==='workbench'){const sprite=this.add.image(tile.x,tile.y,KITCHEN_ATLAS_KEY,'workbench').setOrigin(.5,.8).setDisplaySize(90,90*296/453).setDepth(tile.y).setInteractive({useHandCursor:true});sprite.on('pointerdown',(pointer,x,y,event)=>{if(!$('build-controls').hidden)return;event?.stopPropagation?.();this.events.emit('workbench-interact',{id:object.id});});this.buildingSprites.set(object.id,sprite);continue;}if(object.kind==='fish_pond'){this.buildingSprites.set(object.id,this.add.image(tile.x,tile.y,save.calendar.season==='winter'?'pond-winter':'pond').setOrigin(.5,.5).setDisplaySize(144,144*427/768).setDepth(tile.y));continue;}const side=object.kind==='bench'&&object.orientation==='side',texture=side?'bench-side':object.kind==='planter'&&buildings.garden?.planterBeds.includes(object.id)?'garden-emptyPlanter':object.kind;const size=side?[50,68]:{bench:[74,50],lantern:[45,70],planter:[64,60],silo:[76,105]}[object.kind];const converted=texture==='garden-emptyPlanter';if(converted)size[1]=size[0]*561/658;this.buildingSprites.set(object.id,this.add.image(tile.x,tile.y,texture,converted?'content':undefined).setOrigin(.5,.8).setDisplaySize(...size).setDepth(tile.y))}}}
 drawGarden(){if(!this.gardenLayer)this.gardenLayer=createGardenLayer(this,{getBuildings:()=>buildings,getCalendar:()=>save.calendar});this.gardenLayer.render();}
 updateBodyLayer(role,base){const width=shapeFromBMI(profiles?.[role]?.bmi??null).bodyWidth,key=role==='self'?'selfBodyLayer':'partnerBodyLayer';let layer=this[key];if(!base||Math.abs(width-1)<.001){if(layer){layer.destroy();this[key]=null}if(base)base.setCrop();return}const frame=base.frame,w=frame.width,h=frame.height,split=Math.round(h*.36);base.setCrop(0,0,w,split);if(!layer)this[key]=layer=this.add.image(base.x,base.y,base.texture.key,frame.name);else if(layer.texture.key!==base.texture.key||layer.frame.name!==frame.name)layer.setTexture(base.texture.key,frame.name);layer.setOrigin(base.originX,base.originY).setPosition(base.x,base.y).setDisplaySize(base.displayWidth*width,base.displayHeight).setFlipX(base.flipX).setDepth(base.depth-.01).setVisible(base.visible).setCrop(0,split,w,h-split)}
 stopCompanionWalk(){if(this.companionWalk){this.companionWalk.destroy();this.companionWalk=null}this.partner?.setVisible(true)}
 playRigExperiment(){
  if(room||profileEditorOpen||$('dialog').open)return;
  if(this.reduceMotion.matches){toast('已启用减少动态效果，暂不播放动作试验。');return}
  interruptWorkForMovement();this.stopFarmAction();this.rigIdleSelf.setVisible(false);this.player.body.setVelocity(0,0);this.travelSpeed=0;this.actionKind='rig-experiment';this.player.setVisible(false);
  if(!this.anims.exists('rig-interact-experiment'))this.anims.create({key:'rig-interact-experiment',frames:this.anims.generateFrameNumbers('male-rig-interact',{frames:[0,1,2,3]}),frameRate:2,repeat:0});
  const sprite=this.add.sprite(this.player.x,this.player.y,'male-rig-interact').setOrigin(.5,.85).setDisplaySize(105,140).setDepth(this.player.y);this.actionSprite=sprite;sprite.once('animationcomplete',()=>this.stopFarmAction());sprite.play('rig-interact-experiment');
 }
 stopFarmAction(){if(this.walkSprite){this.walkSprite.destroy();this.walkSprite=null}if(this.actionSprite){this.actionSprite.destroy();this.actionSprite=null}this.batchPreview?.clear();this.actionKind=null;this.player?.setVisible(true)}
 showBatchPreview(plots){if(!this.batchPreview)this.batchPreview=this.add.graphics().setDepth(3);const g=this.batchPreview;g.clear();for(const p of plots){g.fillStyle(0xffefa8,.18).fillRoundedRect(p.x-22,p.y-22,44,44,8);g.lineStyle(2,0xffeaa2,.85).strokeRoundedRect(p.x-22,p.y-22,44,44,8)}}
 playFarmAction(type,plot,onComplete){const name={till:'hoe',plant:'plant',water:'water',harvest:'harvest',build:'build',adjust:'adjust'}[type];if(!name)return;this.stopFarmAction();this.actionKind=type;cancelNavigation();this.player.body.setVelocity(0,0);this.player.setAngle(0);this.facingLeft=plot.x<this.player.x;this.characterMotion.face(this.facingLeft);this.player.setTexture('male-idle-side').setFlipX(this.facingLeft);this.player.setVisible(false);const sprite=this.add.sprite(this.player.x,this.player.y,`male-${name}`).setOrigin(.5,.85).setDisplaySize(105,140).setDepth(this.player.y).setFlipX(type==='plant'?plot.x>this.player.x:plot.x<this.player.x);this.actionSprite=sprite;const frames=name==='hoe'?[0,1,2,3,2,0]:name==='water'?[0,1,2,1,3]:[0,1,2,3];if(!this.anims.exists(`farm-${name}`))this.anims.create({key:`farm-${name}`,frames:this.anims.generateFrameNumbers(`male-${name}`,{frames}),frameRate:5,repeat:0});sprite.once('animationcomplete',()=>{this.stopFarmAction();onComplete?.()});sprite.play(`farm-${name}`)}
 drawSeasonAtmosphere(time){
  if(!this.seasonGraphics||!this.scale.width||!this.scale.height)return;
  this.sourceLanterns.tick({objects:buildings.objects,tileForId:tileFromId,minute:dayClock.minute,hidden:Boolean(room)});
  const particles=this.sourceAtmosphere({season:save.calendar.season,weather:weatherForDay(save.calendar),width:this.scale.width,height:this.scale.height,timeMs:Math.max(0,time),reducedMotion:this.reduceMotion.matches});
  this.seasonParticles=particles;this.seasonGraphics.clear();
  for(const p of particles){this.seasonGraphics.fillStyle(p.color,p.alpha);if(p.kind==='rain'){this.seasonGraphics.lineStyle(1,p.color,p.alpha).lineBetween(p.x,p.y,p.x-2,p.y+p.size*2)}else if(p.kind==='snow')this.seasonGraphics.fillCircle(p.x,p.y,p.size);else this.seasonGraphics.fillEllipse(p.x,p.y,p.size*2,p.size*(p.kind==='petal'?1.2:.8));}
 }
 // Reuse the existing soil artwork, removing its painted rim only on sides
 // which meet another grid cell. No tile geometry or persisted state changes.
 createConnectedSoilTextures(){
  const source=this.textures.get('soil').getSourceImage();
  for(let mask=1;mask<16;mask++){
   const key=`soil-connected-${mask}`;if(this.textures.exists(key))continue;
   const canvas=this.textures.createCanvas(key,128,128),ctx=canvas.getContext();
   const insetX=source.width*.21,insetY=source.height*.21;
   const left=mask&8?insetX:0,top=mask&1?insetY:0;
   const right=source.width-(mask&2?insetX:0),bottom=source.height-(mask&4?insetY:0);
   ctx.drawImage(source,left,top,right-left,bottom-top,0,0,128,128);canvas.refresh();
  }
 }
 drawPlots(){if(!this.plotGraphics)return;const g=this.plotGraphics;g.clear();for(const sprite of this.soilSprites.values())sprite.setVisible(false);for(const sprite of this.plotSprites.values())sprite.setVisible(false);for(const [id,sprite] of this.cropIndicators){if(!Object.hasOwn(save.plots,id)){sprite.destroy();this.cropIndicators.delete(id)}else sprite.setVisible(false)}const list=allPlots();const soilTopology=soilEdgeTopology(list.filter(p=>soilExists(p.id)).map(p=>p.id));const selected=plotById(selectedPlot);if(selected&&!list.some(p=>p.id===selected.id))list.push(selected);for(const p of list){if(p.id===selectedPlot)g.lineStyle(2,0xfff4b6,.95).strokeRoundedRect(p.x-23,p.y-23,46,46,8);if(soilExists(p.id)){if(!this.soilSprites.has(p.id))this.soilSprites.set(p.id,this.add.image(p.x,p.y,'soil').setDisplaySize(64,64).setDepth(1));const crop=save.plots[p.id];const appearance=crop?cropPresentation(crop):null;const mask=soilTopology.get(p.id)?.mask||0;this.soilSprites.get(p.id).setTexture(mask?`soil-connected-${mask}`:'soil').setDisplaySize(mask?48:64,mask?48:64).setTint(soilIsWatered(p.id)?0xc8b19a:0xffffff).setVisible(true)}const crop=save.plots[p.id];if(!crop)continue;const appearance=cropPresentation(crop);if(!this.plotSprites.has(p.id))this.plotSprites.set(p.id,this.add.image(p.x,p.y-5,'seedling'));this.plotSprites.get(p.id).setTexture(appearance.texture).setDisplaySize(appearance.width,appearance.height).setDepth(p.y+appearance.height/2-5).setVisible(true);if(appearance.indicator){if(!this.cropIndicators.has(p.id))this.cropIndicators.set(p.id,this.add.image(p.x+18,p.y-29,'crop-thirsty').setOrigin(.5,1).setDisplaySize(20,20));this.cropIndicators.get(p.id).setTexture(appearance.indicator==='ready'?'crop-ready':'crop-thirsty').setDepth(p.y+appearance.height/2-4).setVisible(true)}}}
 update(time,delta){if(!this.player)return;this.crabPotLayer?.tick(time,this.reduceMotion.matches);for(const input of sourceSoilInputs)input.tick(delta);if(!room&&!profileEditorOpen&&!$('dialog').open)this.grassLayer?.tick(time,delta);this.fishPondLayer?.update(delta,{active:!room&&!profileEditorOpen&&!$('dialog').open});tickPendingGarden();this.outdoorLife?.tick(time,{trees:this.treeSprites,plantedTrees:[...this.plantedTreeSprites.values()],cottage:currentCottage(),pond:this.pondSprite,season:save.calendar.season,reducedMotion:this.reduceMotion.matches,paused:Boolean(room||profileEditorOpen||$('dialog').open)});if(cottageDoorway.update({position:{x:this.player.x,y:this.player.y},door:{x:currentCottage().kitchen.x,y:currentCottage().kitchen.y-35},blocked:Boolean(room||profileEditorOpen||$('dialog').open||localStateUnavailable||!$('build-controls').hidden)}))openHomeInterior();tickClock(delta);if(this.rigIdleSelf.visible){this.rigIdleSelf.setVisible(false).setCrop();if(!this.walkSprite&&!this.actionSprite)this.player.setVisible(true)}if(this.rigIdlePartner.visible){this.rigIdlePartner.setVisible(false).setCrop();if(!this.companionWalk)this.partner.setVisible(true)}for(const {subject,image,offset} of this.contactShadows||[])image.setPosition(subject.x,subject.y+offset).setDepth(subject.y-.1);if(time-(this.lastAtmosphereUpdate??-Infinity)>=80){this.drawSeasonAtmosphere(time);this.lastAtmosphereUpdate=time}$('kitchen').hidden=Math.hypot(this.player.x-currentCottage().kitchen.x,this.player.y-currentCottage().kitchen.y)>115;$('fish').hidden=Math.hypot(this.player.x-1480,this.player.y-630)>105;if(room||profileEditorOpen||$('dialog').open){if(pendingFarmWrite)pendingFarmWrite.cancelled=true;const selfPose=this.characterMotion.pose(),partnerPose=this.partnerMotion.pose();this.stopCompanionWalk();this.stopFarmAction();const selfIdle=({back:'male-idle-back',side:'male-idle-side'})[selfPose.direction]||'male',partnerIdle=({back:'female-idle-back',side:'female-idle-side'})[partnerPose.direction]||'female';if(this.player.texture.key!==selfIdle)this.player.setTexture(selfIdle);if(this.partner.texture.key!==partnerIdle)this.partner.setTexture(partnerIdle);this.player.setFlipX(selfPose.direction==='side'&&selfPose.facingLeft);this.partner.setFlipX(partnerPose.direction==='side'&&partnerPose.facingLeft);this.characterMotion.reset({x:this.player.x,y:this.player.y},{preserveDirection:true});cancelNavigation();this.player.body.setVelocity(0,0);this.travelSpeed=0;this.manualVelocity=null;this.player.setDisplaySize(105,140);this.partner.setDisplaySize(105,140);this.updateBodyLayer('self',this.player);this.updateBodyLayer('partner',this.partner);directionPointers.clear();directionKeys.clear();this.dirs={};return}const editing=Boolean(document.activeElement?.closest?.('input,textarea,select,[contenteditable]:not([contenteditable="false"])'));if(editing)for(const key of Object.values(this.keys))key.reset();let x=(this.keys.D.isDown||this.keys.RIGHT.isDown||this.dirs.right?1:0)-(this.keys.A.isDown||this.keys.LEFT.isDown||this.dirs.left?1:0),y=(this.keys.S.isDown||this.keys.DOWN.isDown||this.dirs.down?1:0)-(this.keys.W.isDown||this.keys.UP.isDown||this.dirs.up?1:0);const manualInput=Boolean(x||y);if(manualInput){interruptWorkForMovement()}else if(target){let dx=target.x-this.player.x,dy=target.y-this.player.y;if(Math.hypot(dx,dy)>(this.navigator.isWalkable(this.player.body.center)?8:0.005)){x=dx;y=dy}else{target=route.shift()||null;if(!target){destination=null;const pending=pendingFarmAction,exploreId=pendingExploration;pendingFarmAction=null;pendingExploration=null;if(pending&&pending.plotId===selectedPlot){if(pending.type==='strikeGiantCrop')strikeMapGiantCrop(pending.id);else if(pending.type==='grassAction')performGrassAction(pending.command);else if(pending.type==='fenceAction')performFenceAction(pending.command);else if(pending.type==='strikeResourceClump')strikeMapResourceClump(pending.resourceClumpId);else if(pending.type==='fish')$('fish').click();else if(pending.type==='fishFacility')openMapFishPond(pending.id);else if(pending.type==='fruitTreeAction')performFruitTreeAction(pending.command);else if(pending.type==='gatherTree')editPlayerTree('gather');else if(pending.type==='axeTree')editPlayerTree('remove');else if(pending.batch)batchFarmAction(pending.type,pending.crop);else action(pending.type,pending.crop)}else if(exploreId&&EXPLORATION_PLACES[exploreId]&&Math.hypot(this.player.x-EXPLORATION_PLACES[exploreId].x,this.player.y-EXPLORATION_PLACES[exploreId].y)<=105){this.player.body.setVelocity(0,0);this.travelSpeed=0;$('explore').click()}}}}let v=new Phaser.Math.Vector2(x,y);if(manualInput){const next=steerManualVelocity(this.manualVelocity||{x:0,y:0},{x,y},delta);this.manualVelocity=next;v.set(next.x,next.y);this.travelSpeed=v.length()}else{this.manualVelocity=null;if(v.length()){this.travelSpeed=Math.min(175,(this.travelSpeed||0)+Math.min(delta,50)*1.4);const distance=v.length();v.normalize().scale(navigationApproachSpeed(distance,this.travelSpeed))}else this.travelSpeed=0}const grassSpeed=this.grassLayer?.speedFactor({x:this.player.x,y:this.player.y})??1;const foodSpeed=activeFoodEffect?.speedFactor??1;this.player.body.setVelocity(v.x*grassSpeed*foodSpeed,v.y*grassSpeed*foodSpeed);if(target&&v.length()){const t=this.player.body.touching;this.blockedFor=(t.left||t.right||t.up||t.down)?(this.blockedFor||0)+delta:0;if(this.blockedFor>600){cancelNavigation();this.blockedFor=0;this.player.body.setVelocity(0,0);toast('前方暂时走不过去，换个方向试试。')}}else this.blockedFor=0;const motion=this.characterMotion.update({position:{x:this.player.x,y:this.player.y},movingIntent:v.length()>0&&this.player.body.velocity.length()>0,delta});this.facingLeft=motion.facingLeft;if(!motion.walking&&!this.actionSprite){const idle=({back:'male-idle-back',side:'male-idle-side'})[motion.direction]||'male';if(this.player.texture.key!==idle)this.player.setTexture(idle)}this.player.setFlipX(motion.direction==='side'&&this.facingLeft);this.player.setAngle(0);if(motion.walking&&!this.actionSprite){if(!this.walkSprite)this.walkSprite=this.add.sprite(this.player.x,this.player.y,'male-walk').setOrigin(.5,.85).setDisplaySize(105,140).play('walk-male');playWalkDirection(this.walkSprite,({back:'walk-male-back',front:'walk-male-front'})[motion.direction]||'walk-male');this.walkSprite.anims.timeScale=strideTimeScale(motion.speed,175)*(motion.speed>=174?foodSpeed:1);this.walkSprite.setPosition(this.player.x,this.player.y).setFlipX(motion.direction==='side'&&Boolean(this.facingLeft)).setDepth(this.player.y);this.player.setVisible(false)}else if(this.walkSprite){this.walkSprite.destroy();this.walkSprite=null;if(!this.actionSprite)this.player.setVisible(true)}const catX=this.cat.x;if(this.farmInterestRevision!==save.revision||this.flowerInterestBuildings!==buildings){this.farmInterestRevision=save.revision;this.flowerInterestBuildings=buildings;this.farmInterests=Object.entries(save.plots).map(([id,crop])=>{const p=plotById(id);return p&&{id,x:p.x,y:p.y,kind:crop.watered>=CROPS[crop.crop].waters?'ready':crop.wateredToday?'watered':crop.watered?'growing':'seedling'}}).filter(Boolean).concat(getPetFlowerInterests({buildings,calendar:save.calendar}))}const catFollow=this.catFollow.update({position:{x:this.cat.x,y:this.cat.y+18},leader:{x:this.player.body.center.x,y:this.player.body.center.y},now:time,delta,navigator:this.navigator,farmInterests:this.farmInterests||[]});this.cat.setPosition(catFollow.position.x,catFollow.position.y-18);if(catFollow.moving&&Math.abs(this.cat.x-catX)>.05)this.cat.setFlipX(this.cat.x<catX);else if(catFollow.lookAt&&Math.abs(catFollow.lookAt.x-this.cat.x)>4)this.cat.setFlipX(catFollow.lookAt.x<this.cat.x);
 // Blink only during a settled idle; never represent sliding as a walking animation.
 if(catFollow.moving||this.reduceMotion.matches){if(this.cat.anims.isPlaying)this.cat.anims.stop();this.cat.setFrame(0);this.catNextBlink=time+2500}
 else if(time>=this.catNextBlink&&!this.cat.anims.isPlaying){this.cat.play('cat-idle-blink');this.catNextBlink=time+4500}
const beforeX=this.partner.x,follow=this.companionFollow.update({position:{x:this.partner.x,y:this.partner.y+20},leader:{x:this.player.body.center.x,y:this.player.body.center.y},now:time,delta,navigator:this.navigator});this.partner.setPosition(follow.position.x,follow.position.y-20);const partnerMotion=this.partnerMotion.update({position:{x:this.partner.x,y:this.partner.y},movingIntent:follow.moving,delta});if(partnerMotion.walking){if(Math.abs(this.partner.x-beforeX)>.05)this.partnerFacingLeft=partnerMotion.facingLeft;if(!this.companionWalk)this.companionWalk=this.add.sprite(this.partner.x,this.partner.y,'female-walk').setOrigin(.5,.83).setDisplaySize(105,140).play('walk-female');playWalkDirection(this.companionWalk,({back:'walk-female-back',front:'walk-female-front'})[partnerMotion.direction]||'walk-female');this.companionWalk.anims.timeScale=strideTimeScale(partnerMotion.speed,105);const partnerFlip=partnerMotion.direction==='side'&&Boolean(this.partnerFacingLeft);this.companionWalk.setPosition(this.partner.x,this.partner.y).setFlipX(partnerFlip).setDepth(this.partner.y);this.partner.setVisible(false)}else{this.stopCompanionWalk();const idle=({back:'female-idle-back',side:'female-idle-side'})[partnerMotion.direction]||'female';if(this.partner.texture.key!==idle)this.partner.setTexture(idle);this.partner.setFlipX(partnerMotion.direction==='side'&&Boolean(this.partnerFacingLeft))}// A restrained idle breath keeps still characters alive without moving their feet.
 const idleBreath=this.reduceMotion.matches?1:1+Math.sin(time/1100)*.006;this.player.setDisplaySize(105,!motion.walking&&!this.actionSprite?140*idleBreath:140);this.partner.setDisplaySize(105,!partnerMotion.walking?140*(this.reduceMotion.matches?1:1+Math.sin(time/1250+1)*.006):140);this.player.setDepth(this.player.y);this.partner.setDepth(this.partner.y);this.cat.setDepth(this.cat.y);
 const useSelfRig=!this.reduceMotion.matches&&!motion.walking&&!this.actionSprite&&motion.direction==='front';
 const usePartnerRig=!this.reduceMotion.matches&&!partnerMotion.walking&&partnerMotion.direction==='front';
 if(useSelfRig){this.rigIdleSelf.setPosition(this.player.x,this.player.y).setOrigin(this.player.originX,this.player.originY).setDisplaySize(this.player.displayWidth,this.player.displayHeight).setDepth(this.player.depth).setFlipX(false).setVisible(true);this.player.setVisible(false)}
 if(usePartnerRig){this.rigIdlePartner.setPosition(this.partner.x,this.partner.y).setOrigin(this.partner.originX,this.partner.originY).setDisplaySize(this.partner.displayWidth,this.partner.displayHeight).setDepth(this.partner.depth).setFlipX(false).setVisible(true);this.partner.setVisible(false)}
 this.updateBodyLayer('self',this.actionSprite||this.walkSprite||(useSelfRig?this.rigIdleSelf:this.player));this.updateBodyLayer('partner',this.companionWalk||(usePartnerRig?this.rigIdlePartner:this.partner));if(time-(this.lastPlotInfoUpdate||0)>250){if(selectedPlot)updatePlotInfo();if(!$('build-controls').hidden){updateGatherInfo();refreshBuildPreview()}this.lastPlotInfoUpdate=time}}
}
const game=new Phaser.Game({type:Phaser.AUTO,parent:'game',width:innerWidth,height:innerHeight,backgroundColor:'#a9c689',physics:{default:'arcade'},scene:FarmScene,scale:{mode:Phaser.Scale.RESIZE,autoCenter:Phaser.Scale.CENTER_BOTH}});
// A release can be lost when switching apps or backgrounding a phone. Clear
// held controls and routes so returning to the game never resumes movement.
const directionPointers=new Map(),directionKeys=new Map();
function refreshDirection(dir){if(world)world.dirs[dir]=[...directionPointers.values(),...directionKeys.values()].includes(dir)}
function suspendControls(){if(pendingFarmWrite)pendingFarmWrite.cancelled=true;directionPointers.clear();directionKeys.clear();if(!world)return;if(world.furnitureDrag?.dragging){movingFurniture=null;updateBuildMode()}world.furnitureDrag=null;world.dirs={};for(const key of Object.values(world.keys||{}))key.reset();world.player?.body?.setVelocity(0,0);world.travelSpeed=0;world.manualVelocity=null;world.stopFarmAction();world.characterMotion?.reset({x:world.player.x,y:world.player.y},{preserveDirection:true});cancelNavigation()}
window.addEventListener('blur',suspendControls);
// Treat another tab as an independent writer. Load all snapshots before
// replacing any visible state; storage events never authorize a write.
function refreshLocalState(){
 if(!world?.player)return;
 try{
  const nextSave=store.load(),nextTerrain=terrainStore.load(),nextLegacySoil=legacySoilStore.load(),nextBuildings=buildingStore.load(),nextPaths=pathStore.load();
  const changed=JSON.stringify([save,terrain,legacySoil,buildings,paths])!==JSON.stringify([nextSave,nextTerrain,nextLegacySoil,nextBuildings,nextPaths]);
  if(!changed&&!localStateUnavailable)return;
  suspendControls();contextActions?.close();room?.close();houseConstruction?.close();if($('dialog').open)$('dialog').close();
  const furnitureChanged=JSON.stringify([buildings.objects,buildings.trees??[],buildings.originalTrees,buildings.cottage,buildings.houseDesign,buildings.resourceClumps,buildings.fences])!==JSON.stringify([nextBuildings.objects,nextBuildings.trees??[],nextBuildings.originalTrees,nextBuildings.cottage,nextBuildings.houseDesign,nextBuildings.resourceClumps,nextBuildings.fences]);
  const previousClumpObstacles=JSON.stringify(resourceClumpObstacles(effectiveResourceClumpLedger()));
  save=nextSave;terrain=nextTerrain;legacySoil=nextLegacySoil;buildings=nextBuildings;paths=nextPaths;localStateUnavailable=false;movingFurniture=null;world.cottagePreviewCache=null;
  const clumpCollisionChanged=previousClumpObstacles!==JSON.stringify(resourceClumpObstacles(effectiveResourceClumpLedger()));
  if(furnitureChanged||clumpCollisionChanged){world.refreshFurnitureCollision();world.restoreCottageSpawns(true)}updateBuildMode();sync();toast('本机其他页面的更改已更新。');
 }catch{localStateUnavailable=true;suspendControls();contextActions?.close();room?.close();houseConstruction?.close();if($('dialog').open)$('dialog').close();toast('本机存档无法读取，已暂停修改，请检查后重试。')}
}
const watchedLocalKeys=new Set([FARM_CALENDAR_SAVE_KEY,LEGACY_FARM_CALENDAR_SAVE_KEY,FARM_TERRAIN_SAVE_KEY,LEGACY_SOIL_SAVE_KEY,BUILDING_SAVE_KEY,PLAYER_PATHS_SAVE_KEY,OVERWORLD_SAVE_KEY,CALENDAR_SAVE_KEY,FISHING_SAVE_KEY,FISHING_SAVE_V2_KEY]);
window.addEventListener('storage',e=>{if(e.storageArea===localStorage&&(e.key===null||watchedLocalKeys.has(e.key)))refreshLocalState()});
document.addEventListener('visibilitychange',()=>{if(document.hidden)suspendControls();else refreshLocalState()});
// Fail closed if a snapshot could not be validated; a later valid storage event
// or returning to the page retries the read without changing the saved bytes.
document.addEventListener('click',e=>{if(localStateUnavailable&&e.target.closest?.('#till,#plant,#water,#harvest,#gather,#reclaim-soil,#clear-crop,#build-place,#build-move,#build-rotate,#build-remove,#path-place,#path-remove,#original-path-remove,#original-path-restore,#tree-plant,#tree-gather,#tree-remove,#original-tree-remove,#pet-room,#next-day')){e.preventDefault();e.stopImmediatePropagation();toast('本机存档无法读取，已暂停修改，请检查后重试。')}},true);
function applyFarmZoom(zoom){
 if(!world?.cameras?.main||room)return;
 world.cameras.main.setZoom(zoom);
 try{cameraZoomSetting.write(zoom);}catch{toast('视野已调整，本机无法保存偏好。');}
}
const farmZoomControl=bindProjectRangeOption($('camera-zoom'),{read:()=>zoomToSlider(world?.cameras?.main?.zoom??cameraZoomSetting.read()),write:value=>applyFarmZoom(sliderToZoom(value)),disabled:()=>!world?.player||Boolean(room),onRefresh:()=>{const zoom=world?.cameras?.main?.zoom??cameraZoomSetting.read();$('camera-zoom-value').textContent=`${Math.round(zoom*100)}%`;$('camera-zoom').setAttribute('aria-valuetext',`缩放 ${Math.round(zoom*100)}%，向左看得更广`);}});
$('camera-zoom').closest('details').addEventListener('toggle',()=>farmZoomControl.refresh());
bindProjectOptionButton($('toggle-zoom'),()=>{applyFarmZoom(FARM_ZOOM.default);farmZoomControl.refresh();});
bindProjectBooleanOption($('toggle-dpad'),{read:()=>!$('direction-pad').hidden,write:visible=>{const pad=$('direction-pad');pad.hidden=!visible;$('toggle-dpad').setAttribute('aria-expanded',String(visible));if(pad.hidden){directionPointers.clear();directionKeys.clear();if(world)world.dirs={}}}});
for(const b of document.querySelectorAll('[data-dir]')){
 const dir=b.dataset.dir;
 const clear=e=>{if(directionPointers.get(e.pointerId)!==dir)return;directionPointers.delete(e.pointerId);refreshDirection(dir)};
 b.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse'&&e.button!==0)return;e.preventDefault();directionPointers.set(e.pointerId,dir);if(world)world.dirs[dir]=true;interruptWorkForMovement();b.setPointerCapture(e.pointerId)});
 b.addEventListener('pointerup',clear);b.addEventListener('pointercancel',clear);b.addEventListener('lostpointercapture',clear);
 b.addEventListener('keydown',e=>{if(e.key!==' '&&e.key!=='Enter')return;e.preventDefault();const key=dir+':'+e.key;if(directionKeys.has(key))return;directionKeys.set(key,dir);refreshDirection(dir);interruptWorkForMovement()});
 b.addEventListener('keyup',e=>{if(e.key!==' '&&e.key!=='Enter')return;e.preventDefault();directionKeys.delete(dir+':'+e.key);refreshDirection(dir)});
 b.addEventListener('blur',()=>{directionKeys.delete(dir+': ');directionKeys.delete(dir+':Enter');refreshDirection(dir)});
}

function bindSourceSoilContext(p){
 for(const type of ['till','water']){
  const button=document.querySelector('#context-actions [data-context-action="'+type+'"]');if(!button)continue;
  if(!button.querySelector('small')){const detail=document.createElement('small');detail.textContent=(save.tools?.[type==='till'?'hoe':'wateringCan']??0)>0?'按住蓄力，松手使用':'轻触使用';button.querySelector('.world-context-label')?.append(detail);}
  let cancelRun=null,lastPreviewPower=-1;
  const input=createSourceSoilInput(button,{
   isValid:()=>Boolean(world&&!$('context-actions').hidden&&selectedPlot===p.id&&!room&&!profileEditorOpen&&!document.hidden&&!$('dialog').open&&!localStateUnavailable&&isAtFarmStance(p)),
   getContext:()=>{
    if(!world||$('context-actions').hidden||selectedPlot!==p.id||room||profileEditorOpen||document.hidden||$('dialog').open||localStateUnavailable||!isAtFarmStance(p)||pendingFarmAction||pendingFarmWrite||world.actionSprite&&world.actionKind!=='source-hold')return null;
    const tool=type==='till'?createSourceHoe({upgradeLevel:save.tools?.hoe??0}):createSourceWateringCan({...save.sourceTools?.wateringCan,upgradeLevel:save.tools?.wateringCan??0});
    if(type==='water'&&tool.waterLeft<=0)return null;
    return{tool,targetId:p.id,revision:save.revision,facing:sourceSoilFacing(world.player,p),expected:sceneRevisions(),modalGeneration:modalWriteGeneration,stamina:1};
   },
   onBegin:({context})=>{
    selectTool(type,{preserveSourceHold:true});cancelNavigation();world.stopFarmAction();world.player.body.setVelocity(0,0);world.travelSpeed=0;world.manualVelocity=null;
    if(context.tool.upgradeLevel>0){world.actionKind='source-hold';world.player.setVisible(false);world.actionSprite=world.add.sprite(world.player.x,world.player.y,type==='till'?'male-hoe':'male-water',0).setOrigin(.5,.85).setDisplaySize(105,140).setDepth(world.player.y).setFlipX(p.x<world.player.x);}
   },
   onPreview:({context,state})=>{
    if(lastPreviewPower===state.power)return;lastPreviewPower=state.power;
    const snapshotWorld=createSourceSoilWorld(save,{buildings:prepareBuildingSnapshotForCottage(buildings),roadTiles:paths.tiles.map(t=>t.tileId),playerPosition:{x:world.player.x,y:world.player.y}});
    const plots=soilToolTiles(sourceSoilTileForPoint(p),state.power,context.facing).map(t=>snapshotWorld.plotAt(t)).filter(q=>q&&(type==='till'?snapshotWorld.canTill(sourceSoilTileForPoint(q))&&!soilExists(q.id):soilExists(q.id)&&!soilIsWatered(q.id)&&!save.plots[q.id]?.wateredToday));
    world.showBatchPreview([...new Map(plots.map(q=>[q.id,q])).values()]);button.dataset.sourcePower=String(state.power);button.setAttribute('aria-label',(type==='till'?'开垦':'浇水')+'，蓄力'+state.power+'级，'+plots.length+'块土地，松手使用');
    const detail=button.querySelector('small');if(detail)detail.textContent='蓄力 '+state.power+' · '+plots.length+' 块，松手使用';
   },
   onRelease:({context,toolPower,isCurrent})=>new Promise(resolve=>{
    if(!isCurrent())return resolve();let finished=false;const done=()=>{if(finished)return;finished=true;cancelRun=null;resolve();};
    cancelRun=()=>{if(pendingFarmWrite)pendingFarmWrite.cancelled=true;world.stopFarmAction();done();};
    const expected=context.expected;
    world.playFarmAction(type,p,async()=>{
     const pending={cancelled:false};pendingFarmWrite=pending;
     try{await withFarmWriteLock(()=>{
      if(!isCurrent()||pending.cancelled||context.modalGeneration!==modalWriteGeneration||document.hidden||room||profileEditorOpen||$('dialog').open||selectedPlot!==p.id||!isAtFarmStance(p))throw Error('操作已取消，没有消耗水或材料。');
      const fresh=store.load(),freshTerrain=terrainStore.load(),freshLegacy=legacySoilStore.load(),freshBuildings=buildingStore.load(),freshPaths=pathStore.load();
      if(fresh.revision!==expected.farm||freshTerrain.revision!==expected.terrain||freshLegacy.revision!==expected.legacy||freshBuildings.revision!==expected.buildings||freshPaths.revision!==expected.paths)throw Error('农场已变化，请重新使用工具。');
      save=fresh;terrain=freshTerrain;legacySoil=freshLegacy;buildings=freshBuildings;paths=freshPaths;
      save=store.commit({...sourceSoilCommand(type,p,toolPower),facing:context.facing},{expectedRevision:expected.farm,sourceToolContext:grassContextSnapshot()});
      terrain=terrainStore.load();legacySoil=legacySoilStore.load();sync();toast(type==='till'?'土地开垦好了。':'浇水完成 · 水壶剩余 '+Math.max(0,save.sourceTools.wateringCan.waterLeft));
     });contextActions.close();}catch(error){refreshLocalState();toast(error.message||'工具操作未保存。');}finally{if(pendingFarmWrite===pending)pendingFarmWrite=null;done();}
    });
   }),
   onCancel:()=>{if(cancelRun)cancelRun();else if(world?.actionKind==='source-hold')world.stopFarmAction();world?.batchPreview?.clear();},
   onError:error=>toast(error.message||'工具操作已取消。')
  });sourceSoilInputs.push(input);
 }
}

function sourceSoilCommand(type,p,toolPower=0){return {type:'sourceSoilTool',tool:type==='till'?'hoe':'wateringCan',tile:sourceSoilTileForPoint(p),toolPower,facing:sourceSoilFacing(world.player,p)};}
function playCheckedCropAction(type,p,crop){
 const expected={farm:save.revision,terrain:terrain.revision,legacy:legacySoil.revision,buildings:buildings.revision,paths:paths.revision};
 world.playFarmAction(type,p,async()=>{
  const pending={cancelled:false};pendingFarmWrite=pending;
  try{await withFarmWriteLock(()=>{
   if(pending.cancelled||document.hidden||room||profileEditorOpen||$('dialog').open||selectedPlot!==p.id||!isAtFarmStance(p))throw Error('操作已取消，请重新选择土地。');
   const fresh=store.load(),freshTerrain=terrainStore.load(),freshLegacy=legacySoilStore.load(),freshBuildings=buildingStore.load(),freshPaths=pathStore.load();
   if(freshPaths.revision!==expected.paths||fresh.revision!==expected.farm||freshTerrain.revision!==expected.terrain||freshLegacy.revision!==expected.legacy||freshBuildings.revision!==expected.buildings)throw Error('农场已变化，请重新操作。');
   save=fresh;terrain=freshTerrain;legacySoil=freshLegacy;buildings=freshBuildings;paths=freshPaths;
   const problem=preflightCropAction(type,p,crop);if(problem)throw Error(problem);
   action(type,crop,true);
  })}catch(e){refreshLocalState();toast(e.message||'操作未保存。')}finally{if(pendingFarmWrite===pending)pendingFarmWrite=null}
 });
}
function preflightCropAction(type,p,crop){
 if(save.worldSigns?.signs.some(s=>s.tileId===p.id))return '这里有标牌，请先收回。';
 if(save.storageChests?.chests.some(c=>c.tileId===p.id))return '这里有储物箱，请先移开。';
 if(giantCropOccupiedPlots(save.giantCrops).some(q=>q.id===p.id))return '巨型作物占用了这片耕地，先用斧头收获。';
 if(grassAt(p))return '先用镰刀清理牧草，再开垦或播种。';
 if(fruitTreeAt(p))return '这里已有果树，请先清理树木和树桩。';
 const plot=save.plots[p.id];
 if(fenceOccupiedPlots(buildings?.fences).some(q=>Math.abs(q.x-p.x)<FARM_CELL&&Math.abs(q.y-p.y)<FARM_CELL))return '这里有围栏或木门，请先拆除再使用土地。';
 if(type==='till'&&resourceClumpObstacles(effectiveResourceClumpLedger()).some(r=>p.x+FARM_CELL/2>r.x&&p.x-FARM_CELL/2<r.x+r.width&&p.y+FARM_CELL/2>r.y&&p.y-FARM_CELL/2<r.y+r.height))return '这里有天然矿石，请先使用镐开采。';
 if(type==='till'&&[...gardenOccupiedPlots(buildings.garden),...gardenReservedPlots()].some(q=>Math.abs(q.x-p.x)<FARM_CELL&&Math.abs(q.y-p.y)<FARM_CELL))return '这里有花株或采种花丛，不能开垦。';
 if(type==='till'){
  if(pathOccupiesRect(paths,{x:p.x-FARM_CELL/2,y:p.y-FARM_CELL/2,width:FARM_CELL,height:FARM_CELL}))return '这里有玩家铺设的道路，请先移除。';
  if(treeObstacles(buildings.trees??[]).some(r=>r.x<p.x+FARM_CELL/2&&r.x+r.width>p.x-FARM_CELL/2&&r.y<p.y+FARM_CELL/2&&r.y+r.height>p.y-FARM_CELL/2))return '这里有树木。';
  if(plotOverlapsFurniture(p,buildings.objects))return '这里有家具，请先收回。';
  if(soilExists(p.id))return '这块土地已经开垦。';
  // Old fields are not aligned to the newer 48-pixel grid. Compare their
  // footprints, not just their different identifiers, before opening soil.
  if(p.id.startsWith('tile-')&&legacyPlots.some(q=>soilExists(q.id)&&Math.abs(p.x-q.x)<FARM_CELL&&Math.abs(p.y-q.y)<FARM_CELL))return '这里与旧耕地重叠，请选择旁边的草地。';
  if(!canTill(p,buildings.originalTrees,buildings.removedOriginalTiles,currentCottage()))return '这里只能走路或休息，不能开垦。';
  return null;
 }
 if(!soilExists(p.id))return '先锄地，再播种。';
 if(type==='plant'){
  if(plot)return '这块地已种植。';
  if(!CROPS[crop]||save.inventory[CROPS[crop].seed]<1)return '种子不足。';
 }else if(type==='water'||type==='harvest'){
  if(type==='water'&&!plot)return soilIsWatered(p.id)?'这块土地已经湿润。':null;
  if(!plot)return '这块地还没有作物。';
  const ready=plot.watered>=CROPS[plot.crop].waters;
  if(type==='water'&&plot.wateredToday)return '今天已经浇过水了。';
  if(type==='harvest'&&!ready)return '作物还没有成熟。';
 }
 return null;
}
function action(type,crop=currentCrop,finish=false){if(!world)return;const p=plotById(selectedPlot);if(!p){toast('先点击一块草地或已种植的地块。');return}if(world.actionSprite||pendingFarmAction||(!finish&&pendingFarmWrite)){toast('正在操作，请稍等。');return}if(!isAtFarmStance(p)){cancelNavigation();try{save=store.load();terrain=terrainStore.load();legacySoil=legacySoilStore.load();buildings=buildingStore.load();paths=pathStore.load();sync();const problem=preflightCropAction(type,p,crop);if(problem){toast(problem);return}}catch(e){toast(e.message||'农田暂时无法读取。');return}if(approachPlot(p)){pendingFarmAction={type,plotId:p.id,crop};toast('正在走向土地，靠近后开始操作。')}return}cancelNavigation();try{save=store.load();terrain=terrainStore.load();legacySoil=legacySoilStore.load();buildings=buildingStore.load();paths=pathStore.load();sync()}catch(e){toast(e.message);return}if(type==='till'){try{buildings=buildingStore.load()}catch(e){toast(e.message);return}try{if(plotOverlapsFurniture(p,buildings.objects)){toast('这里有家具，请先收回。');return}}catch{toast('无法确认家具位置，请稍后再试。');return}if(soilExists(p.id)){toast('这块土地已经开垦。');return}if(!canTill(p,buildings.originalTrees,buildings.removedOriginalTiles,currentCottage())){toast('这里只能走路或休息，不能开垦。');return}if(!finish){playCheckedCropAction('till',p,crop);toast('正在开垦土地。');return}try{if(!commit(sourceSoilCommand('till',p)))return;terrain=terrainStore.load();legacySoil=legacySoilStore.load();if(!soilExists(p.id)){const tile=sourceSoilTileForPoint(p);selectedPlot=`tile-${tile.x}-${tile.y}`;}sync();toast('土地开垦好了，可以播种。')}catch(e){toast(e.message);if(e.code==='REVISION_CONFLICT')terrain=terrainStore.load()}return}if(!soilExists(p.id)){toast('先锄地，再播种。');return}if(type==='plant'&&!finish){if(save.plots[p.id]){toast('这块地已种植。');return}if(!CROPS[crop]||save.inventory[CROPS[crop].seed]<1){toast('种子不足。');return}playCheckedCropAction('plant',p,crop);toast('正在播种。');return}if(type==='water'&&!finish){if(save.sourceTools&&save.sourceTools.wateringCan.waterLeft<=0){toast('水壶空了，走到池塘边装满水壶再来。');return;}const plot=save.plots[p.id];if(!plot&&soilIsWatered(p.id)){toast('这块土地已经湿润。');return}if(plot?.wateredToday){toast('今天已经浇过水了。');return}playCheckedCropAction('water',p,crop);toast('正在浇水。');return}if(type==='harvest'&&!finish){const plot=save.plots[p.id];if(!plot){toast('这块地还没有作物。');return}if(plot.watered<CROPS[plot.crop].waters){toast('作物还没有成熟。');return}playCheckedCropAction('harvest',p,crop);toast('正在收获。');return}let command=type==='water'?sourceSoilCommand('water',p):type==='plant'?{type,plotId:p.id,crop}:{type,plotId:p.id};const harvested=type==='harvest'?save.plots[p.id]?.crop:null;const harvestAmount=harvested?harvestYield(harvested,save.calendar.season):0;if(commit(command)){toast(type==='plant'?'种子种好了。':type==='water'?'浇过水了。':`收获了 ${harvestAmount} 个作物。${harvested&&CROPS[harvested].regrowDays?'植株会再次结果。':''}`)} }
// Range mode is restricted to soil the character can reach from the current
// stance. The single store commit keeps a batch atomic and animation cancellable.
$('farm-batch').onclick=()=>{farmBatchMode=!farmBatchMode;$('farm-batch').setAttribute('aria-pressed',String(farmBatchMode));$('farm-batch').textContent=farmBatchMode?'范围：身边':'范围：单块';updatePlotInfo();toast(farmBatchMode?'范围操作：照料身边可触及的土地。':'已切换为单块操作。')};
function batchFarmAction(type,crop=currentCrop){
 if(type==='till'||type==='water'){action(type,crop);return;} // source base tools affect one tile; upgrades use source charge geometry
 if(localStateUnavailable||!world||world.actionSprite||pendingFarmAction||pendingFarmWrite){toast('正在操作或农场不可用，请稍后再试。');return}
 try{
  save=store.load();terrain=terrainStore.load();legacySoil=legacySoilStore.load();buildings=buildingStore.load();paths=pathStore.load();sync();
  const anchor=plotById(selectedPlot);if(!anchor){toast('先选择一块土地。');return}
  if(!isAtFarmStance(anchor)){cancelNavigation();if(approachPlot(anchor)){pendingFarmAction={type,plotId:anchor.id,crop,batch:true};toast('正在走向土地，靠近后开始范围操作。')}return}
  const nearby=type==='till'?[-1,0,1].flatMap(dy=>[-1,0,1].map(dx=>tileAt(anchor.x+dx*FARM_CELL,anchor.y+dy*FARM_CELL))).filter(Boolean):allPlots();
  // The character stands beside the selected tile. Requiring the exact
  // single-tile stance for every neighbour made the range contain one tile.
  const inBatchReach=p=>Math.hypot(p.x-world.player.x,p.y-world.player.y)<=112;
  let candidates=nearby.filter(p=>Math.abs(p.x-anchor.x)<=48&&Math.abs(p.y-anchor.y)<=48&&inBatchReach(p)&&!preflightCropAction(type,p,crop));
  // Never consume more seeds than available; the selected tile has priority.
  candidates.sort((a,b)=>Number(b.id===anchor.id)-Number(a.id===anchor.id)||a.id.localeCompare(b.id));
  if(type==='plant')candidates=candidates.slice(0,save.inventory[CROPS[crop].seed]);
  if(!candidates.length){toast('身边没有可进行此操作的地块。');return}
  const ids=candidates.map(p=>p.id),expected=sceneRevisions();
  cancelNavigation();world.playFarmAction(type,anchor,async()=>{
   const pending={cancelled:false};pendingFarmWrite=pending;
   try{await withFarmWriteLock(()=>{
    if(pending.cancelled||document.hidden||room||profileEditorOpen||$('dialog').open||selectedPlot!==anchor.id||!isAtFarmStance(anchor))throw Error('操作已取消，请重新选择土地。');
    save=store.load();terrain=terrainStore.load();legacySoil=legacySoilStore.load();buildings=buildingStore.load();paths=pathStore.load();
    if(save.revision!==expected.farm||terrain.revision!==expected.terrain||legacySoil.revision!==expected.legacy||buildings.revision!==expected.buildings||paths.revision!==expected.paths)throw Error('农场已变化，请重新操作。');
    for(const p of candidates)if(!inBatchReach(p)||preflightCropAction(type,p,crop))throw Error('土地状态已变化，请重新操作。');
    if(type==='till')terrain=terrainStore.tillMany(ids,{expectedRevision:expected.terrain});
    else {const command=type==='plant'?{type:'plantPlots',plotIds:ids,crop}:{type:type==='water'?'waterPlots':'harvestPlots',plotIds:ids};save=store.commit(command,{expectedRevision:expected.farm});}
    sync();toast(`已${type==='till'?'开垦':type==='plant'?'播种':type==='water'?'浇水':'收获'} ${ids.length} 块土地。`);
   })}catch(e){refreshLocalState();toast(e.message||'操作未保存。')}finally{if(pendingFarmWrite===pending)pendingFarmWrite=null}
  });world.showBatchPreview(candidates);toast(`正在照料身边 ${ids.length} 块土地。`);
 }catch(e){toast(e.message||'农田暂时无法读取。')}
}
for(const type of ['till','plant','water'])$(type).onclick=()=>selectTool(type);
$('harvest').onclick=()=>farmBatchMode?batchFarmAction('harvest'):action('harvest');
$('tool-hand').onclick=()=>selectTool('hand');
// Stones are decorative pickup points, not new solid obstacles. Hide a point
// if an older farm or furniture save already occupies its footprint.
function resourceNodeVisible(node){return node.kind==='wood'?activeOriginalTreeResourceNodes(buildings.originalTrees).some(id=>RESOURCE_NODES[id]===node):(!allPlots().some(p=>Math.hypot(p.x-node.x,p.y-node.y)<65)&&!buildings.objects.some(o=>{const p=tileFromId(o.tileId);return p&&Math.hypot(p.x-node.x,p.y-node.y)<65}))}
function nearestResource(){if(!world?.player)return null;return Object.entries(RESOURCE_NODES).filter(([,node])=>resourceNodeVisible(node)).map(([id,node])=>({id,node,distance:Math.hypot(world.player.x-node.x,world.player.y-node.y)})).sort((a,b)=>a.distance-b.distance)[0]||null}
function updateGatherInfo(){const el=$('gather-info');if(!el||!save||!buildings)return;const near=nearestResource();let text='走近树木或石料堆拾取材料';if(near&&near.distance<=100){const wait=Math.max(0,(buildings.resourceReadyDays[near.id]??0)-resourceDay(save.calendar));text=`附近：${near.node.kind==='wood'?'落枝':'石料'} · ${wait?`还需 ${wait} 天恢复`:'可以拾取'}`}if(el.textContent!==text)el.textContent=text}
function sceneRevisions(){return {farm:save.revision,terrain:terrain.revision,legacy:legacySoil.revision,buildings:buildings.revision,paths:paths.revision}}
async function commitSceneChange(expected,validate,mutate){
 const pending={cancelled:false};pendingFarmWrite=pending;
 try{await withFarmWriteLock(()=>{
  if(pending.cancelled||document.hidden||room||profileEditorOpen||$('dialog').open)throw Error('操作已取消，请重新操作。');
  save=store.load();terrain=terrainStore.load();legacySoil=legacySoilStore.load();buildings=buildingStore.load();paths=pathStore.load();
  if(paths.revision!==expected.paths||save.revision!==expected.farm||terrain.revision!==expected.terrain||legacySoil.revision!==expected.legacy||buildings.revision!==expected.buildings)throw Error('场景已变化，请重新操作。');
  validate();mutate();
 })}catch(e){toast(e.message||'操作未保存。');try{refreshLocalState()}catch{}}finally{if(pendingFarmWrite===pending)pendingFarmWrite=null}
}
function gatherResource(selectedId){
 if(!world||world.actionSprite||pendingFarmAction||pendingFarmWrite){toast('正在操作，请稍等。');return}
 try{save=store.load();terrain=terrainStore.load();legacySoil=legacySoilStore.load();buildings=buildingStore.load();sync();
  const node=selectedId&&Object.hasOwn(RESOURCE_NODES,selectedId)?RESOURCE_NODES[selectedId]:null;
  const near=node&&resourceNodeVisible(node)?{id:selectedId,node,distance:Math.hypot(world.player.x-node.x,world.player.y-node.y)}:selectedId?null:nearestResource();if(!near||near.distance>100){toast('走近标记的树木或石料堆。');return}
  const wait=(buildings.resourceReadyDays[near.id]??0)-resourceDay(save.calendar);if(wait>0){toast(`这里需要再休息 ${wait} 天。`);return}
  const id=near.id,expected=sceneRevisions();
  world.playFarmAction('harvest',near.node,()=>commitSceneChange(expected,()=>{
   const node=RESOURCE_NODES[id];if($('build-controls').hidden||Math.hypot(world.player.x-node.x,world.player.y-node.y)>100)throw Error('位置已改变，请走近材料。');
   if(!resourceNodeVisible(node))throw Error('这里已有农田或家具，暂时无法拾取。');
  },()=>{const node=RESOURCE_NODES[id];buildings=buildingStore.commit({type:'gather',nodeId:id},{expectedRevision:expected.buildings,calendar:save.calendar,playerPosition:{x:world.player.x,y:world.player.y}});sync();toast(`拾取了 ${node.amount} 份${node.kind==='wood'?'木材':'石材'}。`)}));toast('正在拾取材料。');
 }catch(e){toast(e.message)}
}
$('gather').onclick=()=>gatherResource();
async function editPlayerPath(type){
 const p=plotById(selectedPlot);
 if(!p||!p.id.startsWith('tile-')||!world||world.actionSprite||pendingFarmAction||pendingFarmWrite){toast('先选择附近的草地，等待当前操作结束。');return}
 if(Math.hypot(world.player.x-p.x,world.player.y-p.y)>=95){toast('请先走近选择的位置。');return}
 try{
  save=store.load();terrain=terrainStore.load();legacySoil=legacySoilStore.load();buildings=buildingStore.load();paths=pathStore.load();
  const expected=sceneRevisions();
  world.playFarmAction('build',p,()=>commitSceneChange(expected,()=>{
   if($('build-controls').hidden||selectedPlot!==p.id||Math.hypot(world.player.x-p.x,world.player.y-p.y)>=95)throw Error('位置已改变，请重新选择。');
  },()=>{
   const obstacles=[...treeObstacles(buildings.trees??[]),...resourceClumpObstacles(effectiveResourceClumpLedger())];
   paths=pathStore.commit(type==='place'?{type:'place',tileId:p.id,style:'stone'}:{type:'remove',tileId:p.id},{expectedRevision:expected.paths,plots:allPlots(),furniture:buildings.objects,obstacles,originalTrees:buildings.originalTrees,removedOriginalTiles:buildings.removedOriginalTiles,cottageLayout:currentCottage()});
   sync();toast(type==='place'?'石路已铺好。':'玩家铺设的石路已移除。');
  }));toast(type==='place'?'正在铺设石路。':'正在整理道路。');
 }catch(e){toast(e.message||'道路操作未保存。')}
}
$('path-place').onclick=()=>editPlayerPath('place');
$('path-remove').onclick=()=>editPlayerPath('remove');
// Restoration must be clear of every current local world occupant, including
// legacy plots and actor feet. Player-laid paths are checked by the store.
function originalPathOccupants(){
 const square=(x,y,r)=>({x:x-r,y:y-r,width:r*2,height:r*2});
 return [
  ...allPlots().map(p=>square(p.x,p.y,FARM_CELL/2)),
  ...furnitureObstacles(buildings.objects),
  ...treeObstacles(buildings.trees??[]),
  ...visibleOriginalTrees(buildings.originalTrees).map(t=>square(t.x,t.y,55)),
  ...worldBlockers().map(([x,y,w,h])=>({x:x-w/2,y:y-h/2,width:w,height:h})),
  ...Object.values(RESOURCE_NODES).filter(resourceNodeVisible).map(n=>square(n.x,n.y,35)),
  ...Object.values(buildActors()).map(a=>square(a.x,a.y,a.radius))
 ];
}
function editInitialPath(type){
 const p=plotById(selectedPlot);
 if(!p||!p.id.startsWith('tile-')||!world||world.actionSprite||pendingFarmAction||pendingFarmWrite){toast('先选择附近的道路，等待当前操作结束。');return}
 if(Math.hypot(world.player.x-p.x,world.player.y-p.y)>=95){toast('请先走近选择的位置。');return}
 try{
  save=store.load();terrain=terrainStore.load();legacySoil=legacySoilStore.load();buildings=buildingStore.load();paths=pathStore.load();
  const expected=sceneRevisions();
  world.playFarmAction('build',p,()=>commitSceneChange(expected,()=>{
   if($('build-controls').hidden||selectedPlot!==p.id||Math.hypot(world.player.x-p.x,world.player.y-p.y)>=95)throw Error('位置已改变，请重新选择道路。');
  },()=>{
   buildings=buildingStore.commit({type:type==='removeOriginal'?'removeOriginalPath':'restoreOriginalPath',tileId:p.id},{expectedRevision:expected.buildings,originalOccupied:type==='restoreOriginal'?originalPathOccupants():undefined,playerPaths:paths});
   syncAfterSave();toast(type==='removeOriginal'?'原有道路已移除。':'原有道路已恢复。');
  }));toast(type==='removeOriginal'?'正在移除道路。':'正在恢复道路。');
 }catch(e){toast(e.message||'道路操作未保存。')}
}
$('original-path-remove').onclick=()=>editInitialPath('removeOriginal');
$('original-path-restore').onclick=()=>editInitialPath('restoreOriginal');

function editPlayerTree(type){
 if(type==='plant'&&$('tree-kind').value==='fruit:cherry')return performFruitTreeAction({type:'plant',dataId:'cherry',tileId:selectedPlot});
 const chosen=fruitTreeAt(plotById(selectedPlot));if(chosen&&type!=='plant')return performFruitTreeAction(type==='gather'?{type:'shake',id:chosen.id}:{type:'tool',id:chosen.id,tool:'axe'});
 const p=plotById(selectedPlot);
 if(!p||!p.id.startsWith('tile-')||!world||world.actionSprite||pendingFarmAction||pendingFarmWrite){toast('先选择附近的草地，等待当前操作结束。');return}
 try{
  save=store.load();terrain=terrainStore.load();legacySoil=legacySoilStore.load();buildings=buildingStore.load();paths=pathStore.load();
  const tree=(buildings.trees??[]).find(t=>t.tileId===p.id);
  if(type!=='plant'&&!tree){toast('请选择自己种下的树木。');return}

 if(Math.hypot(world.player.x-p.x,world.player.y-p.y)>=95){if(type!=='plant'){cancelNavigation();if(approachPlot(p)){pendingFarmAction={type:type==='gather'?'gatherTree':'axeTree',plotId:p.id};toast('正在走向树木，靠近后拾取落枝。')}}else toast('请先走近选择的位置。');return}
  const command=type==='plant'?{type:'plantTree',kind:$('tree-kind').value,tileId:p.id}:{type:type==='gather'?'gatherTree':'removeTree',id:tree.id},expected=sceneRevisions();
  world.playFarmAction(type==='gather'?'harvest':'build',p,()=>commitSceneChange(expected,()=>{
   if((type==='plant'&&$('build-controls').hidden)||selectedPlot!==p.id||Math.hypot(world.player.x-p.x,world.player.y-p.y)>=95)throw Error('位置已改变，请重新选择。');
   if(type==='plant'){
    const [rect]=treeObstacles([{id:'candidate',tileId:p.id}]);
    if(Object.values(buildActors()).some(a=>a.x>=rect.x-a.radius&&a.x<=rect.x+rect.width+a.radius&&a.y>=rect.y-a.radius&&a.y<=rect.y+rect.height+a.radius))throw Error('先让人物和团团离开种树的位置。');
   }
  },()=>{
   buildings=buildingStore.commit(command,{expectedRevision:expected.buildings,occupiedPlots:allPlots(),roadTiles:paths.tiles.map(t=>t.tileId),calendar:save.calendar,playerPosition:{x:world.player.x,y:world.player.y}});
   world.refreshFurnitureCollision();sync();toast(type==='plant'?'树种已经种下。':type==='gather'?'摇过树木，掉落物已收进背包。':'斧头命中了树木，倒伏后结算树冠木材。');
  }));toast(type==='plant'?'正在种树。':type==='gather'?'正在拾取落枝。':'正在收回树木。');
 }catch(e){toast(e.message||'树木操作未保存。')}
}
$('tree-plant').onclick=()=>editPlayerTree('plant');
$('tree-gather').onclick=()=>editPlayerTree('gather');
$('tree-remove').onclick=()=>editPlayerTree('remove');
$('original-tree-remove').onclick=()=>{
 if(!world||world.actionSprite||pendingFarmAction||pendingFarmWrite){toast('正在操作，请稍等。');return}
 try{
  save=store.load();terrain=terrainStore.load();legacySoil=legacySoilStore.load();buildings=buildingStore.load();paths=pathStore.load();
  const tree=visibleOriginalTrees(buildings.originalTrees).map(t=>({...t,distance:Math.hypot(world.player.x-t.x,world.player.y-t.y)})).sort((a,b)=>a.distance-b.distance)[0];
  if(!tree||tree.distance>100){toast('请先走近要移除的原有树木。');return}
  const expected=sceneRevisions();
  world.playFarmAction('build',tree,()=>commitSceneChange(expected,()=>{
   if($('build-controls').hidden||Math.hypot(world.player.x-tree.x,world.player.y-tree.y)>100)throw Error('位置已改变，请重新走近树木。');
   if(!visibleOriginalTrees(buildings.originalTrees).some(t=>t.id===tree.id))throw Error('这棵树已经移除。');
  },()=>{
   buildings=buildingStore.commit({type:'removeOriginalTree',id:tree.id},{expectedRevision:expected.buildings,playerPosition:{x:world.player.x,y:world.player.y}});
   world.refreshFurnitureCollision();sync();toast('树木已移除，获得 3 份木材。');
  }));toast('正在整理附近的树木。');
 }catch(e){toast(e.message||'树木操作未保存。')}
};



// Companion and cat are currently sprites rather than physics bodies; use
// conservative foot positions until their collision bodies are introduced.
function furnitureOccupiedByActors(object){return Object.values(buildActors()).some(actor=>furnitureOverlapsActor([object],actor,actor.radius))}
function refreshBuildPreview(){
 if(!world?.player||!buildings)return;$('cottage-place').hidden=true;const open=!$('build-controls').hidden,p=plotById(selectedPlot);
 $('reclaim-soil').hidden=!(open&&p&&(terrain.tiles.includes(p.id)!==legacySoil.plots.includes(p.id))&&!Object.hasOwn(save.plots,p.id));
 $('reclaim-soil').textContent=p&&legacySoil.plots.includes(p.id)?'整理旧耕地':'恢复草地';
 $('clear-crop').hidden=!(open&&p&&Object.hasOwn(save.plots,p.id));
 if(!world.buildPreviewGraphics)world.buildPreviewGraphics=world.add.graphics();
 if(!open||!p||!p.id.startsWith('tile-')){world.buildPreviewGraphics.clear();world.buildPreviewSprite?.setVisible(false);if($('build-preview-info').textContent!=='选择地面查看摆放预览')$('build-preview-info').textContent='选择地面查看摆放预览';return}
 if(cottagePreview){
  const snapshot=prepareBuildingSnapshotForCottage(buildings);
  const actors=Object.values(buildActors()),key=JSON.stringify([p.id,sceneRevisions(),actors]);
  if(world.cottagePreviewCache?.key!==key)world.cottagePreviewCache={key,result:previewCottagePlacement({x:p.x,y:p.y},{plots:allPlots(),buildings:snapshot,paths,actors,resources:Object.values(RESOURCE_NODES).filter(resourceNodeVisible).map(node=>({x:node.x,y:node.y,radius:35}))})};
  const result=world.cottagePreviewCache.result;
  const active=currentCottage(),area=active.protectedArea,dx=p.x-active.sprite.x,dy=p.y-active.sprite.y,color=result.ok?0x82c991:0xe78674,g=world.buildPreviewGraphics;
  g.clear().fillStyle(color,.18).fillRect(area.left+dx,area.top+dy,area.right-area.left,area.bottom-area.top).lineStyle(2,color,.9).strokeRect(area.left+dx,area.top+dy,area.right-area.left,area.bottom-area.top).setDepth(p.y+1);
  if(!world.buildPreviewSprite)world.buildPreviewSprite=world.add.image(p.x,p.y,'cottage');
  world.buildPreviewSprite.setPosition(p.x,p.y).setTexture(houseExteriorTexture(world,save.calendar.season==='winter'?'cottage-winter':'cottage',buildings.houseDesign??DEFAULT_HOUSE_DESIGN)).setOrigin(.5,1).setDisplaySize(currentCottage().sprite.width,currentCottage().sprite.height).setAlpha(.55).setTint(result.ok?0xffffff:0xffaaaa).setDepth(p.y+2).setVisible(true);
  $('cottage-place').hidden=false;$('cottage-place').disabled=!result.ok||Boolean(pendingFarmWrite||world.actionSprite);$('build-preview-info').textContent=result.ok?'占地和通行检查通过 · 确认后移动主屋与厨房':result.message;return;
 }
 const selectedFruit=fruitTreeAt(p);if(selectedFruit){world.buildPreviewGraphics.clear();world.buildPreviewSprite?.setVisible(false);$('build-preview-info').textContent=fruitTreeDescription(selectedFruit);return;}
 const selectedTree=(buildings.trees??[]).find(t=>t.tileId===p.id);if(selectedTree){world.buildPreviewGraphics.clear();world.buildPreviewSprite?.setVisible(false);$('build-preview-info').textContent=treeDescription(selectedTree);return}
 const selectedPath=paths.tiles.find(path=>path.tileId===p.id);if(selectedPath){world.buildPreviewGraphics.clear();world.buildPreviewSprite?.setVisible(false);$('build-preview-info').textContent=selectedPath.style==='wood'?'玩家木路 · 素材尚未接入，可移除':'玩家石路 · 可移除';return}
 const selectedObject=!movingFurniture?buildings.objects.find(o=>o.tileId===p.id):null;
 if(selectedObject){world.buildPreviewGraphics.clear();world.buildPreviewSprite?.setVisible(false);const text=selectedObject.kind==='bench'?'已选中长椅 · 可移动、旋转或收回':'已选中家具 · 可移动或收回';if($('build-preview-info').textContent!==text)$('build-preview-info').textContent=text;return}
 if($('road-category').open&&!movingFurniture){
  const result=checkPathPlacement(p.id,{plots:allPlots(),furniture:buildings.objects,obstacles:[...treeObstacles(buildings.trees??[]),...resourceClumpObstacles(effectiveResourceClumpLedger())],originalTrees:buildings.originalTrees,removedOriginalTiles:buildings.removedOriginalTiles,cottageLayout:currentCottage()});
  const color=result.ok?0x82c991:0xe78674,g=world.buildPreviewGraphics;g.clear().fillStyle(color,.24).fillRoundedRect(p.x-23,p.y-23,46,46,7).lineStyle(2,color,.95).strokeRoundedRect(p.x-23,p.y-23,46,46,7).setDepth(p.y+1);
  if(!world.buildPreviewSprite)world.buildPreviewSprite=world.add.image(p.x,p.y,'cobble');world.buildPreviewSprite.setPosition(p.x,p.y).setTexture('cobble').setOrigin(.5,.5).setDisplaySize(46,46).setAlpha(.7).setTint(result.ok?0xffffff:0xffaaaa).setDepth(p.y+2).setVisible(true);
  $('build-preview-info').textContent=result.ok?'可以铺设石路 · 走近后操作':result.message;return;
 }
 if($('tree-category').open&&!movingFurniture){
  if($('tree-kind').value==='fruit:cherry'){previewFruitTree(p);return;}
  const result=checkTreePlacement(p.id,{trees:buildings.trees??[],objects:buildings.objects,occupiedPlots:allPlots(),roadTiles:paths.tiles.map(t=>t.tileId),originalTrees:buildings.originalTrees,removedOriginalTiles:buildings.removedOriginalTiles,cottageLayout:currentCottage()});
  const [rect]=treeObstacles([{id:'candidate',tileId:p.id}]),occupied=Object.values(buildActors()).some(a=>a.x>=rect.x-a.radius&&a.x<=rect.x+rect.width+a.radius&&a.y>=rect.y-a.radius&&a.y<=rect.y+rect.height+a.radius),cost=TREE_TYPES[$('tree-kind').value]?.woodCost,affordable=Number.isSafeInteger(cost)&&buildings.materials.wood>=cost,ok=result.ok&&!occupied&&affordable,color=ok?0x82c991:0xe78674,g=world.buildPreviewGraphics;
  $('build-preview-info').textContent=occupied?'先让人物和团团离开种树的位置。':!result.ok?result.message:!affordable?'木材不足。':'可以种树 · 走近后操作';
  g.clear().fillStyle(color,.24).fillRoundedRect(p.x-23,p.y-23,46,46,7).lineStyle(2,color,.95).strokeRoundedRect(p.x-23,p.y-23,46,46,7).setDepth(p.y+1);
  if(!world.buildPreviewSprite)world.buildPreviewSprite=world.add.image(p.x,p.y,'seedling');world.buildPreviewSprite.setPosition(p.x,p.y).setTexture('seedling').setOrigin(.5,.9).setDisplaySize(38,39.52).setAlpha(.75).setTint(ok?0xffffff:0xffaaaa).setDepth(p.y+2).setVisible(true);return;
 }
 const source=movingFurniture?buildings.objects.find(o=>o.id===movingFurniture):null;
 const command=movingFurniture?{type:'move',id:movingFurniture,tileId:p.id}:{type:'place',kind:$('build-kind').value,tileId:p.id};
 const actors=buildActors();
 const result=previewBuildPlacement({command,buildings,occupiedPlots:allPlots(),actors,removedOriginalTiles:buildings.removedOriginalTiles,cottageLayout:currentCottage()});const kind=source?.kind||$('build-kind').value;
 const near=Math.hypot(world.player.x-p.x,world.player.y-p.y)<95;
 const message=result.ok?(near?(movingFurniture?'可以放置 · 点击放到这里':'可以放置 · 点击放置家具'):'可以放置 · 走近后操作'):result.message;if($('build-preview-info').textContent!==message)$('build-preview-info').textContent=message;
 const color=result.ok?0x82c991:0xe78674,g=world.buildPreviewGraphics;g.clear().fillStyle(color,.24).fillRoundedRect(p.x-23,p.y-23,46,46,7).lineStyle(2,color,.95).strokeRoundedRect(p.x-23,p.y-23,46,46,7).setDepth(p.y+1);
 if(!world.buildPreviewSprite)world.buildPreviewSprite=world.add.image(p.x,p.y,kind==='workbench'?KITCHEN_ATLAS_KEY:kind,kind==='workbench'?'workbench':undefined);const side=source?.kind==='bench'&&source.orientation==='side',size=side?[50,68]:{bench:[74,50],lantern:[45,70],planter:[64,60],silo:[76,105],workbench:[90,90*296/453],fish_pond:[144,144*427/768]}[kind];
 if(size)world.buildPreviewSprite.setPosition(p.x,p.y).setTexture(kind==='workbench'?KITCHEN_ATLAS_KEY:kind==='fish_pond'?(save.calendar.season==='winter'?'pond-winter':'pond'):side?'bench-side':kind,kind==='workbench'?'workbench':undefined).setOrigin(.5,kind==='fish_pond'?.5:.8).setDisplaySize(...size).setAlpha(.75).setTint(result.ok?0xffffff:0xffaaaa).setDepth(p.y+2).setVisible(true);else world.buildPreviewSprite.setVisible(false);
}
function updateBuildMode(){const moving=Boolean(movingFurniture);$('build-place').hidden=moving;$('build-kind').hidden=moving;document.querySelector('label[for=build-kind]').hidden=moving;$('build-remove').hidden=moving;$('build-rotate').hidden=moving;$('build-cancel').hidden=!moving;$('build-move').textContent=moving?'放到这里':'移动家具';refreshBuildPreview()}
$('rig-experiment').onclick=()=>world?.playRigExperiment();
$('house-design').onclick=()=>{
 if(room||profileEditorOpen||houseConstruction||$('dialog').open||localStateUnavailable||!world?.player)return;
 suspendControls();modalWriteGeneration++;profileEditorOpen=true;
 const readHouse=()=>{const current=buildingStore.load();return {design:current.houseDesign??DEFAULT_HOUSE_DESIGN,room:current.interiors?.[MAIN_COTTAGE_HOME_ID]??createInteriorLayout({homeId:MAIN_COTTAGE_HOME_ID}),materials:current.materials,buildingRevision:current.revision};};
 try{houseConstruction=openHouseConstruction({load:readHouse,onBuild:(design,expected)=>{
  const active=houseConstruction,generation=modalWriteGeneration;
  return withFarmWriteLock(()=>{
   if(!active||houseConstruction!==active||active.isClosed()||!expected.isCurrent?.()||document.hidden||!document.hasFocus()||generation!==modalWriteGeneration||room||localStateUnavailable)throw Error('施工图已关闭或切换，请重新查看后确认。');
   save=store.load();terrain=terrainStore.load();legacySoil=legacySoilStore.load();buildings=buildingStore.load();paths=pathStore.load();
   buildings=buildingStore.commit({type:'buildHouse',design},{expectedRevision:expected.buildingRevision,expectedInteriorRevision:expected.roomRevision,interiorActors:[],cottageOccupancy:cottageOccupancy(),kitchenOccupiedFurnitureIds:getKitchenOccupiedFurnitureIds(save.kitchen)});
   world.cottagePreviewCache=null;world.refreshFurnitureCollision();cottageDoorway.latch();syncAfterSave();return readHouse();
  });
 },onClose:()=>{houseConstruction=null;profileEditorOpen=false;modalWriteGeneration++;suspendControls();}});
 }catch(error){houseConstruction=null;profileEditorOpen=false;toast(error.message||'施工图暂时无法打开。');}
};
$('cottage-preview').onclick=()=>{cottagePreview=!cottagePreview;movingFurniture=null;$('cottage-preview').setAttribute('aria-pressed',String(cottagePreview));$('cottage-preview').textContent=cottagePreview?'取消主屋搬迁':'移动主屋';refreshBuildPreview()};
for(const category of document.querySelectorAll('.build-category'))category.addEventListener('toggle',()=>{
 if(category.id==='tree-category'||category.id==='road-category')refreshBuildPreview();
 if(cottagePreview&&((category.open&&!category.contains($('cottage-preview')))||(!category.open&&category.contains($('cottage-preview'))))){cottagePreview=false;$('cottage-preview').setAttribute('aria-pressed','false');$('cottage-preview').textContent='移动主屋';refreshBuildPreview()}
});
$('toggle-build').onclick=()=>{if(pendingFarmWrite)pendingFarmWrite.cancelled=true;const panel=$('build-controls');panel.hidden=!panel.hidden;world?.drawResources();updateGatherInfo();refreshBuildPreview();$('toggle-build').setAttribute('aria-expanded',String(!panel.hidden));updatePlotInfo();if(panel.hidden){cottagePreview=false;$('cottage-preview').setAttribute('aria-pressed','false');$('cottage-preview').textContent='移动主屋';for(const group of panel.querySelectorAll('details'))group.open=false;if(['build','adjust'].includes(world?.actionKind))world.stopFarmAction();movingFurniture=null;updateBuildMode()}else toast('选择草地建造，也可拖动附近家具。')};
$('build-cancel').onclick=()=>{if(pendingFarmWrite)pendingFarmWrite.cancelled=true;if(world?.actionKind==='adjust')world.stopFarmAction();movingFurniture=null;updateBuildMode();toast('已取消移动家具。')};
function buildActors(){return {player:{x:world.player.body.center.x,y:world.player.body.center.y,radius:ACTOR_NAV_RADIUS},partner:{x:world.partner.x,y:world.partner.y+20,radius:ACTOR_NAV_RADIUS},cat:{x:world.cat.x,y:world.cat.y+18,radius:ACTOR_NAV_RADIUS}}}
function cottageOccupancy(){return {plots:allPlots(),buildings:prepareBuildingSnapshotForCottage(buildings),paths,actors:Object.values(buildActors()),resources:Object.values(RESOURCE_NODES).filter(resourceNodeVisible).map(node=>({x:node.x,y:node.y,radius:35}))}}
$('cottage-place').onclick=()=>{
 if(!world||!cottagePreview||world.actionSprite||pendingFarmAction||pendingFarmWrite||localStateUnavailable)return;
 const p=plotById(selectedPlot);if(!p?.id.startsWith('tile-')){toast('先选择主屋的新位置。');return}
 try{
  save=store.load();terrain=terrainStore.load();legacySoil=legacySoilStore.load();buildings=buildingStore.load();paths=pathStore.load();
  const anchor={x:p.x,y:p.y},preview=previewCottagePlacement(anchor,cottageOccupancy());
  if(!preview.ok){sync();toast(preview.message);return}
  const expected=sceneRevisions();
  world.playFarmAction('build',{x:world.player.x,y:world.player.y},()=>commitSceneChange(expected,()=>{
   if(!cottagePreview||$('build-controls').hidden||selectedPlot!==p.id)throw Error('搬迁已取消，请重新选址。');
   const current=previewCottagePlacement(anchor,cottageOccupancy());if(!current.ok)throw Error(current.message);
  },()=>{
   buildings=buildingStore.commit({type:'moveCottage',anchor},{expectedRevision:expected.buildings,cottageOccupancy:cottageOccupancy()});
   cottagePreview=false;$('cottage-preview').setAttribute('aria-pressed','false');$('cottage-preview').textContent='移动主屋';
   world.cottagePreviewCache=null;world.refreshFurnitureCollision();syncAfterSave();toast('主屋已搬好，厨房和门前通路也已更新。');
  }));toast('正在安排主屋搬迁。');
 }catch(error){toast(error.message||'搬迁未保存，请重新选址。');refreshLocalState()}
};
function ensureFurnitureOffPaths(command){let candidate;if(command.type==='place')candidate={id:'candidate',kind:command.kind,tileId:command.tileId};else {const obj=buildings.objects.find(o=>o.id===command.id);if(!obj)throw Error('家具已不存在。');candidate={...obj,tileId:command.tileId??obj.tileId,orientation:command.type==='rotate'?(obj.orientation==='side'?'normal':'side'):obj.orientation}}const [rect]=furnitureObstacles([candidate]);if(pathOccupiesRect(paths,rect))throw Error('这里有玩家铺设的道路，请先移除。')}
function adjustFurniture(command,p){
 const preview=previewBuildPlacement({command,buildings,occupiedPlots:allPlots(),actors:buildActors(),removedOriginalTiles:buildings.removedOriginalTiles,cottageLayout:currentCottage()});
 if(!preview.ok){toast(preview.message);return}
 const revisions=sceneRevisions();
 world.playFarmAction('adjust',p,()=>commitSceneChange(revisions,()=>{
  if($('build-controls').hidden||selectedPlot!==p.id||Math.hypot(world.player.x-p.x,world.player.y-p.y)>=95||(command.type==='move'&&movingFurniture!==command.id))throw Error('位置已改变，请重新选择。');
  const current=previewBuildPlacement({command,buildings,occupiedPlots:allPlots(),actors:buildActors(),removedOriginalTiles:buildings.removedOriginalTiles,cottageLayout:currentCottage()});if(!current.ok)throw Error(current.message);ensureFurnitureOffPaths(command);
 },()=>{buildings=buildingStore.commit(command,{expectedRevision:revisions.buildings,occupiedPlots:allPlots()});
  if(command.type==='move')movingFurniture=null;updateBuildMode();world.refreshFurnitureCollision();sync();toast(command.type==='move'?'家具移动好了。':'长椅转了个方向。');
 }));toast(command.type==='move'?'正在调整家具位置。':'正在调整长椅方向。');
}
$('build-move').onclick=()=>{
 if(!world||world.actionSprite||pendingFarmAction||pendingFarmWrite){toast('正在操作，请稍等。');return}
 const p=plotById(selectedPlot);if(!p||!p.id.startsWith('tile-')){toast('请先选择草地上的位置。');return}
 if(Math.hypot(world.player.x-p.x,world.player.y-p.y)>=95){toast('走近选择的位置后再操作。');return}
 try{
  save=store.load();terrain=terrainStore.load();legacySoil=legacySoilStore.load();buildings=buildingStore.load();
  if(!movingFurniture){const object=buildings.objects.find(o=>o.tileId===p.id);if(!object){toast('先选择要移动的家具。');return}movingFurniture=object.id;updateBuildMode();toast('请选择新的空草地，再点放到这里。');return}
  if(!buildings.objects.some(o=>o.id===movingFurniture)){movingFurniture=null;updateBuildMode();toast('家具已不存在。');return}
  adjustFurniture({type:'move',id:movingFurniture,tileId:p.id},p);
 }catch(e){toast(e.message)}
};
$('build-rotate').onclick=()=>{
 if(!world||world.actionSprite||pendingFarmAction||pendingFarmWrite){toast('正在操作，请稍等。');return}
 const p=plotById(selectedPlot);if(!p||!p.id.startsWith('tile-')){toast('请先选择一张已放置的长椅。');return}
 if(Math.hypot(world.player.x-p.x,world.player.y-p.y)>=95){toast('走近长椅后再旋转。');return}
 try{save=store.load();terrain=terrainStore.load();legacySoil=legacySoilStore.load();buildings=buildingStore.load();const object=buildings.objects.find(o=>o.tileId===p.id);if(!object||object.kind!=='bench'){toast('请选择一张已放置的长椅。');return}adjustFurniture({type:'rotate',id:object.id},p)}catch(e){toast(e.message)}
};
function buildCommand(type){
 if(!world||world.actionSprite||pendingFarmAction||pendingFarmWrite){toast('正在操作，请稍等。');return}
 const p=plotById(selectedPlot);if(!p||!p.id.startsWith('tile-')){toast('请先选择草地上的位置。');return}
 if(Phaser.Math.Distance.Between(world.player.x,world.player.y,p.x,p.y)>=95){toast('走近选择的位置后再操作。');return}
 try{
  save=store.load();terrain=terrainStore.load();legacySoil=legacySoilStore.load();buildings=buildingStore.load();
  const object=buildings.objects.find(o=>o.tileId===p.id);if(type==='remove'&&!object){toast('这里没有家具。');return}
  const kind=$('build-kind').value,command=type==='place'?{type:'place',kind,tileId:p.id}:{type:'remove',id:object.id};
  if(type==='place'){
   const actors=buildActors();
   const preview=previewBuildPlacement({command,buildings,occupiedPlots:allPlots(),actors,removedOriginalTiles:buildings.removedOriginalTiles,cottageLayout:currentCottage()});if(!preview.ok){toast(preview.message);return}
  }
  const revisions=sceneRevisions();
  world.playFarmAction('build',p,()=>commitSceneChange(revisions,()=>{
   if($('build-controls').hidden||selectedPlot!==p.id||Math.hypot(world.player.x-p.x,world.player.y-p.y)>=95)throw Error('位置已改变，请重新选择。');
   if(type==='place')ensureFurnitureOffPaths(command);
   if(type==='place'&&furnitureOccupiedByActors({id:'preview',kind,tileId:p.id}))throw Error('先让人物和团团离开家具位置。');
  },()=>{buildings=buildingStore.commit(command,{expectedRevision:revisions.buildings,occupiedPlots:allPlots()});world.refreshFurnitureCollision();sync();toast(type==='place'?`${BUILDINGS[kind].name}放好了。`:'家具已收回，材料已返还。')}));toast(type==='place'?'正在摆放家具。':'正在收回家具。');
 }catch(e){toast(e.message)}
}
// Mutations start only after the animation and lock acquisition. A pending
// request is invalidated by movement, blur, selection or closing the panel.
async function commitLandChange(p,expected,mutate){
 const pending={cancelled:false};pendingFarmWrite=pending;
 try{await withFarmWriteLock(()=>{
  if(pending.cancelled||document.hidden||room||profileEditorOpen||$('dialog').open||$('build-controls').hidden||selectedPlot!==p.id||!isAtFarmStance(p))throw Error('位置已改变，请重新选择土地。');
  save=store.load();terrain=terrainStore.load();legacySoil=legacySoilStore.load();buildings=buildingStore.load();paths=pathStore.load();
  if(paths.revision!==expected.paths||save.revision!==expected.farm||terrain.revision!==expected.terrain||legacySoil.revision!==expected.legacy||buildings.revision!==expected.buildings)throw Error('农场已变化，请重新操作。');
  mutate();sync();
 })}catch(e){refreshLocalState();toast(e.message||'土地操作未保存。')}finally{if(pendingFarmWrite===pending)pendingFarmWrite=null}
}
$('clear-crop').onclick=()=>{
 const p=plotById(selectedPlot);if(!p||!world||world.actionSprite||pendingFarmAction||pendingFarmWrite){toast('请先选择作物并等待当前操作结束。');return}
 if(!isAtFarmStance(p)){toast('先走近这块土地，再清理作物。');return}
 try{
  save=store.load();terrain=terrainStore.load();legacySoil=legacySoilStore.load();buildings=buildingStore.load();const plot=save.plots[p.id];if(!plot){sync();toast('这块地没有作物。');return}
  if(!confirm(`清理${CROPS[plot.crop].name}？作物和已投入的种子不会返还。`))return;
  const expected=sceneRevisions();
  world.playFarmAction('till',p,()=>commitLandChange(p,expected,()=>{
   if(!save.plots[p.id]||save.plots[p.id].crop!==plot.crop)throw Error('作物已变化，请重新确认。');
   preserveImplicitSoil(p.id);save=store.commit({type:'clearCrop',plotId:p.id},{expectedRevision:expected.farm});toast('作物已清理，土地可以重新播种。');
  }));toast('正在清理作物。');
 }catch(e){toast(e.message)}
};
$('reclaim-soil').onclick=()=>{
 const p=plotById(selectedPlot);if(!p){toast('请先选择已开垦的空地。');return}
 if(world.actionSprite||pendingFarmAction||pendingFarmWrite){toast('正在操作，请稍等。');return}
 if(!isAtFarmStance(p)){toast('先走近这块土地，再恢复草地。');return}
 try{save=store.load();terrain=terrainStore.load();legacySoil=legacySoilStore.load();buildings=buildingStore.load();if(terrain.tiles.includes(p.id)===legacySoil.plots.includes(p.id)||Object.hasOwn(save.plots,p.id)){sync();toast('这块土地不是可恢复的空地。');return}
  const expected=sceneRevisions();
  world.playFarmAction('till',p,()=>commitLandChange(p,expected,()=>{
   if(Object.hasOwn(save.plots,p.id)||terrain.tiles.includes(p.id)===legacySoil.plots.includes(p.id))throw Error('农场已变化，请重新操作。');
   if(legacySoil.plots.includes(p.id)){legacySoil=legacySoilStore.reclaim(p.id,{expectedRevision:expected.legacy,occupiedPlotIds:Object.keys(save.plots)});toast('旧耕地已整理。')}else{terrain=terrainStore.reclaim(p.id,{expectedRevision:expected.terrain,occupiedPlotIds:Object.keys(save.plots)});toast('土地恢复成草地了。')}
  }));toast('正在整理土地。');
 }catch(e){toast(e.message)}
};
$('build-kind').onchange=()=>refreshBuildPreview();
$('build-place').onclick=()=>buildCommand('place');$('build-remove').onclick=()=>buildCommand('remove');
$('crop').onchange=e=>{currentCrop=e.target.value;gardenSeedKind=null;gardenCancel.hidden=true;selectTool('plant');updateHotbar();updatePlotInfo()};
function petRoomView(state){return {schemaVersion:1,revision:state.revision,inventory:state.inventory,dishes:state.dishes,plots:Object.fromEntries(Object.entries(state.plots).map(([id,p])=>[id,{crop:p.crop,watered:p.watered,wateredToday:p.wateredToday}])),pet:state.pet}}
$('pet-room').onclick=()=>{if(room)return;if(pendingFarmWrite)pendingFarmWrite.cancelled=true;world?.stopFarmAction();cancelNavigation();let healthCatView=null;try{healthCatView=createLocalHealthCatView()}catch{}let memories=null;try{memories=createIslandMemories()}catch{}room=openPetRoom({catUrl,catSheetUrl,state:petRoomView(save),healthCatView,memoryJournal:memories?{load:()=>memories.load(),save:(id,revision)=>{const activeRoom=room,generation=modalWriteGeneration;return withFarmWriteLock(()=>{if(!activeRoom||room!==activeRoom||document.hidden||generation!==modalWriteGeneration)throw Error('手记保存已取消，请重试。');return memories.save(id,{farm:petRoomView(store.load()),expectedRevision:revision})})}}:null,onVisitPlot:kind=>{
 try{save=store.load();terrain=terrainStore.load();legacySoil=legacySoilStore.load();buildings=buildingStore.load();
  if(kind==='kitchen-walk'){
   const kitchenDoor=currentCottage().approach;
   if(Math.hypot(world.player.x-currentCottage().kitchen.x,world.player.y-currentCottage().kitchen.y)>110&&!navigateTo(kitchenDoor))throw Error('小屋附近暂时无法到达，请调整路径。');
   selectedPlot=null;sync();toast('和团团一起回小屋看看食谱。');return true;
  }
  if(kind==='pond-walk'){
   const pondBank={x:1480,y:630};
   if(Math.hypot(world.player.x-pondBank.x,world.player.y-pondBank.y)>16&&!navigateTo(pondBank))throw Error('池塘边暂时无法到达，请调整路径。');
   selectedPlot=null;sync();toast('一起去池塘边走走。');return true;
  }
  const plots=Object.entries(save.plots).filter(([,plot])=>kind==='garden-walk'||(kind==='harvest-time'&&plot.watered>=CROPS[plot.crop].waters)||(kind==='water-time'&&plot.watered<CROPS[plot.crop].waters&&!plot.wateredToday))
   .map(([id])=>plotById(id)).filter(Boolean).sort((a,b)=>Math.hypot(a.x-world.player.x,a.y-world.player.y)-Math.hypot(b.x-world.player.x,b.y-world.player.y));
  if(!plots.length)throw Error('菜园状态已变化，暂时没有可前往的作物。');
  for(const plot of plots){if(isAtFarmStance(plot)||approachPlot(plot)){selectedPlot=plot.id;sync();toast(kind==='harvest-time'?'一起去看看成熟的作物。':kind==='water-time'?'一起去照看待浇水的作物。':'一起去菜园走走。');return true}}
  throw Error('这些作物暂时无法到达，请调整路径。');
 }catch(e){throw Error(e.message||'菜园暂时无法读取。')}
 },onAction:async(type,item)=>{const activeRoom=room,generation=modalWriteGeneration;return withFarmWriteLock(()=>{if(!activeRoom||room!==activeRoom||document.hidden||generation!==modalWriteGeneration)throw Error('照护已取消，操作没有保存。');save=store.load();if(!commit(type==='gift'?{type,item}:{type}))throw Error('照护未保存，请检查所选收获并重试');return petRoomView(save)})},onClose:()=>{room=null}})};
let modalWriteGeneration=0;
$('dialog').addEventListener('close',()=>{modalWriteGeneration++});
window.addEventListener('blur',()=>{modalWriteGeneration++});
document.addEventListener('visibilitychange',()=>{if(document.hidden)modalWriteGeneration++});
window.addEventListener('blur',()=>{if(room)modalWriteGeneration++;if(room?.kind==='door-transition')room.close()});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&room?.kind==='door-transition')room.close()});
function show(title,content){contextActions.close();checkpointClock();modalWriteGeneration++;if(pendingFarmWrite)pendingFarmWrite.cancelled=true;world?.stopFarmAction();cancelNavigation();$('dialog-content').replaceChildren();const h=document.createElement('h2');h.id='dialog-title';h.textContent=title;const p=document.createElement('p');p.textContent=content;$('dialog-content').append(h);if(content)$('dialog-content').append(p);$('dialog').showModal()}
// The local room reports its current visitor tile after movement stops.
// Re-read it under the lock; this adapter does not authorize online guests.
function openHomeInterior(){
 if(room||profileEditorOpen||$('dialog').open||localStateUnavailable||!world?.cottageDoorAnimation)return;
 suspendControls();
 const transition={kind:'door-transition',close:()=>{if(room===transition)room=null;world.cottageDoorAnimation.cancel();cottageDoorway.latch()}};
 room=transition;
 const started=world.cottageDoorAnimation.play({
  onOpened:()=>{if(room!==transition)return;room=null;enterHomeInterior()},
  onCancelled:()=>{if(room===transition)room=null;cottageDoorway.latch()}
 });
 if(!started&&room===transition){room=null;cottageDoorway.latch();toast('门口暂时无法进入，请走远一点后重试。')}
}
function enterHomeInterior(){
 if(room||profileEditorOpen||$('dialog').open)return;
 refreshLocalState();if(localStateUnavailable||!world?.player)return;
 const nearHome=()=>Math.hypot(world.player.x-currentCottage().kitchen.x,world.player.y-currentCottage().kitchen.y)<=115;
 if(!nearHome()){toast('请先走到主屋门前。');return}
 checkpointClock();modalWriteGeneration++;suspendControls();
 let viewedBuildingRevision,viewedGardenRevision;
 const readInterior=()=>{
  const current=buildingStore.load();viewedBuildingRevision=current.revision;viewedGardenRevision=current.garden?.revision;
  return {room:current.interiors?.[MAIN_COTTAGE_HOME_ID]??createInteriorLayout({homeId:MAIN_COTTAGE_HOME_ID}),materials:current.materials,garden:current.garden,buildingRevision:current.revision};
 };
 const writeInterior=(command,expectedRoomRevision)=>{
  const activeRoom=room,generation=modalWriteGeneration,expectedRevision=viewedBuildingRevision,expectedGardenRevision=viewedGardenRevision;
  return withFarmWriteLock(()=>{
   if(!activeRoom||room!==activeRoom||activeRoom.isClosing?.()||document.hidden||localStateUnavailable||generation!==modalWriteGeneration)throw Error('装修已取消，操作没有保存。');
   const current=buildingStore.load();
   if(current.revision!==expectedRevision)throw Error('住所或材料已变化，请重新打开装修。');
   if(command.type==='interiorAction'&&['surfacePlace','surfaceTake'].includes(command.command?.type)&&!activeRoom.canInteractWithFurniture?.(command.command.furnitureId))throw Error('请先走近餐桌，再操作桌面物品。');
   if(!nearHome())throw Error('请先回到主屋门前。');
   buildings=buildingStore.commit(command,{expectedRevision,expectedGardenRevision,expectedInteriorRevision:expectedRoomRevision,interiorActors:activeRoom.getActors(),kitchenOccupiedFurnitureIds:getKitchenOccupiedFurnitureIds(store.load().kitchen),occupiedIndoorPotFurnitureIds:occupiedPotFurniture(store.load().indoorPots?.[MAIN_COTTAGE_HOME_ID])});
   syncAfterSave();return readInterior();
  });
 };
 let kitchenElapsed=0,kitchenTickPending=false,kitchenActionPending=false;
 const resetKitchenElapsed=()=>{kitchenElapsed=0;};
 window.addEventListener('blur',resetKitchenElapsed);document.addEventListener('visibilitychange',resetKitchenElapsed);
 const releaseKitchenClock=()=>{resetKitchenElapsed();window.removeEventListener('blur',resetKitchenElapsed);document.removeEventListener('visibilitychange',resetKitchenElapsed);};
 const readKitchen=()=>{
  const farm=store.load(),current=buildingStore.load();
  return {kitchen:farm.kitchen??null,inventory:farm.inventory,dishes:farm.dishes,room:current.interiors?.[MAIN_COTTAGE_HOME_ID]??createInteriorLayout({homeId:MAIN_COTTAGE_HOME_ID}),farmRevision:farm.revision,kitchenRevision:farm.kitchen?.revision??0,actorId:'local-editor'};
 };
 const publishKitchen=()=>{const view=readKitchen();room?.renderKitchen?.(view);game.scene.getScene('cottage-interior')?.events.emit('interior-kitchen-state',view);return view;};
 const assertKitchenActive=(active,generation)=>{
  const interior=game.scene.getScene('cottage-interior');
  if(!active||room!==active||active.isClosing?.()||document.hidden||!document.hasFocus()||localStateUnavailable||generation!==modalWriteGeneration||interior?.editing||!nearHome())throw Error('厨房操作已取消，请回到工作台。');
 };
 const readIndoorPots=()=>{
  const current=store.load(),home=buildingStore.load().interiors?.[MAIN_COTTAGE_HOME_ID]??createInteriorLayout({homeId:MAIN_COTTAGE_HOME_ID});
  const ledger=current.indoorPots?.[home.homeId]??null;
  return {room:home,ledger,inventory:current.inventory,farmRevision:current.revision,potRevision:ledger?.revision??0};
 };
 const writeIndoorPot=(command,expected)=>{
  const active=room,generation=modalWriteGeneration;
  return withFarmWriteLock(()=>{
   assertKitchenActive(active,generation);
   if(!active.canInteractWithFurniture(command.furnitureId))throw Error('请先走近花盆。');
   const current=buildingStore.load(),home=current.interiors?.[MAIN_COTTAGE_HOME_ID];
   if(!home||home.revision!==expected.roomRevision)throw Error('住宅布局已经变化，请重新选择花盆。');
   save=store.commit({type:'indoorPotAction',command},{expectedRevision:expected.farmRevision,expectedPotRevision:expected.potRevision,indoorPotContext:{room:home,expectedRoomRevision:home.revision,actorId:'local-editor',actors:active.getActors(),flowerOccupiedFurnitureIds:(current.garden?.plants??[]).map(p=>p.planterId).filter(Boolean)}});
   syncAfterSave();const view=readIndoorPots();active.renderIndoorPots?.(view);return view;
  });
 };
 const kitchenContext=active=>({room:buildingStore.load().interiors?.[MAIN_COTTAGE_HOME_ID]??createInteriorLayout({homeId:MAIN_COTTAGE_HOME_ID}),actors:active.getActors(),actorId:'local-editor'});
 const writeKitchen=async(command,expected)=>{
  const active=room,generation=modalWriteGeneration;kitchenActionPending=true;
  try{return await withFarmWriteLock(()=>{
   assertKitchenActive(active,generation);
   if(command.furnitureId&&!active.canInteractWithFurniture(command.furnitureId))throw Error('请先走近工作台。');
   save=store.commit({type:'kitchenAction',...command},{expectedRevision:expected.farmRevision,expectedKitchenRevision:expected.kitchenRevision,kitchenContext:kitchenContext(active)});
   syncAfterSave();return publishKitchen();
  });}finally{kitchenActionPending=false;}
 };
 const tickKitchen=delta=>{
  if(!save.kitchen?.jobs.length){kitchenElapsed=0;return;}
  if(kitchenActionPending)return;
  // Frame time only: discard long gaps rather than catching up background time.
  if(!Number.isFinite(delta)||delta<=0||delta>250){kitchenElapsed=0;return;}
  kitchenElapsed=Math.min(1000,kitchenElapsed+delta);
  if(kitchenTickPending||kitchenElapsed<500)return;
  const active=room,generation=modalWriteGeneration,milliseconds=Math.floor(kitchenElapsed);kitchenElapsed-=milliseconds;kitchenTickPending=true;
  return withFarmWriteLock(()=>{
   assertKitchenActive(active,generation);const current=store.load();if(!current.kitchen?.jobs.length)return;
   save=store.commit({type:'kitchenTick',milliseconds},{expectedRevision:current.revision,expectedKitchenRevision:current.kitchen.revision,kitchenContext:kitchenContext(active)});
   syncAfterSave();publishKitchen();
  }).catch(()=>{kitchenElapsed=0;}).finally(()=>{kitchenTickPending=false;});
 };
 try{room=openInteriorWorld({game,farmScene:world,load:readInterior,loadKitchen:readKitchen,onKitchenAction:writeKitchen,onKitchenTick:tickKitchen,loadIndoorPots:readIndoorPots,onIndoorPotAction:writeIndoorPot,loadFishFacilities:({room:home})=>({room:home,ledger:readFarmFishery(store.load())}),onFishFacilityAction:({item})=>openFishFacility({kind:'tank',homeId:MAIN_COTTAGE_HOME_ID,furnitureId:item.id}),
  onCommand:(command,revision)=>writeInterior({type:'interiorAction',homeId:MAIN_COTTAGE_HOME_ID,command},revision),
  onCraft:(kind,revision)=>writeInterior({type:'craftInterior',homeId:MAIN_COTTAGE_HOME_ID,kind,quantity:1},revision),
  onCraftDecoration:(kind,revision)=>writeInterior({type:'craftInteriorDecoration',homeId:MAIN_COTTAGE_HOME_ID,kind,quantity:1},revision),
  onClose:()=>{releaseKitchenClock();room=null;modalWriteGeneration++;suspendControls();cottageDoorway.latch();const exit=currentCottage().approach;world.player.setPosition(exit.x,exit.y);world.player.body.reset(exit.x,exit.y)}});
 }catch(e){releaseKitchenClock();room=null;toast(e.message)}
};
$('body-profile').onclick=()=>{if(pendingFarmWrite)pendingFarmWrite.cancelled=true;world?.stopFarmAction();world?.stopCompanionWalk();cancelNavigation();profileEditorOpen=true;try{openBodyProfileDialog({repository:bodyProfiles,weightLinks,readLatestWeight:readLatestLocalWeight,onChange:()=>reloadBodyProfiles(),onLinkChange:()=>reloadBodyProfiles(),onClose:()=>{profileEditorOpen=false}})}catch(e){profileEditorOpen=false;toast('人物资料暂时无法打开。')}};
// The identity of the opened dialog and its anchor are checked after the
// lock is granted. No write is made after close, replacement, or blur.
function indoorPotRoomsContext(current){
 const building=buildingStore.load();
 return Object.keys(current.indoorPots??{}).map(homeId=>{
  const home=building.interiors?.[homeId];if(!home)throw Error('花盆所属住宅暂时无法读取，日期没有推进。');
  return {room:home,expectedRoomRevision:home.revision,flowerOccupiedFurnitureIds:(building.garden?.plants??[]).map(p=>p.planterId).filter(Boolean)};
 });
}
async function modalFarmWrite(anchor,command,expectedRevision,generation,validate=()=>{}){
 return withFarmWriteLock(()=>{
  if(document.hidden||localStateUnavailable||!$('dialog').open||!anchor.isConnected||modalWriteGeneration!==generation)throw Error('界面已关闭或切换，操作没有保存。');
  const current=store.load();if(current.revision!==expectedRevision)throw Error('农场已变化，请重新操作。');validate();
  save=store.commit(command,{expectedRevision:current.revision,...(command.type==='sourceSoilTool'?{sourceToolContext:grassContextSnapshot()}:{}),...(command.type==='crabPotAction'?{crabPotContext:storageChestContextSnapshot()}:{}),...(command.type==='worldSignAction'?{worldSignContext:storageChestContextSnapshot()}:{}),...(command.type==='storageChestAction'?{storageChestContext:storageChestContextSnapshot()}:{}),...(command.type==='workbenchCraft'?{workbenchContext:{...storageChestContextSnapshot(),lockHeld:true}}:{}),...(command.type==='advanceDay'?{indoorPotRooms:indoorPotRoomsContext(current),grassContext:grassContextSnapshot()}:{})});if(command.type==='advanceDay'){const b=buildingStore.load();if(b.trees?.length){try{buildings=buildingStore.commit({type:'treeAction',id:'all',action:'settleDays'},{expectedRevision:b.revision,calendar:save.calendar,occupiedPlots:allPlots(),roadTiles:paths.tiles.map(t=>t.tileId)});}catch(error){toast(error.message||'树木日更新暂未保存，下次互动时补齐。');}}}if(command.type==='advanceDay'&&buildings.fruitTrees?.trees.length){try{const b=buildingStore.load();buildings=buildingStore.commit({type:'fruitTreeAction',command:{type:'advanceDay'}},{expectedRevision:b.revision,...fruitTreeHostOptions()});}catch(error){toast(error.message||'果树日更新未保存，下次互动时补齐。');}}if(command.type==='cook')observeMemory('harvest_day');syncAfterSave();return save;
 });
}
function appendCalendarEvents(container) {
 const section=document.createElement('section');section.className='calendar-events';
 container.append(section);
 function render(){
  section.replaceChildren();
  const heading=document.createElement('h3');heading.textContent='岛屿活动';section.append(heading);
  const {active,upcoming}=getIslandEvents(save.calendar);
  if(!active.length){const hint=document.createElement('p');hint.textContent='今天没有活动，随时按自己的节奏生活。';section.append(hint)}
  for(const event of active){
   const card=document.createElement('div');card.className='calendar-event';
   const title=document.createElement('strong');title.textContent=`${event.title} · 至${SEASON_NAMES[event.season]}${event.endDay}日`;
   const description=document.createElement('p');description.textContent=event.description;
   card.append(title,description);
   const memory=save.eventMemories.find(item=>item.year===event.year&&item.eventId===event.id);
   if(memory){const note=document.createElement('p');note.textContent=`已留下纪念：${memory.choice}`;card.append(note)}
   else {
    const choices=document.createElement('div');choices.className='island-photo-actions';
    for(const choice of EVENT_CHOICES[event.category]){
     const button=document.createElement('button');button.type='button';button.textContent=choice;
     button.onclick=async()=>{
      for(const item of choices.querySelectorAll('button'))item.disabled=true;
      const generation=modalWriteGeneration,revision=save.revision;
      try {await modalFarmWrite(button,{type:'participateEvent',eventId:event.id,choice},revision,generation);
       if(section.isConnected&&$('dialog').open&&modalWriteGeneration===generation){render();toast('这段时光已记入岛屿纪念。')}
      } catch(error){if(section.isConnected&&$('dialog').open&&modalWriteGeneration===generation){toast(error.message||'活动记录未保存。');for(const item of choices.querySelectorAll('button'))item.disabled=false}}
     };
     choices.append(button);
    }
    card.append(choices);
   }
   section.append(card);
  }
  const next=document.createElement('p');next.textContent=upcoming.length?'接下来：'+upcoming.map(event=>`${event.year>save.calendar.year?`第${event.year}年 `:''}${SEASON_NAMES[event.season]}${event.startDay}日 ${event.title}`).join(' · '):'暂无后续活动。';section.append(next);
  const history=document.createElement('details'),summary=document.createElement('summary');summary.textContent=`活动纪念 · ${save.eventMemories.length}`;history.append(summary);
  const recent=save.eventMemories.slice(-10).reverse();
  if(!recent.length){const empty=document.createElement('p');empty.textContent='还没有活动纪念。';history.append(empty)}
  for(const memory of recent){const event=ISLAND_EVENTS.find(item=>item.id===memory.eventId);const line=document.createElement('p');line.textContent=`第${memory.year}年 ${SEASON_NAMES[event.season]}${memory.day}日 · ${event.title} · ${memory.choice}`;history.append(line)}
  if(save.eventMemories.length>10){const more=document.createElement('p');more.textContent='这里展示最近 10 条纪念。';history.append(more)}section.append(history);
 }
 render();
}
function storageChestContextSnapshot(){return {buildingRevision:buildingStore.load().revision,pathRevision:pathStore.load().revision,actors:Object.values(buildActors()),player:{x:world.player.x,y:world.player.y}};}
function openWorkbench(buildingId){
 refreshLocalState();const object=buildings.objects.find(o=>o.id===buildingId&&o.kind==='workbench'),point=object&&tileFromId(object.tileId);
 if(!point||room||Math.hypot(world.player.x-point.x,world.player.y-point.y)>96){toast('请先走到制作工作台旁。');return;}
 show('制作工作台','');const generation=modalWriteGeneration;let view,busy=false;
 const render=message=>{const ledger=save.storageChests??createStorageChestLedger(),bank=save.itemInstances??createItemInstanceBank(24),materialView=getWorkbenchMaterialView({ledger,bank},buildingId,{buildingSnapshot:buildings,actorPosition:{x:world.player.x,y:world.player.y}});
  const next=createWorkbenchView({ledger,bank,materialView,recipeCatalog:WORKBENCH_RECIPE_CATALOG,registry:createProjectItemRegistry(),message,onCraft:async recipeId=>{if(busy||!view?.isConnected)return;busy=true;const anchor=view;try{await modalFarmWrite(anchor,{type:'workbenchCraft',command:{buildingId,recipeId,expectedLedgerRevision:materialView.ledgerRevision,expectedBankRevision:materialView.bankRevision,expectedBuildingRevision:materialView.buildingRevision}},save.revision,generation);if(anchor.isConnected)render('套件已制作，材料仅扣除一次，成品已放入随身物品。');}catch(error){if(anchor.isConnected){refreshLocalState();render(error.message);}}finally{busy=false;}}});if(view)view.replaceWith(next);else $('dialog-content').append(next);view=next;
 };render('');
}
function approachStoragePoint(point,onArrived,{placing=false}={}){
 if(!point||room||profileEditorOpen||$('dialog').open||document.hidden)return;
 const arrived=()=>Math.hypot(world.player.x-point.x,world.player.y-point.y)<=(placing?119:94)&&(!placing||!Object.values(buildActors()).some(a=>Math.abs(a.x-point.x)<23+a.radius&&Math.abs(a.y-point.y)<14+a.radius));
 if(!placing&&arrived()){cancelNavigation();onArrived();return;}
 let walking=false;
 if(placing){const stances=[{x:point.x-110,y:point.y},{x:point.x+110,y:point.y},{x:point.x,y:point.y-110},{x:point.x,y:point.y+110}].sort((a,b)=>Math.hypot(a.x-world.player.x,a.y-world.player.y)-Math.hypot(b.x-world.player.x,b.y-world.player.y));for(const stance of stances)if(navigateTo(stance)){walking=true;break;}}
 else walking=approachPlot(point);
 if(!walking){toast('目标旁暂时无法到达，请换个位置。');return;}const generation=modalWriteGeneration,started=performance.now();
 const timer=world.time.addEvent({delay:80,loop:true,callback:()=>{if(room||profileEditorOpen||$('dialog').open||document.hidden||selectedPlot!==point.id||generation!==modalWriteGeneration){timer.remove();return;}if(performance.now()-started>10000){timer.remove();if(placing)toast('人物或团团还占着位置，请带它们离开后重试；材料没有消耗。');return;}if(arrived()){timer.remove();cancelNavigation();onArrived();}else if(!placing&&!destination){timer.remove();}}});
}
async function performStorageChestAction(command){
 const generation=modalWriteGeneration,revision=save.revision;
 try{await withFarmWriteLock(()=>{if(generation!==modalWriteGeneration||document.hidden||room||$('dialog').open)throw Error('储物箱操作已取消。');save=store.commit({type:'storageChestAction',command},{expectedRevision:revision,storageChestContext:storageChestContextSnapshot()});syncAfterSave();});toast(command.type==='create'?'储物箱已摆好，可以点击存放物品。':'空箱已收起，返还4份枯木。');}catch(error){toast(error.message);refreshLocalState();}
}
async function performWorldSignAction(command){
 const generation=modalWriteGeneration,revision=save.revision;
 try{await withFarmWriteLock(()=>{if(generation!==modalWriteGeneration||document.hidden||room||$('dialog').open)throw Error('标牌操作已取消。');save=store.commit({type:'worldSignAction',command},{expectedRevision:revision,worldSignContext:storageChestContextSnapshot()});syncAfterSave();});toast(command.type==='create'?'标牌已摆好，点击选择展示物品。':'标牌已收回，返还2份枯木。');}catch(error){toast(error.code==='WORLD_SIGN_PLACEMENT_REJECTED'?'这里有道路、物品或角色，请换个空地。':error.message);refreshLocalState();}
}
function openWorldSign(id){
 refreshLocalState();const sign=save.worldSigns?.signs.find(s=>s.id===id),point=sign&&tileFromId(sign.tileId);if(!point||room||Math.hypot(world.player.x-point.x,world.player.y-point.y)>120){toast('请先走到标牌旁。');return;}
 show('庭院标牌','');const generation=modalWriteGeneration;let view,busy=false;
 const render=message=>{const latest=save.worldSigns?.signs.find(s=>s.id===id);if(!latest){$('dialog').close();return;}const next=createWorldSignView({sign:latest,bank:save.itemInstances??createItemInstanceBank(24),materials:save.exploration.inventory,message,onMove:()=>{if(busy)return;$('dialog').addEventListener('close',()=>{cancelNavigation();world.signMoveControls.begin(id);},{once:true});$('dialog').close();},onAction:async command=>{if(busy||!view?.isConnected)return;busy=true;const anchor=view;try{await modalFarmWrite(anchor,{type:'worldSignAction',command:{...command,signId:id,expectedRevision:save.worldSigns.revision}},save.revision,generation);if(anchor.isConnected)render('图案已更新，原物品数量保持不变。');}catch(error){if(anchor.isConnected){refreshLocalState();render(error.message);}}finally{busy=false;}}});if(view)view.replaceWith(next);else $('dialog-content').append(next);view=next;};render('');
}
function openCrabPots(){
 refreshLocalState();if(room||Math.hypot(world.player.x-1480,world.player.y-630)>105){toast('请先走到池塘南岸。');return;}
 show('池塘里的柳编鱼笼','');let view,busy=false;const generation=modalWriteGeneration;
 const messages={CRAB_POT_TOO_FAR:'请先靠近池塘南岸。',CRAB_POT_MATERIALS_REQUIRED:'制作需要4份枯木和2份野草纤维。',CRAB_POT_BAIT_REQUIRED:'先在采集袋准备1份芦苇。',CRAB_POT_NOT_EMPTY:'先收取捕获，空笼才可收回。',CRAB_POT_NOT_READY:'还没有捕获，投饵后等到下一天。',CRAB_POT_ALREADY_BAITED:'这里已经放好鱼饵。',CRAB_POT_PLACEMENT_REJECTED:'这里暂时无法放鱼笼。',CRAB_POT_INVENTORY_LIMIT:'库存已满，捕获仍保留在鱼笼里。'};
 const render=message=>{const next=createCrabPotView({farm:save,message,onAction:async command=>{if(busy||!view?.isConnected)return;busy=true;const anchor=view;try{await modalFarmWrite(anchor,{type:'crabPotAction',command},save.revision,generation,()=>{if(room||Math.hypot(world.player.x-1480,world.player.y-630)>105)throw Error('请先走到池塘南岸。');});if(anchor.isConnected)render(command.type==='create'?'鱼笼已放入水中。':command.type==='bait'?'放好了芦苇饵，明天来看看。':command.type==='collect'?'捕获已收进鱼篓或采集袋。':'空笼已收回，材料已返还。');}catch(error){if(anchor.isConnected){refreshLocalState();render(messages[error.code]??error.message);}}finally{busy=false;}}});if(view)view.replaceWith(next);else $('dialog-content').append(next);view=next;};render('');
}
function openStorageChest(id){
 refreshLocalState();const chest=save.storageChests?.chests.find(c=>c.id===id),point=chest&&tileFromId(chest.tileId);if(!point||Math.hypot(world.player.x-point.x,world.player.y-point.y)>120){toast('请先走到储物箱旁。');return;}
 show('橡木储物箱','');world.storageChestLayer.setOpen(id,true);let view,busy=false;const generation=modalWriteGeneration;$('dialog').addEventListener('close',()=>world.storageChestLayer.setOpen(id,false),{once:true});
 const render=message=>{const latest=save.storageChests?.chests.find(c=>c.id===id);if(!latest){$('dialog').close();return;}const next=createStorageChestView({chest:latest,bank:save.itemInstances,materials:save.exploration.inventory,message,onAction:async command=>{if(busy||!view?.isConnected)return;busy=true;const anchor=view;for(const button of anchor.querySelectorAll('button'))button.disabled=true;try{await modalFarmWrite(anchor,{type:'storageChestAction',command:{...command,chestId:id,expectedRevision:save.storageChests.revision}},save.revision,generation);if(anchor.isConnected)render(['deposit','depositMaterial'].includes(command.type)?'物品已存入，未放下的余数仍在原背包。':command.type==='transferSlots'?'箱内物品已移动。':command.type==='organize'?'箱内物品已整理。':'物品已取回。');}catch(error){if(anchor.isConnected){save=store.load();sync();render(error.message);}}finally{busy=false;}}});if(view)view.replaceWith(next);else $('dialog-content').append(next);view=next;};render('');
}
$('farm-map').onclick=async()=>{
 if(!world?.player||room)return;show('农场地图','正在绘制当前农场…');const generation=modalWriteGeneration;
 try{const player={x:world.player.x,y:world.player.y},landmarks=[{id:'Home',label:'我们的家',bounds:world.cottageSprite.getBounds()},{id:'Pond',label:'池塘',bounds:world.pondSprite.getBounds()}];const image=await snapshotFarmMap(world,PLANNED_FARM_BOUNDS);if(!$('dialog').open||generation!==modalWriteGeneration)return;$('dialog-content').querySelector('p')?.remove();const map=createFarmMapView({image,bounds:PLANNED_FARM_BOUNDS,player,landmarks,season:save.calendar.season,getTicks:()=>world.game.loop.frame,avatarUrl:maleUrl,onClose:()=>$('dialog').close()});$('dialog-content').append(map);map.focus();}catch(e){if($('dialog').open&&generation===modalWriteGeneration){const message=document.createElement('p');message.textContent=e.message;$('dialog-content').append(message);}}
};
$('quest-journal').onclick=()=>{refreshLocalState();if(localStateUnavailable){toast('本机存档无法读取，委托暂未打开。');return;}show('委托手记','');const generation=modalWriteGeneration,view=mountQuestJournal({farm:save,onAction:(command,revision,anchor)=>modalFarmWrite(anchor,command,revision,generation)});$('dialog-content').append(view.element);};
$('game-date').onclick=()=>{refreshLocalState();if(localStateUnavailable){toast('本机存档无法读取，已暂停修改，请检查后重试。');return}const counts={water:0,ready:0,watered:0};for(const plot of Object.values(save.plots)){const indicator=cropPresentation(plot).indicator;if(indicator==='needs-water')counts.water++;else if(indicator==='ready')counts.ready++;else counts.watered++}show(`第 ${save.calendar.year} 年 · ${SEASON_NAMES[save.calendar.season]}天 ${save.calendar.day} 日`,`${weatherForDay(save.calendar)==='rain'?'今日小雨：新播种的作物会自动浇水。':'今日天气晴朗。'}当前 ${formatDayClock(dayClock)}。在岛上活动时，时间会缓慢流逝；离开页面或打开界面时暂停。到深夜后时间暂停，休息即可进入新的一天。春季草莓、春秋胡萝卜、秋季南瓜收获时额外获得 1 个；其他季节也能正常种植。`);const summary=document.createElement('p');summary.id='day-farm-summary';summary.textContent=Object.keys(save.plots).length?`今日农事：${counts.water} 块待浇水 · ${counts.watered} 块已浇水 · ${counts.ready} 块可收获。已浇水的作物会在新的一天生长。`:'田地里还没有作物，开垦后可以播种。';$('dialog-content').append(summary);
 const forecast=farmBroadcastForecast(save.calendar),forecastText=document.createElement('p');forecastText.id='weather-forecast';forecastText.textContent=forecast?`明日预报：${forecast.text}。`:'日历已到最后一天。';$('dialog-content').append(forecastText);
 const animalState=save.animalCare.state,animalList=Object.values(animalState.animals);if(animalList.length){const needsFeed=animalList.filter(a=>a.fedDay!==animalState.day).length,needsCare=animalList.filter(a=>a.caredDay!==animalState.day).length,ready=animalList.filter(a=>a.stored>0).length;const animalSummary=document.createElement('p');animalSummary.textContent=`动物手记：${needsFeed} 只待喂食 · ${needsCare} 只可以陪伴 · ${ready} 只可收取产物。`; $('dialog-content').append(animalSummary)}
 const guidance=document.createElement('div');guidance.className='island-photo-actions';const guidanceStatus=document.createElement('p');guidanceStatus.setAttribute('role','status');
 for(const [kind,label,count] of [['needs-water','去照看待浇水的作物',counts.water],['ready','去看看成熟的作物',counts.ready]]){
  if(!count)continue;const button=document.createElement('button');button.type='button';button.textContent=label;
  button.onclick=()=>{try{save=store.load();terrain=terrainStore.load();legacySoil=legacySoilStore.load();buildings=buildingStore.load();const candidates=Object.entries(save.plots).filter(([,plot])=>cropPresentation(plot).indicator===kind).map(([id])=>plotById(id)).filter(Boolean).sort((a,b)=>Math.hypot(a.x-world.player.x,a.y-world.player.y)-Math.hypot(b.x-world.player.x,b.y-world.player.y));
   if(!candidates.length){guidanceStatus.textContent='农田状态已变化，请重新打开日历。';return}
   for(const plot of candidates){if(isAtFarmStance(plot)||approachPlot(plot)){selectedPlot=plot.id;sync();$('dialog').close();toast(kind==='ready'?'去看看成熟的作物。':'去照看需要浇水的作物。');return}}
   guidanceStatus.textContent='暂时找不到可到达的作物，请调整路线。';
  }catch(e){guidanceStatus.textContent=e.message||'农田暂时无法读取。'}};guidance.append(button);
 }
 $('dialog-content').append(guidance,guidanceStatus);appendCalendarEvents($('dialog-content'));const next=document.createElement('button');next.id='next-day';next.textContent='休息，进入下一天';next.onclick=async()=>{if(next.disabled)return;next.disabled=true;const generation=modalWriteGeneration,revision=save.revision;try{await modalFarmWrite(next,{type:'advanceDay'},revision,generation);if(next.isConnected&&$('dialog').open&&modalWriteGeneration===generation){$('dialog').close();toast('新的一天开始了。')}}catch(e){if(next.isConnected&&$('dialog').open&&modalWriteGeneration===generation)toast(e.message||'日期没有改变。')}finally{if(next.isConnected)next.disabled=false}};$('dialog-content').append(next)};
// Locations are deliberately limited to the existing meadow; the other rule
// areas have no map yet. Their inventories live in the atomic farm snapshot.
const EXPLORATION_PLACES={
 meadow_wood:{...REGION_LAYOUTS.meadow.nodes.meadow_wood,description:'西侧樱树旁'},
 meadow_stones:{...REGION_LAYOUTS.meadow.nodes.meadow_stones,description:'东侧草地'},
 meadow_fiber:{...REGION_LAYOUTS.meadow.nodes.meadow_fiber,description:'南侧草地'},
 meadow_berries:{...REGION_LAYOUTS.meadow.nodes.meadow_berries,description:'南侧花野'}
};
$('explore').onclick=()=>{
 refreshLocalState();if(localStateUnavailable){toast('本机存档无法读取。');return}
 show('花野采集手记','采集点会随游戏日恢复。走到附近即可收集，材料暂存于本机。');
 const panel=document.createElement('div');panel.className='island-photo-actions';$('dialog-content').append(panel);
 const routes=document.createElement('details');routes.className='exploration-routes';
 const routesSummary=document.createElement('summary');routesSummary.textContent='查看岛屿路线';
 const routeContent=document.createElement('div');routes.append(routesSummary,routeContent);$('dialog-content').append(routes);
 let busy=false;
 function render(message=''){
  // Only the meadow has an actual explorable scene. Future rule entries are
  // shown as unavailable, with no unlock or travel commands exposed.
  routeContent.replaceChildren(createExplorationView({state:save.exploration.state,inventory:save.exploration.inventory,availableAreas:['meadow']}));
  panel.replaceChildren();const stock=document.createElement('p');const entries=Object.entries(save.exploration.inventory).filter(([,n])=>n>0);
  stock.textContent=entries.length?'采集袋：'+entries.map(([id,n])=>`${EXPLORATION_ITEMS[id].name} ${n}`).join(' · '):'采集袋还是空的。';panel.append(stock);
  if(message){const status=document.createElement('p');status.setAttribute('role','status');status.textContent=message;panel.append(status)}
  for(const [id,place] of Object.entries(EXPLORATION_PLACES)){
   const node=EXPLORATION_NODES[id],wait=Math.max(0,save.exploration.state.readyDays[id]-save.exploration.state.day);
   const near=world&&Math.hypot(world.player.x-place.x,world.player.y-place.y)<=105;
   const button=document.createElement('button');button.type='button';button.disabled=busy||wait>0;
   button.textContent=`${EXPLORATION_ITEMS[node.item].name} · ${place.description} · ${wait?`还需 ${wait} 天`:near?'采集':'前往'}`;
   button.onclick=async()=>{
    if(!near){$('dialog').close();if(navigateTo(place)){pendingExploration=id;toast(`正在前往${place.description}。`)}return}
    if(busy)return;busy=true;const generation=modalWriteGeneration,revision=save.revision;
    try{await modalFarmWrite(panel,{type:'explorationGather',node:id},revision,generation,()=>{if(!world||Math.hypot(world.player.x-place.x,world.player.y-place.y)>105)throw Error('请先走近采集地点。')});
     busy=false;if(panel.isConnected&&$('dialog').open&&generation===modalWriteGeneration)render(`收集了 ${node.quantity} 份${EXPLORATION_ITEMS[node.item].name}。`);
    }catch(e){if(panel.isConnected&&$('dialog').open&&generation===modalWriteGeneration){try{save=store.load();sync();busy=false;render(e.message)}catch{toast(e.message)}}}finally{busy=false}
   };panel.append(button);
  }
 }
 render();
};
let animalIdSequence=0;
$('animals').onclick=()=>{
 refreshLocalState();if(localStateUnavailable){toast('本机存档无法读取。');return}
 show('动物手记','本机照护原型：住所和动物暂未显示在地图上。干草由采集的野草纤维制作。');let view,busy=false;
 const makeId=()=>`a${Date.now().toString(36)}${(++animalIdSequence).toString(36)}${Math.random().toString(36).slice(2,8)}`;
 async function writeAnimal(command){
  if(busy||!view?.isConnected)return;busy=true;const anchor=view,generation=modalWriteGeneration,revision=save.revision;
  for(const button of anchor.querySelectorAll('button'))button.disabled=true;
  try{await modalFarmWrite(anchor,command,revision,generation);if(anchor.isConnected&&$('dialog').open&&generation===modalWriteGeneration)renderAnimal('已保存。')}
  catch(e){if(anchor.isConnected&&$('dialog').open&&generation===modalWriteGeneration){try{save=store.load();sync();renderAnimal(e.message)}catch{$('dialog').close();refreshLocalState();toast(e.message)}}}
  finally{busy=false;if(anchor.isConnected&&$('dialog').open&&generation!==modalWriteGeneration){try{save=store.load();sync();renderAnimal('操作已取消，请重新选择。')}catch{$('dialog').close();refreshLocalState()}}}
 }
 function renderAnimal(message=''){
  const next=createAnimalView({supportsAnimalHarvestTools:true,supportsAnimalBreeding:true,state:save.animalCare.state,inventory:save.animalCare.inventory,coins:save.coins,materials:save.exploration.inventory,message,makeId,
   onCommand:command=>writeAnimal({type:'animalCommand',command}),
   onMakeFeed:quantity=>writeAnimal({type:'animalMakeFeed',quantity}),
   onSell:(product,quantity)=>writeAnimal({type:'animalSell',product,quantity})});
  if(view)view.replaceWith(next);else $('dialog-content').append(next);view=next;
 }
 renderAnimal();
};
$('bag').onclick=()=>{
 if(!world?.player){toast('小岛正在载入，请稍候再打开背包。');return}
 refreshLocalState();if(localStateUnavailable){toast('本机存档无法读取，已暂停修改，请检查后重试。');return}
 let fish=null;try{fish=createFarmFishingStore({farmStore:store,onCommit:next=>{save=next;syncAfterSave();}}).load().inventory}catch(e){toast(e.message)}
 show('随身背包','');let view,busy=false,gardenView=null;
 $('dialog').addEventListener('close',()=>gardenView?.dispose(),{once:true});
 async function writeBag(command,message){
  if(busy||!view?.isConnected)return;busy=true;const anchor=view,generation=modalWriteGeneration,revision=save.revision;
  for(const el of anchor.querySelectorAll('button,select,input'))el.disabled=true;
  try{await modalFarmWrite(anchor,command,revision,generation);if(anchor.isConnected&&$('dialog').open&&generation===modalWriteGeneration)renderBag(message)}
  catch(e){if(anchor.isConnected&&$('dialog').open&&generation===modalWriteGeneration){try{save=store.load();sync();renderBag(e.message)}catch{$('dialog').close();refreshLocalState();toast(e.message)}}}
  finally{busy=false;if(anchor.isConnected&&$('dialog').open&&generation!==modalWriteGeneration){try{save=store.load();sync();renderBag('操作已取消，请重新选择。')}catch{ $('dialog').close();refreshLocalState()}}}
 }
 function renderBag(message=''){
  const scroll=view?.scrollTop||0;
  const next=createInventoryView({inventory:save.inventory,itemInstances:save.itemInstances,ownedTools:(()=>{const registry=createProjectItemRegistry({typeDefinitions:[createProjectToolItemProvider({tools:save.tools??createTools(),sourceTools:save.sourceTools??null})]});return ['hoe','wateringCan','axe','pickaxe'].map(id=>registry.createItem('(T)'+id));})(),materials:buildings.materials,exploration:save.exploration.inventory,fish,dishes:save.dishes,foodBuffs:save.foodBuffs,onConsumeDish:recipe=>writeBag({type:'consumeDish',recipe},'已享用料理，今日屋外行走稍轻快。'),coins:save.coins,currentCrop,message,canGetStarterSeeds:Object.keys(save.plots).length===0&&Object.values(CROPS).every(({seed,produce})=>save.inventory[seed]===0&&save.inventory[produce]===0),
   onSelectOwnedTool:kind=>{if(busy||!['hoe','wateringCan'].includes(kind))return;selectTool(kind==='hoe'?'till':'water');$('dialog').close();toast(kind==='hoe'?'已拿起锄头，选择可开垦的土地。':'已拿起浇水壶，选择需要浇水的土地。');},
   onInstanceMove:(from,to,mode,bankRevision)=>writeBag({type:'instanceMove',from,to,mode,bankRevision},'物品已重新摆放。'),
   onInstanceOrganize:bankRevision=>writeBag({type:'instanceOrganize',bankRevision},'背包已整理，相同品质与风味已合并。'),
   onInstanceSell:(slot,bankRevision,quantity=1)=>writeBag({type:'instanceSell',slot,quantity,bankRevision},`已按实例价格出售 ${quantity} 个。`),
   onTrade:(side,item,quantity=1)=>writeBag({type:'marketTrade',side,item,quantity},side==='buy'?'购买成功。':`出售了 ${quantity} 个作物。`),
   onExchangeSeeds:(source,target)=>writeBag({type:'exchangeSeeds',source,target},`已用 2 个${CROPS[source].name}换取 1 个${CROPS[target].name}种子。`),
   onStarterSeeds:()=>writeBag({type:'starterSeeds'},'已领取 3 个胡萝卜种子。'),
   onSelectSeed:crop=>{if(busy)return;gardenSeedKind=null;gardenCancel.hidden=true;currentCrop=crop;selectTool('plant');$('crop').value=crop;$('dialog').close();toast(`已选择${CROPS[crop].name}种子，选择土地后播种。`)},
   onSaveSeeds:crop=>writeBag({type:'saveSeeds',crop},`已将 1 个${CROPS[crop].name}留成 2 个种子。`)});
  const fishProduce=document.createElement('section');fishProduce.className='inventory-section';fishProduce.setAttribute('aria-label','鱼塘产物');const roeTitle=document.createElement('h3');roeTitle.textContent='鱼塘产物';const roeCount=document.createElement('p');try{roeCount.textContent=`鱼卵 ×${readFarmFishery(save).produce.pond_roe}`;}catch{roeCount.textContent='鱼塘产物暂时无法读取';}const roeImage=document.createElement('img');roeImage.src=new URL('../assets/2d/fishing/pond-roe.webp',import.meta.url).href;roeImage.alt='鱼塘鱼卵';roeImage.width=48;fishProduce.append(roeTitle,roeImage,roeCount);next.append(fishProduce);
  gardenView?.dispose();gardenView=createGardenView({onChooseSeed:kind=>{if(busy)return;gardenSeedKind=kind;gardenCancel.hidden=false;selectTool('plant');$('dialog').close();updatePlotInfo();toast('已选花种，点击草地或花箱后栽种。');},onAction:async(command,expected)=>{
   if(busy||!view?.isConnected)throw Error('背包正在处理其他操作。');busy=true;const anchor=gardenView.element,generation=modalWriteGeneration;
   try{return await withFarmWriteLock(()=>{if(!anchor.isConnected||!$('dialog').open||document.hidden||generation!==modalWriteGeneration)throw Error('背包已关闭，园艺操作没有保存。');return commitGarden(command,expected);});}finally{busy=false;}
  }});gardenView.render(gardenViewSnapshot());next.append(gardenView.element);
  if(view)view.replaceWith(next);else $('dialog-content').append(next);view=next;view.scrollTop=scroll;
 }
 renderBag();
};
$('kitchen').onclick=()=>{
 if(!world||Math.hypot(world.player.x-currentCottage().kitchen.x,world.player.y-currentCottage().kitchen.y)>115)return;
 refreshLocalState();if(localStateUnavailable){toast('本机存档无法读取，已暂停修改。');return}
 show('小屋厨房','');let view,busy=false;view=createKitchenView({onCook:async recipe=>{
  if(busy)return;busy=true;const anchor=view.element,generation=modalWriteGeneration,revision=save.revision;
  for(const button of anchor.querySelectorAll('button'))button.disabled=true;
  try{await modalFarmWrite(anchor,{type:'cook',recipe},revision,generation,()=>{if(Math.hypot(world.player.x-currentCottage().kitchen.x,world.player.y-currentCottage().kitchen.y)>115)throw Error('请先走近厨房。')});if(anchor.isConnected&&$('dialog').open&&generation===modalWriteGeneration)view.render(workshopViewSnapshot(save),`${COOKING_RECIPES[recipe].name}做好了，已放进背包。`)}
  catch(e){if(anchor.isConnected&&$('dialog').open&&generation===modalWriteGeneration){try{save=store.load();sync();view.render(workshopViewSnapshot(save),e.message)}catch{$('dialog').close();refreshLocalState();toast(e.message)}}}
  finally{busy=false;if(anchor.isConnected&&$('dialog').open&&generation!==modalWriteGeneration){try{save=store.load();sync();view.render(workshopViewSnapshot(save),'操作已取消，请重试。')}catch{$('dialog').close();refreshLocalState()}}}
 },onWorkshop:async(action,id,recipe)=>{
  if(busy||!['start','collect'].includes(action))return;busy=true;const anchor=view.element,generation=modalWriteGeneration,revision=save.revision;
  for(const button of anchor.querySelectorAll('button'))button.disabled=true;
  try{await modalFarmWrite(anchor,action==='start'?{type:'workshopStart',id,recipe}:{type:'workshopCollect',id},revision,generation,()=>{if(!world||Math.hypot(world.player.x-currentCottage().kitchen.x,world.player.y-currentCottage().kitchen.y)>115)throw Error('请先走近厨房。')});if(anchor.isConnected&&$('dialog').open&&generation===modalWriteGeneration)view.render(workshopViewSnapshot(save),action==='start'?'已开始加工，休息后进度会前进。':'加工品已收取，数量显示在工坊中。')}
  catch(e){if(anchor.isConnected&&$('dialog').open&&generation===modalWriteGeneration){try{save=store.load();sync();view.render(workshopViewSnapshot(save),e.message)}catch{$('dialog').close();refreshLocalState();toast(e.message)}}}
  finally{busy=false;if(anchor.isConnected&&$('dialog').open&&generation!==modalWriteGeneration){try{save=store.load();sync();view.render(workshopViewSnapshot(save),'操作已取消，请重试。')}catch{$('dialog').close();refreshLocalState()}}}
 },onProduct:async(side,product)=>{
  if(busy||side!=='sell')return;busy=true;const anchor=view.element,generation=modalWriteGeneration,revision=save.revision;
  for(const button of anchor.querySelectorAll('button'))button.disabled=true;
  try{await modalFarmWrite(anchor,{type:'workshopSell',product,quantity:1},revision,generation,()=>{if(!world||Math.hypot(world.player.x-currentCottage().kitchen.x,world.player.y-currentCottage().kitchen.y)>115)throw Error('请先走近厨房。')});if(anchor.isConnected&&$('dialog').open&&generation===modalWriteGeneration)view.render(workshopViewSnapshot(save),'加工品已出售，经营币已存入农场。')}
  catch(e){if(anchor.isConnected&&$('dialog').open&&generation===modalWriteGeneration){try{save=store.load();sync();view.render(workshopViewSnapshot(save),e.message)}catch{$('dialog').close();refreshLocalState();toast(e.message)}}}
  finally{busy=false;if(anchor.isConnected&&$('dialog').open&&generation!==modalWriteGeneration){try{save=store.load();sync();view.render(workshopViewSnapshot(save),'操作已取消，请重试。')}catch{$('dialog').close();refreshLocalState()}}}
 },onPicnic:()=>{if(busy)return;$('dialog').close();$('pet-room').click()}});$('dialog-content').append(view.element);view.render(workshopViewSnapshot(save));
};
$('fish').onclick=()=>{
 if(!world||Math.hypot(world.player.x-1480,world.player.y-630)>105)return;
 let fishing;try{fishing=createFarmFishingStore({farmStore:store,onCommit:next=>{save=next;syncAfterSave();}});fishing.load()}catch(e){toast(e.message);return}
 let message='',catchName='',busy=false,attempt=null,assisted=false,claimFailed=false,closed=false;let view,timer,hold=null,castEpoch=0,castClock=null;const monotonicNow=()=>performance.now();const fishingScene=world,selectedTarget=selectedPondCastTarget?Object.freeze({...selectedPondCastTarget}):null;selectedPondCastTarget=null;
 const invalidate=()=>{castEpoch++;hold?.cancel();attempt?.invalidate();assisted=false;fishingScene.fishingCastLayer?.cancel();};
 function attach(state,monoAt){castClock={castAt:state.pending.castAt,monoAt};attempt=createFishingAttempt({snapshot:state,wallNow:state.pending.castAt,now:monoAt});assisted=false;claimFailed=false;}
 function castCheck(cast){const checked=resolvePublicPondCast(fishingScene,cast,currentFishingLineObstacles());if(!checked.ok)throw Error(CAST_REFUSALS[checked.reason]||'抛竿位置无效。');return checked;}
 function playCast(target){try{fishingScene.fishingCastLayer?.launch({origin:{x:fishingScene.player.x,y:fishingScene.player.y-42},target,depth:fishingScene.player.y+1});}catch(error){console.warn('Cast saved; animation unavailable',error);}}
 function interact(type){if(closed||busy||!attempt)return;try{attempt.dispatch({type,now:monotonicNow()});render();}catch(e){invalidate();message=e.message;render();}}
 function render(){
  if(closed||!view)return;
  try{
   const state=fishing.load();let session=attempt?.state(),phase=state.pending?'waiting':catchName?'caught':'idle';
   if(state.pending&&!attempt){phase='waiting';message='这是一笔之前留下的鱼竿，请先明确收回，再抛新竿。';}
   if(state.pending&&attempt){
    if(!attempt.matches(state)){invalidate();phase='missed';message='这次抛竿记录已变化，请收竿后重试。';}
    else if(attempt.canClaim(state)){phase=claimFailed?'claim-error':'reeling';if(!busy&&!claimFailed)queueMicrotask(()=>command('reel'));}
    else if(session?.phase==='caught'){phase='missed';}
    else phase=({bite:'ready',reeling:'reeling',escaped:'missed',cancelled:'missed'})[session?.phase]??'waiting';
   }
   view.render({phase,message,catchName,pendingFish:state.pending?.fish,inventory:state.inventory,released:state.released,weather:weatherForDay(save.calendar),season:save.calendar.season,disabled:busy,session,assisted});const button=view.element.querySelector('.fishing-view__action');if(selectedTarget&&['idle','caught','missed'].includes(phase)&&!busy){const held=hold?.state();button.textContent=held?.phase==='charging'?`蓄力 ${Math.min(100,Math.floor((monotonicNow()-held.startedAt)/PUBLIC_POND_ROD.fullChargeMs*100))}% · 松手投竿`:'长按蓄力，松手抛竿';}
  }catch(e){invalidate();view.render({phase:'idle',message:e.message,disabled:true});}
 }
 async function command(type,fish,cast=null){
  if(closed||busy||!view.element.isConnected)return;
  let before;try{before=fishing.load()}catch(e){message=e.message;render();return;}
  if(type==='cast'&&before.pending)type='cancel';
  const intentEpoch=castEpoch,requestedAt=monotonicNow();if(type==='cast'){cast??={target:publicPondFixedTarget(fishingScene),maxDistance:PUBLIC_POND_ROD.maxDistance};try{castCheck(cast);}catch(e){message=e.message;render();return;}}
  const activeAttempt=attempt,generation=modalWriteGeneration,anchor=view.element;busy=true;render();
  try{
   const result=await withFarmWriteLock(()=>{
    if(closed||document.hidden||!document.hasFocus()||generation!==modalWriteGeneration||!$('dialog').open||!anchor.isConnected||!world||Math.hypot(world.player.x-1480,world.player.y-630)>105)throw Error('钓鱼操作已取消，没有保存。');
    if(intentEpoch!==castEpoch||world!==fishingScene)throw Error('抛竿意图已取消。');if(type==='reel'&&monotonicNow()-requestedAt>1500){invalidate();throw Error('保存鱼获等待过久，请收起鱼竿重新开始。');}
    const current=fishing.load();if(current.revision!==before.revision)throw Error('钓鱼记录已变化，请重新选择。');
    if(type==='reel'&&(!activeAttempt||activeAttempt!==attempt||!activeAttempt.canClaim(current)))throw Error('本次收线未完成，鱼获没有保存。');
    const latestFarm=store.load();save=latestFarm;buildings=buildingStore.load();if(type==='cast')castCheck(cast);const monoAt=monotonicNow(),commitAt=type==='reel'&&castClock?castClock.castAt+Math.floor(monoAt-castClock.monoAt):Date.now(),name=type==='release'?FISH[fish].name:current.pending?FISH[current.pending.fish].name:'';
    const next=fishing.commit(type==='release'?{type,fish}:{type},{expectedRevision:before.revision,now:commitAt,weather:weatherForDay(latestFarm.calendar),season:latestFarm.calendar.season});
    if(type==='reel')activeAttempt.markClaimed();return {name,next,monoAt};
   });
   catchName=type==='reel'?result.name:'';message=type==='reel'?`钓到了${result.name}，已放入鱼篓。`:type==='release'?`一条${result.name}游回池塘了。`:type==='cancel'?'鱼竿收好了，随时可以再来。':'';
   if(type==='cast'){attach(result.next,result.monoAt);playCast(cast.target);}else if(type!=='release'){invalidate();attempt=null;assisted=false;claimFailed=false;}
  }catch(e){message=e.message;if(type==='reel')claimFailed=true;}
  finally{busy=false;if(!closed&&anchor.isConnected&&$('dialog').open){if(generation!==modalWriteGeneration){invalidate();message='钓鱼操作已取消，请重试。';}render();}}
 }
 show('池塘钓鱼','');$('dialog').classList.add('fishing-world-dialog');
 const refill=document.createElement('button');refill.type='button';refill.textContent='装满水壶';refill.onclick=async()=>{if(busy||fishing.load().pending)return;busy=true;refill.disabled=true;try{await modalFarmWrite(refill,{type:'sourceSoilTool',tool:'wateringCan',tile:{x:31,y:10},toolPower:0,facing:0},store.load().revision,modalWriteGeneration);toast('水壶已装满，可以继续照顾菜地。');}catch(error){toast(error.message);}finally{busy=false;refill.disabled=false;}};$('dialog-content').append(refill);
 view=createFishingView({onCast:()=>{if(!selectedTarget)command('cast');},onReel:()=>command('reel'),onHook:()=>interact('hook'),onReelStart:()=>{assisted=false;interact('reel-start');},onReelStop:()=>{if(!assisted)interact('reel-stop');},onAssist:()=>{assisted=true;interact('reel-start');},onInterrupt:()=>{invalidate();interact('cancel');},onCancel:()=>command('cancel'),onRelease:id=>command('release',id)});
 $('dialog-content').append(view.element);if(selectedTarget){const note=document.createElement('p');note.className='fishing-cast-target-hint';note.textContent='已选中真实水点。短按竿距较近，长按蓄力可投得更远；可收竿退出后重选落点。';view.element.prepend(note);hold=bindFishingCastHold(view.element.querySelector('.fishing-view__action'),{rod:PUBLIC_POND_ROD,now:monotonicNow,getTarget:()=>selectedTarget,isCurrent:()=>!closed&&!busy&&!fishing.load().pending&&['idle','caught','missed'].includes(view.element.dataset.phase),onRelease:cast=>command('cast',undefined,cast)});}render();
 const interrupt=()=>{invalidate();if(attempt){try{attempt.dispatch({type:'cancel',now:monotonicNow()});}catch{}message='收线已暂停，没有领取鱼获。';render();}};
 const visibility=()=>{if(document.hidden)interrupt();};window.addEventListener('blur',interrupt);document.addEventListener('visibilitychange',visibility);
 timer=setInterval(()=>{if(closed)return;if(document.hidden||!document.hasFocus()){interrupt();return;}if(attempt&&!busy){try{const now=monotonicNow(),state=attempt.state();if(assisted&&state.phase==='reeling'){if(state.tension>=.65&&state.reeling)attempt.dispatch({type:'reel-stop',now});else if(state.tension<=.24&&!state.reeling)attempt.dispatch({type:'reel-start',now});}attempt.dispatch({type:'tick',now});}catch(e){invalidate();message=e.message;}}render();},50);
 $('dialog').addEventListener('close',()=>{closed=true;invalidate();hold?.destroy();$('dialog').classList.remove('fishing-world-dialog');clearInterval(timer);window.removeEventListener('blur',interrupt);document.removeEventListener('visibilitychange',visibility);},{once:true});
};
const activeAlbumSaves=new Set();
function openIslandAlbum(){
 if($('dialog').open)$('dialog').close();
 show('小岛相册',`照片仅保存在本机浏览器中，最多 ${ISLAND_ALBUM_LIMIT} 张，不会自动上传；清除浏览器数据会删除照片，可导出备份转移到其他设备。`);
 const root=document.createElement('div');root.className='island-album';const status=document.createElement('p');status.setAttribute('role','status');status.setAttribute('aria-live','polite');root.append(status);$('dialog-content').append(root);
 let album;try{album=createIslandAlbum()}catch{status.textContent='本机相册不可用。';return}
 const controls=document.createElement('div');controls.className='island-photo-actions';
 const exportButton=document.createElement('button');exportButton.type='button';exportButton.textContent='导出相册备份';
 const importButton=document.createElement('button');importButton.type='button';importButton.textContent='导入相册备份';
 const picker=document.createElement('input');picker.type='file';picker.accept='application/json,.json';picker.hidden=true;
 controls.append(exportButton,importButton,picker);root.prepend(controls);
 exportButton.onclick=async()=>{exportButton.disabled=true;try{const backup=await album.exportBackup();const url=URL.createObjectURL(new Blob([JSON.stringify(backup)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='couplefit-island-album.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);if(root.isConnected)status.textContent='相册备份已生成，请保存到安全位置。'}catch(e){if(root.isConnected)status.textContent=e.message||'备份未生成。'}finally{exportButton.disabled=false}};
 importButton.onclick=()=>picker.click();
 picker.onchange=async()=>{const file=picker.files?.[0];picker.value='';if(!file)return;if(file.size>ISLAND_ALBUM_BACKUP_MAX_BYTES){status.textContent='备份文件过大，未导入任何照片。';return}
  importButton.disabled=true;try{let backup;try{backup=JSON.parse(await file.text())}catch{throw Error('无法读取备份文件，未导入任何照片。')}
   if(!root.isConnected||!$('dialog').open)return;if(!confirm('将备份中的照片加入本机相册？现有照片会保留，重复照片会跳过。'))return;
   const result=await album.importBackup(backup);await render();if(root.isConnected)status.textContent=`已导入 ${result.added} 张，跳过 ${result.skipped} 张重复照片。`;
  }catch(e){if(root.isConnected)status.textContent=e.message||'相册未导入。'}finally{importButton.disabled=false}
 };
 async function render(){try{
  if(activeAlbumSaves.size){status.textContent='正在保存照片…';await Promise.allSettled([...activeAlbumSaves])}
  const photos=await album.list();if(!root.isConnected||!$('dialog').open)return;
  root.querySelector('.island-album-grid')?.remove();status.textContent=photos.length?`已保存 ${photos.length} / ${ISLAND_ALBUM_LIMIT} 张`:'还没有照片。拍照后可以选择收入相册。';
  const grid=document.createElement('div');grid.className='island-album-grid';
  for(const photo of photos){const card=document.createElement('article');card.className='island-album-card';const image=document.createElement('img');image.src=photo.dataUrl;image.alt='保存的小岛照片';image.loading='lazy';const expand=document.createElement('button');expand.type='button';expand.className='island-album-image';expand.setAttribute('aria-label','查看完整照片');expand.setAttribute('aria-expanded','false');expand.onclick=()=>{const open=expand.getAttribute('aria-expanded')!=='true';expand.setAttribute('aria-expanded',String(open));expand.setAttribute('aria-label',open?'收起完整照片':'查看完整照片');card.classList.toggle('is-expanded',open)};expand.append(image);
   const time=document.createElement('time');time.dateTime=new Date(photo.createdAt).toISOString();time.textContent=new Intl.DateTimeFormat('zh-CN',{year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'}).format(photo.createdAt);
   const download=document.createElement('a');download.href=photo.dataUrl;download.download='couplefit-island.png';download.textContent='保存到设备';
   const remove=document.createElement('button');remove.type='button';remove.textContent='删除';remove.setAttribute('aria-label',`删除 ${time.textContent} 的照片`);remove.onclick=async()=>{if(!confirm('删除这张本机照片？删除后无法恢复。'))return;remove.disabled=true;try{await album.remove(photo.id,{expectedCreatedAt:photo.createdAt,expectedDataUrl:photo.dataUrl});await render()}catch(e){if(root.isConnected){status.textContent=e.message;remove.disabled=false}}};
   card.append(expand,time,download,remove);grid.append(card)}root.append(grid);
 }catch(e){if(root.isConnected)status.textContent=e.message||'相册读取失败。'}}
 render();
}
let pendingPhoto=null;
$('photo').onclick=()=>{
 if(pendingPhoto||room||profileEditorOpen||$('dialog').open||!world?.player)return;
 if(document.hidden){toast('回到游戏后再拍照。');return}
 const token={};pendingPhoto=token;$('photo').disabled=true;
 const finish=()=>{if(pendingPhoto!==token)return false;pendingPhoto=null;clearTimeout(token.timer);$('photo').disabled=false;return true};
 token.timer=setTimeout(()=>{if(finish())toast('拍照暂时不可用，请重试。')},5000);
 try{game.renderer.snapshot(image=>{
  if(!finish())return;
  if(!image||typeof image.src!=='string'||!image.src.startsWith('data:image/png')){toast('相片没有生成，请重试。');return}
  if(room||profileEditorOpen||$('dialog').open){toast('当前界面已改变，请重新拍照。');return}
  show('小岛相片','这是当前地图画面。可以保存到设备，或长按图片保存。');
  image.className='island-photo';image.alt='刚刚拍摄的小岛地图画面';
  const saveLink=document.createElement('a');saveLink.className='island-photo-save';saveLink.href=image.src;saveLink.download='couplefit-island.png';saveLink.textContent='保存照片';
  const actions=document.createElement('div');actions.className='island-photo-actions';const keep=document.createElement('button');keep.type='button';keep.textContent='收入本机相册';const albumButton=document.createElement('button');albumButton.type='button';albumButton.textContent='查看相册';albumButton.onclick=openIslandAlbum;
  const status=document.createElement('p');status.setAttribute('role','status');status.setAttribute('aria-live','polite');keep.onclick=async()=>{keep.disabled=true;let task;try{task=createIslandAlbum().add(image.src);activeAlbumSaves.add(task);await task;if(status.isConnected)status.textContent='已收入本机相册。'}catch(e){if(status.isConnected){status.textContent=e.message||'相片未保存。';keep.disabled=false}}finally{if(task)activeAlbumSaves.delete(task)}};
  actions.append(saveLink,keep,albumButton);$('dialog-content').append(image,actions,status);$('dialog').addEventListener('close',()=>{image.removeAttribute('src');saveLink.removeAttribute('href')},{once:true});
 },'image/png')}catch{if(finish())toast('拍照暂时不可用，请重试。')}
};
$('help').onclick=()=>{show('在晴屿慢慢生活','点击草地选择位置，走近后先锄地，再播种、浇水和收获。石路、水边和树旁不能开垦。作物旁的水滴表示需要浇水，金色星光表示可以收获。走近小屋可以打开厨房，用收获制作料理。点击团团或照顾按钮可以打开宠物照护。建造模式可拖动附近家具到空地。方向键和屏幕方向按钮也可移动。走到池塘南岸，可使用钓鱼按钮。当前为本机开发原型：本机四季日历和按天生长为初版；联机、健康积分和最终美术还未完成。');
 const info=document.createElement('p');info.textContent='可备份本机农场、土地、家具、钓鱼及旧版游戏的原始存档；不含健康记录或人物体型。旧版游戏进度尚未自动迁移到新农场，尚不支持在游戏内自动恢复或跨设备同步。';$('dialog-content').append(info);
 const status=document.createElement('p');status.setAttribute('role','status');const button=document.createElement('button');button.type='button';button.textContent='导出本机农场存档';button.onclick=async()=>{
  if(button.disabled)return;button.disabled=true;status.textContent='正在准备备份…';const generation=modalWriteGeneration;
  const read=()=>{if(document.hidden||generation!==modalWriteGeneration||!$('dialog').open||!button.isConnected)throw Error('备份已取消，请重新操作。');return exportLocalFarm()};
  try{let data,uncoordinated=false;try{data=await withFarmWriteLock(read)}catch(e){if(e.code!=='LOCK_UNAVAILABLE')throw e;data=read();uncoordinated=true}
   if(document.hidden||generation!==modalWriteGeneration||!button.isConnected||!$('dialog').open)return;
   const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));const link=document.createElement('a');link.href=url;link.download='couplefit-farm-export.json';document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
   status.textContent=uncoordinated?'已请求下载；当前环境无法协调其他页面，请关闭其他游戏页面后重新备份。':'已请求浏览器下载，请检查下载列表。';
  }catch(e){if(button.isConnected)status.textContent=e.message}finally{if(button.isConnected){button.disabled=false;if(generation!==modalWriteGeneration&&$('dialog').open)status.textContent='备份已取消，请重新操作。'}}
 };$('dialog-content').append(button,status);const albumButton=document.createElement('button');albumButton.type='button';albumButton.textContent='查看小岛相册';albumButton.onclick=openIslandAlbum;$('dialog-content').append(albumButton);
};$('close').onclick=()=>$('dialog').close();
window.CoupleFit2D={getState:()=>({save,terrain,buildings,selectedPlot,player:world?{x:world.player.x,y:world.player.y}:null,destination:destination?{...destination}:null,pendingFarmAction:pendingFarmAction?{...pendingFarmAction}:null}),moveTo:(x,y)=>{selectedPlot=null;cancelNavigation();return navigateTo({x,y})},game};

async function strikeMapResourceClump(id){
 if(!world?.player||room||profileEditorOpen||$('dialog').open||world.actionSprite||pendingFarmAction||pendingFarmWrite||localStateUnavailable)return;
 try{
  save=store.load();terrain=terrainStore.load();legacySoil=legacySoilStore.load();buildings=buildingStore.load();paths=pathStore.load();
  const entity=effectiveResourceClumpLedger()?.entities.find(e=>e.id===id&&!e.destroyed);if(!entity)throw Error('这块矿石已经移除。');
  const point=resourceClumpPoint(entity);selectedPlot=point.id;
  const choices=resourceClumpApproachPoints(entity).sort((a,b)=>Math.hypot(a.x-world.player.x,a.y-world.player.y)-Math.hypot(b.x-world.player.x,b.y-world.player.y));
  if(!choices.some(p=>Math.hypot(p.x-world.player.x,p.y-world.player.y)<18)||!world.navigator.isWalkable(world.player.body.center)){
   for(const position of choices)if(navigateTo(position)){pendingFarmAction={type:'strikeResourceClump',plotId:point.id,resourceClumpId:id};toast('正在走近矿石。');return;}
   throw Error('矿石旁边暂时无法到达。');
  }
  cancelNavigation();const expected=sceneRevisions();
  // Existing hand-work feedback is temporary; this is not a dedicated pickaxe animation.
  world.playFarmAction('adjust',point,()=>commitSceneChange(expected,()=>{
   if(selectedPlot!==point.id||!choices.some(p=>Math.hypot(p.x-world.player.x,p.y-world.player.y)<18))throw Error('位置已改变，请重新选择矿石。');
  },()=>{
   const ticker=(buildings.resourceClumps?.lastSwingTicker??0)+1;
   buildings=buildingStore.commit({type:'strikeResourceClump',id,tool:'pickaxe',swingTicker:ticker},{expectedRevision:expected.buildings,playerPosition:{x:world.player.x,y:world.player.y},resourceClumpActorId:'self',calendar:save.calendar,occupiedPlots:baseFarmOccupiedPlots(),roadTiles:paths.tiles.map(t=>t.tileId)});
   const outcome=buildings.resourceClumps.lastOutcome;
   if(outcome.removed){world.refreshFurnitureCollision();selectedPlot=null;}
   syncAfterSave();world.resourceClumpLayer?.feedback(id,{reducedMotion:world.reduceMotion.matches});
   toast(outcome.removed?'矿石已击碎，石材已存入建造材料。':outcome.reason==='tool-level'?'这块矿石需要更高级的镐。':'开采了一次，矿石的损伤已经保存。');
  }));
 }catch(error){toast(error.message||'开采没有保存。');}
}

// Fence tools live inside the existing construction category, never in the HUD.
const fenceCategory=document.createElement('details');fenceCategory.id='fence-category';fenceCategory.className='build-category';fenceCategory.setAttribute('name','build-category');
const fenceSummary=document.createElement('summary');fenceSummary.textContent='围栏与木门';
const fencePanel=document.createElement('div');fencePanel.className='build-category-panel';
const fenceHint=document.createElement('span');fenceHint.textContent='选一格附近空地摆围栏；点击围栏安装门、开关或拆除。';
const fencePlace=document.createElement('button');fencePlace.id='fence-place';fencePlace.type='button';fencePlace.textContent='摆放木围栏 · 木材2';fencePlace.onclick=()=>{const p=plotById(selectedPlot);if(!p?.id.startsWith('tile-')){toast('先选择附近一格空草地。');return;}performFenceAction({type:'place',tileId:p.id});};
const fenceInventory=document.createElement('span');fenceInventory.id='fence-inventory';fenceInventory.textContent='收回的木栏 0 · 门件 0（摆放优先使用）';fencePanel.append(fenceHint,fenceInventory,fencePlace);fenceCategory.append(fenceSummary,fencePanel);$('build-controls').querySelector('.build-categories').append(fenceCategory);
function fenceActors(){return Object.entries(buildActors()).map(([id,a])=>({id:id==='player'?'self':id,...a}));}
function fenceHostOccupiedPlots(){const fenceIds=new Set(fenceOccupiedPlots(buildings?.fences).map(p=>p.id));return allPlots().filter(p=>!fenceIds.has(p.id));}
async function performFenceAction(command){
 if(!world?.player||room||profileEditorOpen||$('dialog').open||world.actionSprite||pendingFarmAction||pendingFarmWrite||localStateUnavailable)return;
 try{
  save=store.load();terrain=terrainStore.load();legacySoil=legacySoilStore.load();buildings=buildingStore.load();paths=pathStore.load();
  const entity=command.id?buildings.fences?.entities.find(f=>f.id===command.id):null;
  const p=command.type==='place'?tileFromId(command.tileId):entity?fencePoint(entity):null;if(!p)throw Error('围栏或摆放位置已经改变。');
  if((command.type==='place'||command.type==='remove')&&$('build-controls').hidden)throw Error('请在建造菜单中摆放或拆除围栏。');
  selectedPlot=p.id;
  const near=Math.hypot(world.player.body.center.x-p.x,world.player.body.center.y-p.y)<=100;
  if(!near){
   if(command.type==='place')throw Error('请先走近选中的空地。');
   const choices=[{x:p.x-74,y:p.y},{x:p.x+74,y:p.y},{x:p.x,y:p.y+74},{x:p.x,y:p.y-74}].sort((a,b)=>Math.hypot(a.x-world.player.x,a.y-world.player.y)-Math.hypot(b.x-world.player.x,b.y-world.player.y));
   for(const position of choices)if(navigateTo(position)){pendingFarmAction={type:'fenceAction',plotId:p.id,command:{...command}};toast('正在走近围栏。');return;}
   throw Error('围栏附近暂时无法到达。');
  }
  cancelNavigation();const expected=sceneRevisions();
  world.playFarmAction(command.type==='place'?'build':'adjust',p,()=>commitSceneChange(expected,()=>{
   if(selectedPlot!==p.id||Math.hypot(world.player.body.center.x-p.x,world.player.body.center.y-p.y)>100)throw Error('位置已改变，请重新选择围栏。');
   if((command.type==='place'||command.type==='remove')&&$('build-controls').hidden)throw Error('建造操作已取消。');
  },()=>{
   buildings=buildingStore.commit({type:'fenceAction',command},{expectedRevision:expected.buildings,occupiedPlots:fenceHostOccupiedPlots(),roadTiles:paths.tiles.map(t=>t.tileId),calendar:save.calendar,playerPosition:{x:world.player.body.center.x,y:world.player.body.center.y},fenceActors:fenceActors()});
   world.refreshFurnitureCollision();world.cottagePreviewCache=null;syncAfterSave();world.fenceLayer?.feedback(command.id,{reducedMotion:world.reduceMotion.matches});
   toast(({place:'木围栏摆好了，相邻木栏会自动连接。',installGate:'木门安装好了。',toggleGate:command.open?'木门打开了。':'木门关好了。',repair:'围栏修补好了。',remove:'已拆除，返还物品保存在围栏背包。'})[command.type]);
  }));
 }catch(error){toast(error.message||'围栏操作未保存。');}
}

// Crown drops are committed after the visible fall, never on the lethal axe hit.
const treeFalls=new Set();
function animatePlayerTreeFall(scene,tree,image){
 if(treeFalls.has(tree.id))return;treeFalls.add(tree.id);
 const settle=()=>withFarmWriteLock(()=>{
  const b=buildingStore.load(),t=b.trees?.find(t=>t.id===tree.id);if(!t?.lifecycle?.falling)return;
  buildings=buildingStore.commit({type:'treeAction',id:tree.id,action:'finishFall'},{expectedRevision:b.revision,calendar:store.load().calendar});
  world?.refreshFurnitureCollision();syncAfterSave();
 }).catch(error=>toast(error.message||'树木落地结算未保存，请重新进入地图。')).finally(()=>treeFalls.delete(tree.id));
 if(scene.reduceMotion?.matches){queueMicrotask(settle);return;}
 scene.tweens.add({targets:image,angle:tree.lifecycle.shakeLeft?-86:86,alpha:.15,duration:850,ease:'Quad.easeIn',onComplete:settle});
}
$('tree-gather').textContent='摇树收集种子';$('tree-remove').textContent='使用斧头砍伐';
const treeHint=$('tree-category').querySelector('.build-category-panel>span');if(treeHint)treeHint.textContent='树木按游戏日逐阶段生长；摇树采种，砍树后再清理树桩。';

// FruitTree.cs uses the existing construction category, character actions and
// shared write lock. Temporary phase art reuses licensed in-project textures.
const fruitOption=document.createElement('option');fruitOption.value='fruit:cherry';fruitOption.textContent='庭院樱桃果树 · 木4或已有种苗';$('tree-kind').append(fruitOption);
const fruitStock=document.createElement('span');fruitStock.id='fruit-tree-inventory';$('tree-category').querySelector('.build-category-panel').append(fruitStock);
function fruitTreeAt(p){return p?(buildings?.fruitTrees?.trees??[]).find(t=>`tile-${t.tile.x}-${t.tile.y}`===p.id):null;}
function fruitTreePoint(t){return {id:`tile-${t.tile.x}-${t.tile.y}`,x:(t.tile.x+.5)*FARM_CELL,y:(t.tile.y+.5)*FARM_CELL};}
function fruitTreeDescription(t){return `${FRUIT_TREE_CATALOG[t.dataId].DisplayName} · ${t.falling?'正在倒伏':t.stump?'树桩':t.daysUntilMature>0?`还需 ${t.daysUntilMature} 个生长日`:`已成熟 · 树龄 ${Math.max(0,-t.daysUntilMature)} 天`} · 挂果 ${t.fruits.length}/3${t.struckByLightningCountdown?' · 雷击恢复中':''}`;}
function fruitTreeHostOptions(){return {calendar:save.calendar,buildings,cottageLayout:currentCottage(),occupiedPlots:allPlots().filter(p=>!p.fruitTreeId),emptySoilTileIds:[...new Set([...terrain.tiles,...legacySoil.plots])].filter(id=>!save.plots[id]),roadTiles:paths.tiles.map(t=>t.tileId),playerPosition:{x:world.player.x,y:world.player.y},fruitTreeActors:fenceActors(),actors:fenceActors()};}
function previewFruitTree(p){let issue=null;try{applyFruitTreeHostCommand(buildings.fruitTrees,buildings.materials,{type:'plant',dataId:'cherry',tileId:p.id},{...fruitTreeHostOptions(),playerPosition:{x:p.x,y:p.y}});}catch(e){issue=e.message;}const ok=!issue,color=ok?0x82c991:0xe78674;world.buildPreviewGraphics.clear().fillStyle(color,.24).fillRoundedRect(p.x-23,p.y-23,46,46,7).lineStyle(2,color,.95).strokeRoundedRect(p.x-23,p.y-23,46,46,7);world.buildPreviewSprite?.setVisible(false);$('build-preview-info').textContent=issue||'果树需要周围8格空闲，28个生长日成熟；春夏结果。';}
function performFruitTreeAction(command){
 if(!world||world.actionSprite||pendingFarmAction||pendingFarmWrite)return;
 try{save=store.load();buildings=buildingStore.load();terrain=terrainStore.load();legacySoil=legacySoilStore.load();paths=pathStore.load();const tree=buildings.fruitTrees?.trees.find(t=>t.id===command.id),p=command.type==='plant'?plotById(command.tileId):tree&&fruitTreePoint(tree);if(!p)throw Error('请选择空地或果树。');selectedPlot=p.id;
 if(Math.hypot(world.player.x-p.x,world.player.y-p.y)>=95){if(command.type==='plant')throw Error('请先走近种植位置。');if(approachPlot(p)){pendingFarmAction={type:'fruitTreeAction',plotId:p.id,command:{...command}};toast('正在走近果树。');}return;}
 cancelNavigation();const expected=sceneRevisions();world.playFarmAction(command.type==='shake'?'harvest':'build',p,()=>commitSceneChange(expected,()=>{if(selectedPlot!==p.id||Math.hypot(world.player.x-p.x,world.player.y-p.y)>=95)throw Error('位置已变化，请重新选择果树。');if(command.type==='plant'&&$('build-controls').hidden)throw Error('种植操作已取消。');},()=>{const actual={...command};if(actual.type==='tool')actual.swingTicker=(buildings.fruitTrees?.lastSwingTicker??0)+1;buildings=buildingStore.commit({type:'fruitTreeAction',command:actual},{expectedRevision:expected.buildings,...fruitTreeHostOptions()});world.refreshFurnitureCollision();syncAfterSave();const image=world.fruitTreeSprites?.get(actual.id)?.image;if(actual.type==='shake'&&image&&!world.reduceMotion.matches)world.tweens.add({targets:image,angle:4,duration:100,yoyo:true,repeat:2,onComplete:()=>image.setAngle(0)});toast(actual.type==='plant'?'果树种好了，周围留空可正常生长。':actual.type==='shake'?'摇下的果实已保存到果树收纳。':'斧头命中了果树。');}));
 }catch(error){toast(error.message||'果树操作未保存。');}
}
function renderFruitTrees(scene){
 scene.fruitTreeSprites??=new Map();const trees=buildings.fruitTrees?.trees??[],key=JSON.stringify([save.calendar.season,trees]);if(key===scene.fruitTreeRenderKey)return;scene.fruitTreeRenderKey=key;for(const node of scene.fruitTreeSprites.values()){node.image.destroy();for(const i of node.fruits)i.destroy();}scene.fruitTreeSprites.clear();
 for(const t of trees){const p=fruitTreePoint(t),size=t.growthStage===0?38:t.growthStage<3?72:t.growthStage===3?120:200,texture=t.growthStage===0?'seedling':({autumn:'tree-autumn',winter:'tree-winter',summer:'tree-summer'})[save.calendar.season]||'cherry',image=scene.add.image(p.x,p.y,texture).setOrigin(.5,.9).setDisplaySize(size,size*1.04).setDepth(p.y).setFlipX(t.flipped).setAlpha(t.alpha);if(t.struckByLightningCountdown)image.setTint(0x888888);if(t.stump&&!t.falling){const src=image.texture.getSourceImage();image.setCrop(0,src.height*.76,src.width,src.height*.24);}const fruits=[];if(!t.stump)for(let n=0;n<t.fruits.length;n++)fruits.push(scene.add.image(p.x+[-35,25,0][n],p.y-[105,130,80][n],'strawberry').setDisplaySize(18,22).setDepth(p.y+.1));scene.fruitTreeSprites.set(t.id,{image,fruits});if(t.falling)animateFruitTreeFall(scene,t,image);}
 if($('fruit-tree-inventory'))$('fruit-tree-inventory').textContent='果树收纳：'+(Object.entries(buildings.fruitTrees?.inventory??{}).filter(([,n])=>n>0).map(([id,n])=>`${fruitTreeItemLabel(id)} ×${n}`).join(' · ')||'暂无果实或种苗');
}
const fruitFalls=new Set();
function animateFruitTreeFall(scene,t,image){if(fruitFalls.has(t.id))return;fruitFalls.add(t.id);const settle=()=>withFarmWriteLock(()=>{save=store.load();buildings=buildingStore.load();terrain=terrainStore.load();legacySoil=legacySoilStore.load();paths=pathStore.load();if(!buildings.fruitTrees?.trees.find(v=>v.id===t.id)?.falling)return;buildings=buildingStore.commit({type:'fruitTreeAction',command:{type:'finishFall',id:t.id}},{expectedRevision:buildings.revision,...fruitTreeHostOptions()});world?.refreshFurnitureCollision();syncAfterSave();}).catch(e=>toast(e.message||'果树落地结算失败，请重新进入地图。')).finally(()=>fruitFalls.delete(t.id));if(scene.reduceMotion.matches)queueMicrotask(settle);else scene.tweens.add({targets:image,angle:t.shakeLeft?-86:86,alpha:.15,duration:850,ease:'Quad.easeIn',onComplete:settle});}

function fruitTreeItemLabel(id){const [key,quality]=id.split('@');return `${({'sapling:cherry':'樱桃种苗',cherry:'樱桃',sap:'树液',coal:'煤炭'})[key]??key} · ${({0:'普通',1:'银',2:'金',4:'铱'})[quality]??quality}`;}

// Grass tools are contextual; the HUD does not grow a row of permanent buttons.
const workbenchOption=document.createElement('option');workbenchOption.value='workbench';workbenchOption.textContent='制作工作台 · 木6 石2 · 使用近邻箱材料';$('build-kind').append(workbenchOption);
const siloOption=document.createElement('option');siloOption.value='silo';siloOption.textContent='饲草仓 · 木8 石6 · 容量20';$('build-kind').append(siloOption);
const grassCategory=document.createElement('details');grassCategory.id='grass-category';grassCategory.className='build-category';grassCategory.setAttribute('name','build-category');const grassSummary=document.createElement('summary');grassSummary.textContent='草场用品';const grassPanel=document.createElement('div');grassPanel.className='build-category-panel';const grassStock=document.createElement('span');grassStock.id='grass-supplies';grassPanel.append(grassStock);
for(const [item,cost]of Object.entries(GRASS_SHOP)){const button=document.createElement('button');button.dataset.grassBuy=item;button.textContent=`购入${({grassStarter:'牧草种',blueGrassStarter:'蓝草种',scythe:'镰刀'})[item]} · ${cost}经营币`;button.onclick=()=>performGrassAction({type:'buy',item});grassPanel.append(button);}const grassHelp=document.createElement('span');grassHelp.textContent='购买草种→选空草地种下；镰割到饲草仓，或让已领养动物走来吃草。饲草仓在摆放家具中建造。';grassPanel.append(grassHelp);grassCategory.append(grassSummary,grassPanel);$('build-controls').querySelector('.build-categories').append(grassCategory);refreshGrassSupplies();
function refreshGrassSupplies(){if(!$('grass-supplies')||!save)return;const g=save.grass;$('grass-supplies').textContent=`经营币 ${save.coins} · 牧草种 ${g?.supplies.grassStarter??0} · 蓝草种 ${g?.supplies.blueGrassStarter??0} · ${g?.scythe?'已持有镰刀':'尚无镰刀'} · 入仓干草 ${(g?.ledger.silos??[]).reduce((n,s)=>n+s.hay,0)}`;for(const b of grassCategory.querySelectorAll('[data-grass-buy]'))b.disabled=b.dataset.grassBuy==='scythe'&&Boolean(g?.scythe);}
function grassAt(p){return p?(save.grass?.ledger.patches??[]).find(g=>`tile-${g.tile.x}-${g.tile.y}`===p.id):null;}
function grassContextSnapshot(){const b=buildingStore.load(),p=pathStore.load();return {buildingRevision:b.revision,pathRevision:p.revision,playerPosition:{x:world.player.x,y:world.player.y},actors:fenceActors(),animalPositions:world.grassLayer?.positions()??{}};}
async function writeGrass(command){return withFarmWriteLock(()=>{if(document.hidden||room||profileEditorOpen||$('dialog').open||command.type==='buy'&&($('build-controls').hidden||!grassCategory.open))throw Error('草场操作已取消。');save=store.load();buildings=buildingStore.load();paths=pathStore.load();save=store.commit({type:'grassAction',command},{expectedRevision:save.revision,grassContext:grassContextSnapshot()});syncAfterSave();return save;});}
async function grazeAnimalAtGrass(animalId,id,positions){return withFarmWriteLock(()=>{if(document.hidden||room||profileEditorOpen||$('dialog').open)throw Error('放牧暂停，请回到农场。');save=store.load();buildings=buildingStore.load();paths=pathStore.load();const fresh=world.grassLayer.positions(),p=fresh[animalId],expected=positions[animalId];if(!p||!expected||Math.hypot(p.x-expected.x,p.y-expected.y)>2)throw Error('动物位置已变化，请重新放牧。');save=store.commit({type:'grassAction',command:{type:'graze',id,animalId}},{expectedRevision:save.revision,grassContext:{...grassContextSnapshot(),animalPositions:fresh}});syncAfterSave();toast('动物吃到了新鲜牧草，今日喂食已保存。');});}
function performGrassAction(command){
 if(!world||pendingFarmWrite||world.actionSprite||pendingFarmAction)return;
 if(command.type==='buy'){const button=grassCategory.querySelector(`[data-grass-buy="${command.item}"]`);if(button)button.disabled=true;writeGrass(command).then(()=>toast('草场用品已购入，经营币已扣除。')).catch(e=>toast(e.message)).finally(refreshGrassSupplies);return;}
 try{save=store.load();buildings=buildingStore.load();paths=pathStore.load();const patch=save.grass?.ledger.patches.find(g=>g.id===command.id),object=buildings.objects.find(o=>o.id===command.siloId),p=command.type==='plant'?plotById(command.tileId):patch?{id:`tile-${patch.tile.x}-${patch.tile.y}`,x:(patch.tile.x+.5)*48,y:(patch.tile.y+.5)*48}:object&&plotById(object.tileId);if(!p)throw Error('请先选择草地或饲草仓。');selectedPlot=p.id;
 if(Math.hypot(world.player.x-p.x,world.player.y-p.y)>=95){if(command.type==='plant')throw Error('请先走近种草位置。');if(approachPlot(p)){pendingFarmAction={type:'grassAction',plotId:p.id,command:{...command}};toast('正在靠近草场目标。');}return;}
 cancelNavigation();const expected=sceneRevisions();world.playFarmAction(command.type==='plant'?'plant':'adjust',p,()=>commitSceneChange(expected,()=>{if(selectedPlot!==p.id||Math.hypot(world.player.x-p.x,world.player.y-p.y)>=95)throw Error('目标位置已变化。');},()=>{save=store.commit({type:'grassAction',command},{expectedRevision:expected.farm,grassContext:grassContextSnapshot()});syncAfterSave();const outcome=save.grass.ledger.lastOutcome;toast(command.type==='plant'?'牧草种下了，草种已扣除。':command.type==='withdrawHay'?'干草已取到动物饲料背包。':outcome.hayStored?`干草 ${outcome.hayStored} 份已进入饲草仓。`:outcome.hayRemainder?'没有可用仓容量，这次草料没有储存。':'割过牧草，剩余草株已保存。');}));
 }catch(e){toast(e.message||'草场操作未保存。');}
}

function strikeMapGiantCrop(id){
 if(!world||world.actionSprite||pendingFarmWrite||pendingFarmAction)return;
 try{save=store.load();buildings=buildingStore.load();paths=pathStore.load();const entity=save.giantCrops?.entities.find(e=>e.id===id);if(!entity)throw Error('巨型作物已经收获。');const point=giantCropPoint(entity);selectedPlot=point.id;const choices=giantCropApproachPoints(entity).filter(p=>world.navigator.isWalkable(p));if(!choices.length)throw Error('巨型作物周围没有可站立的位置，请先留出通路。');
 if(!choices.some(p=>Math.hypot(p.x-world.player.x,p.y-world.player.y)<18)){for(const p of choices.sort((a,b)=>Math.hypot(a.x-world.player.x,a.y-world.player.y)-Math.hypot(b.x-world.player.x,b.y-world.player.y)))if(navigateTo(p)){pendingFarmAction={type:'strikeGiantCrop',plotId:point.id,id};toast('正在走向巨型作物边缘。');return;}throw Error('暂时走不到巨型作物。');}
 cancelNavigation();const expected=sceneRevisions();world.playFarmAction('build',point,()=>commitSceneChange(expected,()=>{if(selectedPlot!==point.id||!choices.some(p=>Math.hypot(p.x-world.player.x,p.y-world.player.y)<18))throw Error('位置变化，请重新选择巨型作物。');},()=>{const swingTicker=save.giantCrops.lastSwingTicker+1;save=store.commit({type:'giantCropAction',command:{type:'strike',id,swingTicker}},{expectedRevision:expected.farm,grassContext:grassContextSnapshot()});const outcome=save.giantCrops.lastOutcome;world.refreshFurnitureCollision();if(outcome.removed)selectedPlot=null;syncAfterSave();world.giantCropLayer.feedback(id,{reducedMotion:world.reduceMotion.matches});toast(outcome.removed?'巨型南瓜已收获，产物收入背包，九格耕地保留。':'斧头命中了巨型南瓜，损伤已保存。');}));
 }catch(error){toast(error.message||'巨型作物操作没有保存。');}
}

function refreshGiantCropScene(){if(!world?.giantCropLayer)return;world.giantCropLayer.render(save.giantCrops);const geometry=JSON.stringify(giantCropObstacles(save.giantCrops));if(geometry!==world.giantCropGeometry){world.giantCropGeometry=geometry;if(world.player&&world.navigator)world.refreshFurnitureCollision();}}

function workshopViewSnapshot(state){return {...state,workshop:getWorkshopView(state.workshop)};}

// A casting ray uses the same obstacle sources as movement, with zero radius
// and no pond blocker, so its endpoint may actually be in water.
function currentFishingLineObstacles(){const b=currentCottage().blocker;return[{x:b.x-b.width/2,y:b.y-b.height/2,width:b.width,height:b.height},...furnitureObstacles(buildings.objects),...(buildings.schemaVersion>=12?playerTreeObstacles(buildings.trees??[]):treeObstacles(buildings.trees??[])),...fruitTreeObstacles(buildings.fruitTrees),...giantCropObstacles(save.giantCrops),...visibleOriginalTrees(buildings.originalTrees).map(t=>({x:t.x-14,y:t.y-11,width:28,height:22})),...resourceClumpObstacles(effectiveResourceClumpLedger()),...fenceObstacles(buildings.fences?.entities??[])];}

function refreshFishPonds(){if(!world?.fishPondLayer)return;if(!buildings.objects.some(o=>o.kind==='fish_pond')){world.fishPondLayer.render([]);return;}try{world.fishPondLayer.render(fishPondSceneViews(buildings,save,readFarmFishery(save)));}catch(error){world.fishPondLayer.render([]);console.warn('Saved pond projection unavailable',error);}}
function openMapFishPond(id){const object=buildings.objects.find(o=>o.id===id&&o.kind==='fish_pond');if(!object)return;const point=tileFromId(object.tileId),choices=fishPondApproachPoints(object);if(!choices.some(p=>Math.hypot(p.x-world.player.x,p.y-world.player.y)<32)){for(const p of choices.sort((a,b)=>Math.hypot(a.x-world.player.x,a.y-world.player.y)-Math.hypot(b.x-world.player.x,b.y-world.player.y)))if(navigateTo(p)){selectedPlot=point.id;pendingFarmAction={type:'fishFacility',id,plotId:point.id};return;}return;}openFishFacility({kind:'pond',pondId:id});}
function fishFacilityContext(building,target){return{buildingRevision:building.revision,homeId:target.homeId,playerPosition:{x:world.player.x,y:world.player.y},actors:room?.getActors?.()??[],actorId:'local-editor'};}
function readLiveFishFacility(target){const farm=store.load(),building=buildingStore.load(),records=readFishFacility(farm,undefined,target);let item;if(target.kind==='pond')item=building.objects.find(o=>o.id===target.pondId&&o.kind==='fish_pond');else item=building.interiors?.[target.homeId]?.furniture.find(f=>f.id===target.furnitureId&&f.kind==='fish_tank');if(!item)throw Error('设施已变化，请重新选择。');return{farm,building,item,...records,calendar:farm.calendar,inventory:records.ledger.inventory,inventoryRevision:records.ledger.revision,facilityRevision:building.revision,...(target.kind==='pond'?{habitat:pondHabitatFor(records.ledger,target.pondId),pondCapacity:pondHabitatFor(records.ledger,target.pondId).capacity,habitatRevision:pondHabitatFor(records.ledger,target.pondId).revision}:{})};}
function openFishFacility(target){
 try{readLiveFishFacility(target);}catch(error){toast(error.message);return;}
 const activeRoom=room;show(target.kind==='pond'?'养殖塘':'家里的展示缸','');const generation=modalWriteGeneration,lifecycle=Object.freeze({generation,target}),lifetime=new AbortController();let panel,panelSnapshot;
 const current=()=>!lifetime.signal.aborted&&$('dialog').open&&generation===modalWriteGeneration&&!document.hidden&&document.hasFocus()&&room===activeRoom&&!profileEditorOpen;
 const authorize=(t,before)=>{if(!current())return false;if(t.kind==='tank')return Boolean(activeRoom&&!activeRoom.isClosing?.()&&activeRoom.canInteractWithFurniture?.(t.furnitureId));const point=tileFromId(before.item.tileId);return !room&&Math.hypot(world.player.x-point.x,world.player.y-point.y)<=155;};
 const read=t=>readLiveFishFacility(t);
 const commands=createAquacultureCommands({read,isCurrent:()=>current(),authorize,commit:({target:t,before,command})=>{save=store.commit({type:'fisheryAction',command:{type:'transfer',target:t,command,expectedFacilityRevision:before.facilityRevision,expectedInventoryRevision:before.inventoryRevision,expectedRevision:before[t.kind].revision}},{expectedRevision:before.farm.revision,fisheryContext:fishFacilityContext(before.building,t)});return true;}});
 const publish=()=>{save=store.load();buildings=buildingStore.load();syncAfterSave();if(activeRoom)activeRoom.renderFishFacilities?.({room:buildings.interiors[target.homeId],ledger:readFarmFishery(save)});};
 const managementRead=()=>{const before=read(target);return{...before,habitatConfig:POND_HABITAT_CONFIG,materials:{catalog:POND_REQUEST_CATALOG,counts:before.farm.inventory,revision:before.farm.revision},products:{catalog:FISH_PRODUCE_CATALOG,counts:before.ledger.produce,revision:before.inventoryRevision,canAdd:canAddProduce}};};
 const project=()=>{const before=managementRead();panelSnapshot=projectPondPanel(before);const progress=before.ledger.requests?.find(r=>r.pondId===target.pondId),quote=panelSnapshot.habitat.nextRequest,requested=before.ledger.schemaVersion<4||Boolean(before.ledger.sourcePonds.find(s=>s.pondId===target.pondId)?.neededItem);panelSnapshot.clearing={pondId:target.pondId,revision:before.inventoryRevision,inventoryRevision:before.farm.revision,canClear:Boolean(before.pond.species)};panelSnapshot.contribution={pondId:target.pondId,revision:before.inventoryRevision,inventoryRevision:before.farm.revision,request:quote?.request??null,itemName:panelSnapshot.habitat.itemName,delivered:progress?.delivered??0,required:quote?.request.quantity??0,canContribute:Boolean(requested&&quote&&quote.adults>=quote.request.minAdults&&quote.owned>0)};if((progress||!requested)&&quote)quote.canConfirm=false;return panelSnapshot;};
 try{
  if(target.kind==='tank')panel=mountFishFacilityPanel({target,lifecycle,commands,read,signal:lifetime.signal,onSaved:publish});
  else{
   const management=createPondManagementTransactions({read:managementRead,isCurrent:()=>current(),authorize:(_,before)=>authorize(target,before),commit:({type,before,command})=>{save=store.commit({type:'fisheryAction',command:{type:type==='confirmUpgrade'?'upgrade':'collectProduce',target,command,expectedFacilityRevision:before.facilityRevision,expectedInventoryRevision:before.inventoryRevision,expectedRevision:before.pond.revision,expectedHabitatRevision:before.habitat.revision,expectedMaterialRevision:before.materials.revision,expectedProductionRevision:before.production.revision}},{expectedRevision:before.farm.revision,fisheryContext:fishFacilityContext(before.building,target)});return true;}});
   panel=createFishPondPanel({onAction:async request=>{await commands.execute({...request,target,lifecycle,signal:lifetime.signal,expectedFacilityRevision:panelSnapshot.facilityRevision,expectedInventoryRevision:panelSnapshot.inventoryRevision,expectedHabitatRevision:panelSnapshot.habitat.revision});publish();return project();},onManage:async request=>{if(['contribute','clearPond'].includes(request.command.type)){await withFarmWriteLock(()=>{if(!current()||request.signal?.aborted)throw Error('当前请求已取消。');const before=read(target);if(!authorize(target,before)||before.facilityRevision!==request.expectedFacilityRevision||before.pond.revision!==request.expectedPondRevision||before.farm.revision!==request.expectedInventoryRevision||before.inventoryRevision!==request.expectedRevision)throw Error('请求、材料或设施已变化，请重新打开。');save=store.commit({type:'fisheryAction',command:{type:request.command.type,target,expectedFacilityRevision:before.facilityRevision,expectedInventoryRevision:before.inventoryRevision,expectedRevision:before.pond.revision,expectedHabitatRevision:before.habitat.revision,expectedMaterialRevision:before.farm.revision}},{expectedRevision:before.farm.revision,fisheryContext:fishFacilityContext(before.building,target)});});}else await management.execute({...request,lifecycle});publish();return project();}});panel.render(project());
  }
  $('dialog-content').append(panel.element);
 }catch(error){lifetime.abort();$('dialog').close();toast(error.message);return;}
 $('dialog').addEventListener('close',()=>{lifetime.abort();panel.close();},{once:true});
}
