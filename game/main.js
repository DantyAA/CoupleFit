import Phaser from 'phaser';
import {createBodyProfiles,calculateBMI,shapeFromBMI,BODY_PROFILES_KEY} from './body-profile.mjs';
import {createWeightLinks,readLatestLocalWeight,WEIGHT_LINKS_KEY} from './health-weight-link.mjs';
import {openBodyProfileDialog} from './body-profile-dialog.mjs';
import {createCompanionFollow} from './companion-follow.mjs';
import {createCharacterMotion, playWalkDirection, steerManualVelocity, navigationApproachSpeed, strideTimeScale} from './character-motion.mjs';
import {createFurnitureNavigation,furnitureOverlapsActor} from './furniture-collision.mjs';
import {createFarmTerrainStore,FARM_TERRAIN_SAVE_KEY} from './farm-terrain.mjs';
import {createLegacySoilStore,LEGACY_SOIL_SAVE_KEY} from './legacy-soil.mjs';
import {plotOverlapsFurniture} from './farm-furniture-geometry.mjs';
import {previewBuildPlacement} from './build-preview.mjs';
import {createBuildingStore,BUILDINGS,BUILDING_SAVE_KEY,RESOURCE_NODES,resourceDay} from './building-store.mjs';
import {tileAt,tileFromId,canTill} from './farm-geometry.mjs';
import {CROPS,OVERWORLD_SAVE_KEY} from './overworld-systems.mjs';
import {CALENDAR_SAVE_KEY} from './calendar.mjs';
import {cropPresentation} from './crop-presentation.mjs';
import {seasonalAtmosphere} from './season-visuals.mjs';
import {weatherForDay,nextWeather} from './weather.mjs';
import {createFarmCalendarStore,FARM_CALENDAR_SAVE_KEY,LEGACY_FARM_CALENDAR_SAVE_KEY,COOKING_RECIPES,harvestYield} from './farm-calendar-store.mjs';
import {withFarmWriteLock} from './farm-write-lock.mjs';
import {createKitchenView} from './kitchen-view.mjs';
import {openPetRoom} from './pet-room.mjs';
import {createLocalHealthCatView} from './local-health-cat.mjs';
import {createInventoryView} from './inventory-view.mjs';
import {createFishingStore,FISH} from './fishing-store.mjs';
import {exportLocalFarm} from './farm-export.mjs';
import {createFishingView} from './fishing-view.mjs';
import {createIslandAlbum,ISLAND_ALBUM_LIMIT,ISLAND_ALBUM_BACKUP_MAX_BYTES} from './island-album.mjs';
import {createIslandMemories} from './island-memories.mjs';
import './fishing-view.css';
import './inventory-view.css';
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

const $=id=>document.getElementById(id), bodyProfiles=createBodyProfiles(), weightLinks=createWeightLinks(), store=createFarmCalendarStore(), terrainStore=createFarmTerrainStore(), legacySoilStore=createLegacySoilStore(), buildingStore=createBuildingStore();
let profiles=null, profileEditorOpen=false, save, terrain, legacySoil, buildings, world, target=null, destination=null, route=[], toastTimer, currentCrop='carrot', room=null, selectedPlot=null, pendingFarmAction=null, pendingFarmWrite=null, movingFurniture=null, localStateUnavailable=false;
const ACTOR_NAV_RADIUS=20;
const BLOCKERS=[[525,492,300,38],[1480,475,380,165],[360,510,28,22],[870,540,28,22],[250,720,28,22],[920,750,28,22],[185,1010,28,22],[1000,1110,28,22],[1810,570,28,22],[2000,1090,28,22],[1700,1100,28,22],[1350,1300,28,22],[2200,1450,28,22],[360,1450,28,22]];
function cancelNavigation(){target=null;destination=null;route=[];pendingFarmAction=null}
function interruptWorkForMovement(){const interrupted=Boolean(pendingFarmAction||world?.actionSprite||pendingFarmWrite&&!pendingFarmWrite.cancelled);if(pendingFarmWrite)pendingFarmWrite.cancelled=true;if(world?.actionSprite)world.stopFarmAction();cancelNavigation();if(interrupted)toast('已取消操作，没有消耗物品。');}
function pathWithClearanceExit(nav,start,end){const direct=nav.findPath(start,end);if(direct||nav.isWalkable(start))return direct;const exit=nav.findClearanceExit(start),onward=exit&&nav.findPath(exit,end);return onward?[exit,...onward]:null}
function navigateTo(point){if(!world?.navigator||!world.player?.body)return false;const body=world.player.body,offset={x:body.center.x-world.player.x,y:body.center.y-world.player.y};const start={x:body.center.x,y:body.center.y},end={x:point.x+offset.x,y:point.y+offset.y};const path=pathWithClearanceExit(world.navigator,start,end);if(!path){cancelNavigation();toast('那里暂时无法到达，请换个位置试试。');return false}destination={...point};route=path.map(p=>({x:p.x-offset.x,y:p.y-offset.y}));target=route.shift()||null;world.blockedFor=0;return true}
try{save=store.load();terrain=terrainStore.load();legacySoil=legacySoilStore.load();buildings=buildingStore.load()}catch(e){$('notice').textContent=e.message;throw e}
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
function toast(message){$('notice').textContent=message;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('notice').textContent=localStateUnavailable?'本机存档无法读取，已暂停修改，请检查后重试。':'',3500)}
// Leave the initial hint visible briefly, then clear the center of the scene.
toastTimer=setTimeout(()=>{if($('notice').textContent==='点击草地选择，走近后锄地种植。')$('notice').textContent=''},3500);
const SEASON_NAMES={spring:'春',summer:'夏',autumn:'秋',winter:'冬'};
function sync(){ $('game-date').textContent=`${SEASON_NAMES[save.calendar.season]} · ${save.calendar.day}日`;$('game-weather').textContent=weatherForDay(save.calendar)==='rain'?'小雨 · 岛上微凉':'慢慢走，慢慢生活'; $('status').textContent=`亲密 ${save.pet.affection} · 陪伴 ${save.pet.interactions} 次`; world?.drawPlots();world?.drawTrees();world?.drawBuildings();world?.drawResources();updateGatherInfo();refreshBuildPreview();if(buildings)$('build-materials').textContent=`木材 ${buildings.materials.wood} · 石材 ${buildings.materials.stone}`;updatePlotInfo() }
const legacyPlots=Array.from({length:12},(_,i)=>({id:`field-${i+1}`,x:410+(i%4)*64,y:720+Math.floor(i/4)*58}));
function plotById(id){return legacyPlots.find(p=>p.id===id)||tileFromId(id||'')}
function soilExists(id){return terrain.tiles.includes(id)||legacySoil.plots.includes(id)||Boolean(save.plots[id])}
function allPlots(){const ids=new Set([...terrain.tiles,...legacySoil.plots,...Object.keys(save.plots)]);return [...ids].map(plotById).filter(Boolean)}
function updatePlotInfo(){
 const p=plotById(selectedPlot);let suggested=null;
 if(!p){$('plot-info').textContent='点击草地选择地块';for(const id of ['till','plant','water','harvest']){$(id).removeAttribute('data-suggested');$(id).removeAttribute('aria-description')}return}
 const crop=save.plots[p.id],object=buildings?.objects.find(o=>o.tileId===p.id);let detail=object?`${BUILDINGS[object.kind].name} · 可以收回`:soilExists(p.id)?legacySoil.plots.includes(p.id)?'旧耕地 · 可播种':'已开垦 · 可播种':canTill(p)?'草地 · 可以锄地':'这里不能开垦或建造';
 if(crop){const c=CROPS[crop.crop];detail=crop.watered>=c.waters?`${c.name} · 已成熟 · 收获 ${harvestYield(crop.crop,save.calendar.season)} 个${c.bonusSeasons.includes(save.calendar.season)?'（当季 +1）':''}`:`${c.name} · ${crop.wateredToday?'今日已浇水':'需要浇水'} · 生长 ${crop.watered}/${c.waters}天`;if(c.regrowDays)detail+=' · 可再生'}
 const near=world&&Phaser.Math.Distance.Between(world.player.x,world.player.y,p.x,p.y)<95;const text=`${detail}${near?'':' · 走近后操作'}`;if($('plot-info').textContent!==text)$('plot-info').textContent=text;
 if($('build-controls').hidden&&!object&&!localStateUnavailable){const candidate=crop?(crop.watered>=CROPS[crop.crop].waters?'harvest':crop.wateredToday?null:'water'):soilExists(p.id)?'plant':'till';
  try{if(candidate&&!preflightCropAction(candidate,p,currentCrop))suggested=candidate}catch{/* Invalid snapshots never produce an action shortcut. */}}
 for(const id of ['till','plant','water','harvest']){if(id===suggested){if($(id).dataset.suggested!=='true'){$(id).setAttribute('data-suggested','true');$(id).setAttribute('aria-description','当前地块建议使用')}}else{$(id).removeAttribute('data-suggested');$(id).removeAttribute('aria-description')}}
}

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
 try{if(command.type==='harvest'&&save.plots[command.plotId]&&!CROPS[save.plots[command.plotId].crop].regrowDays)preserveImplicitSoil(command.plotId);save=store.commit(command,{expectedRevision:save.revision})}
 catch(e){toast(e.message);if(e.code==='REVISION_CONFLICT'){try{save=store.load();sync()}catch{}}return false}
 const memoryId=({pet:'first_hello',feed:'first_hello',play:'first_hello',gift:'first_hello',plant:'garden_beginning',harvest:'harvest_day'})[command.type];if(memoryId)observeMemory(memoryId);syncAfterSave();return true;
}
class FarmScene extends Phaser.Scene{
 constructor(){super('farm');this.dirs={}}
 preload(){this.load.spritesheet('male-rig-interact',maleRigInteractUrl,{frameWidth:543,frameHeight:724});this.load.spritesheet('male-rig-idle',maleRigIdleUrl,{frameWidth:543,frameHeight:724});this.load.spritesheet('female-rig-idle',femaleRigIdleUrl,{frameWidth:543,frameHeight:724});this.load.image('pond',pondUrl);this.load.image('pond-winter',winterPondUrl);this.load.image('cat',catUrl);this.load.spritesheet('cat-blink',catSheetUrl,{frameWidth:543,frameHeight:724});this.load.image('cottage',cottageUrl);this.load.image('cottage-winter',winterCottageUrl);this.load.image('cherry',treeUrl);this.load.image('tree-autumn',autumnTreeUrl);this.load.image('tree-summer',summerTreeUrl);this.load.image('tree-winter',winterTreeUrl);this.load.image('male',maleUrl);this.load.image('male-idle-back',maleIdleBackUrl);this.load.image('male-idle-side',maleIdleSideUrl);this.load.spritesheet('male-hoe',maleHoeUrl,{frameWidth:543,frameHeight:724});this.load.spritesheet('male-plant',malePlantUrl,{frameWidth:543,frameHeight:724});this.load.spritesheet('male-water',maleWaterUrl,{frameWidth:543,frameHeight:724});this.load.spritesheet('male-harvest',maleHarvestUrl,{frameWidth:543,frameHeight:724});this.load.spritesheet('male-build',maleBuildUrl,{frameWidth:543,frameHeight:724});this.load.spritesheet('male-adjust',maleAdjustUrl,{frameWidth:543,frameHeight:724});this.load.spritesheet('male-walk',maleWalkUrl,{frameWidth:543,frameHeight:724});this.load.spritesheet('male-walk-back',maleWalkBackUrl,{frameWidth:543,frameHeight:724});this.load.spritesheet('male-walk-front',maleWalkFrontUrl,{frameWidth:543,frameHeight:724});this.load.image('female',femaleUrl);this.load.image('female-idle-back',femaleIdleBackUrl);this.load.image('female-idle-side',femaleIdleSideUrl);this.load.spritesheet('female-walk',femaleWalkUrl,{frameWidth:543,frameHeight:724});this.load.spritesheet('female-walk-back',femaleWalkBackUrl,{frameWidth:543,frameHeight:724});this.load.spritesheet('female-walk-front',femaleWalkFrontUrl,{frameWidth:543,frameHeight:724});this.load.image('grass',grassUrl);this.load.image('grass-autumn',autumnGrassUrl);this.load.image('grass-summer',summerGrassUrl);this.load.image('grass-winter',winterGrassUrl);this.load.image('cobble',cobbleUrl);this.load.image('soil',soilUrl);this.load.image('crop-thirsty',thirstyUrl);this.load.image('crop-ready',readyUrl);this.load.image('strawberry',strawberryUrl);this.load.image('carrot',carrotUrl);this.load.image('pumpkin',pumpkinUrl);this.load.image('seedling',seedlingUrl);this.load.image('carrot-young',carrotYoungUrl);this.load.image('strawberry-young',strawberryYoungUrl);this.load.image('pumpkin-young',pumpkinYoungUrl);this.load.image('bench',benchUrl);this.load.image('bench-side',benchSideUrl);this.load.image('resource-stones',stoneUrl);this.load.image('lantern',lanternUrl);this.load.image('planter',planterUrl)}
 create(){world=this;const W=2400,H=1800;this.physics.world.setBounds(0,0,W,H);this.cameras.main.setBounds(0,0,W,H);// Repeating ground textures and independent objects let the world stay explorable.
 this.seasonGraphics=this.add.graphics().setScrollFactor(0).setDepth(100000);
 this.ground=this.add.tileSprite(0,0,W,H,'grass').setOrigin(0).setTileScale(.35).setDepth(-3);
 const pathShape=this.make.graphics({x:0,y:0,add:false});
 pathShape.lineStyle(145,0xffffff).beginPath().moveTo(100,590).lineTo(900,590).lineTo(1420,820).lineTo(2250,820).strokePath();
 pathShape.lineStyle(100,0xffffff).beginPath().moveTo(640,100).lineTo(640,1400).strokePath();
 this.add.tileSprite(0,0,W,H,'cobble').setOrigin(0).setTileScale(.32).setDepth(-2).setMask(pathShape.createGeometryMask());
 this.pondSprite=this.add.image(1480,475,'pond').setDisplaySize(510,340).setDepth(-1);
 this.add.text(1480,635,'池塘 · 走近钓鱼',{fontFamily:'sans-serif',fontSize:'13px',color:'#65452f',backgroundColor:'#f6e4c6',padding:{x:7,y:4}}).setOrigin(.5).setDepth(636);
 this.resourceSprites=new Map();this.plotGraphics=this.add.graphics().setDepth(2);this.soilSprites=new Map();this.plotSprites=new Map();this.cropIndicators=new Map();this.buildingSprites=new Map();
 // Soft contact shadows are separate from sprites and never affect collision or saves.
 if(!this.textures.exists('contact-shadow')){const texture=this.textures.createCanvas('contact-shadow',128,128),ctx=texture.getContext(),gradient=ctx.createRadialGradient(64,64,4,64,64,64);gradient.addColorStop(0,'rgba(61,53,34,0.38)');gradient.addColorStop(.55,'rgba(61,53,34,0.15)');gradient.addColorStop(1,'rgba(61,53,34,0)');ctx.fillStyle=gradient;ctx.fillRect(0,0,128,128);texture.refresh()}
 // Independent sprites are anchored to their feet so that depth follows world Y.
 this.cottageSprite=this.add.image(525,505,'cottage').setOrigin(.5,1).setDisplaySize(550,367).setDepth(505);
 this.treeSprites=[];for(const [x,y,size] of [[360,510,210],[870,540,200],[250,720,200],[920,750,190],[185,1010,200],[1000,1110,220],[1810,570,190],[2000,1090,220],[1700,1100,230],[1350,1300,210],[2200,1450,200],[360,1450,200]]){this.add.image(x,y+4,'contact-shadow').setDisplaySize(size*.43,size*.12).setDepth(y-.1);this.treeSprites.push({sprite:this.add.image(x,y,'cherry').setOrigin(.5,.9).setDisplaySize(size,size*1.04).setDepth(y),size})}
 this.anims.create({key:'walk-female',frames:this.anims.generateFrameNumbers('female-walk',{start:0,end:3}),frameRate:6,repeat:-1});this.anims.create({key:'walk-female-back',frames:this.anims.generateFrameNumbers('female-walk-back',{start:0,end:3}),frameRate:6,repeat:-1});this.anims.create({key:'walk-female-front',frames:this.anims.generateFrameNumbers('female-walk-front',{start:0,end:3}),frameRate:6,repeat:-1});this.companionFollow=createCompanionFollow();this.characterMotion=createCharacterMotion();this.partnerMotion=createCharacterMotion();this.travelSpeed=0;this.reduceMotion=window.matchMedia('(prefers-reduced-motion: reduce)');this.anims.create({key:'walk-male',frames:this.anims.generateFrameNumbers('male-walk',{start:0,end:3}),frameRate:6,repeat:-1});this.anims.create({key:'walk-male-back',frames:this.anims.generateFrameNumbers('male-walk-back',{start:0,end:3}),frameRate:6,repeat:-1});this.anims.create({key:'walk-male-front',frames:this.anims.generateFrameNumbers('male-walk-front',{start:0,end:3}),frameRate:6,repeat:-1});this.partner=this.add.image(680,550,'female').setOrigin(.5,.83).setDisplaySize(105,140).setDepth(550);this.partnerMotion.reset({x:this.partner.x,y:this.partner.y});this.player=this.physics.add.sprite(620,600,'male').setOrigin(.5,.85).setDisplaySize(105,140).setDepth(600);this.player.body.setSize(240,150).setOffset(420,1050);this.player.setCollideWorldBounds(true);
 // Small foot-level blockers avoid treating the whole decorative sprite as solid.
 this.furniturePhysics=[];this.refreshFurnitureCollision();
 for(const [x,y,w,h] of BLOCKERS){const blocker=this.add.zone(x,y,w,h);this.physics.add.existing(blocker,true);this.physics.add.collider(this.player,blocker)}
 this.anims.create({key:'cat-idle-blink',frames:this.anims.generateFrameNumbers('cat-blink',{frames:[0,1,2,3,0]}),frameRate:10,repeat:0});this.cat=this.add.sprite(665,625,'cat-blink',0).setDisplaySize(54,50).setDepth(625);this.catNextBlink=0;this.catFollow=createCompanionFollow({speed:130,stopDistance:60,resumeDistance:90});this.cameras.main.centerOn(this.player.x,this.player.y+155);this.cameras.main.startFollow(this.player,true,.08,.08);this.cameras.main.setFollowOffset(0,-155);this.cameras.main.setScroll(this.player.x-this.cameras.main.width/2,this.player.y+155-this.cameras.main.height/2);this.cameras.main.setZoom(1);this.keys=this.input.keyboard.addKeys('W,A,S,D,UP,DOWN,LEFT,RIGHT',false);const mapTap=p=>{if(this.cat.getBounds().contains(p.worldX,p.worldY)){$('pet-room').click();return}interruptWorkForMovement();this.stopFarmAction();const legacy=legacyPlots.find(q=>soilExists(q.id)&&Math.abs(q.x-p.worldX)<24&&Math.abs(q.y-p.worldY)<24);const tile=tileAt(p.worldX,p.worldY);const plot=legacy||((!$('build-controls').hidden||canTill(tile)||tile&&soilExists(tile.id))?tile:null);selectedPlot=plot?.id??null;if(plot&&(legacy||canTill(plot)||soilExists(plot.id))){const dx=this.player.x-plot.x,dy=this.player.y-plot.y,d=Math.hypot(dx,dy);if(!legacy&&!soilExists(plot.id)&&canTill(plot)&&$('build-controls').hidden){if(Math.hypot(this.player.x-p.worldX,this.player.y-p.worldY)>8)navigateTo({x:p.worldX,y:p.worldY});else cancelNavigation()}else if(d>80)approachPlot(plot);else cancelNavigation()}else if(!plot)navigateTo({x:p.worldX,y:p.worldY});this.drawPlots();updatePlotInfo();refreshBuildPreview()};
 this.contactShadows=[{subject:this.player,image:this.add.image(this.player.x,this.player.y+6,'contact-shadow').setDisplaySize(60,18),offset:6},{subject:this.partner,image:this.add.image(this.partner.x,this.partner.y+6,'contact-shadow').setDisplaySize(60,18),offset:6},{subject:this.cat,image:this.add.image(this.cat.x,this.cat.y+19,'contact-shadow').setDisplaySize(38,12),offset:19}];
 for(const role of ['male','female'])this.anims.create({key:`rig-idle-${role}`,frames:this.anims.generateFrameNumbers(`${role}-rig-idle`,{start:0,end:3}),frameRate:4,repeat:-1});
 this.rigIdleSelf=this.add.sprite(0,0,'male-rig-idle').setVisible(false).play('rig-idle-male');this.rigIdlePartner=this.add.sprite(0,0,'female-rig-idle').setVisible(false).play('rig-idle-female');
 this.input.on('pointerdown',p=>{if(p.event.target.tagName!=='CANVAS'||room||profileEditorOpen||$('dialog').open)return;
  const tile=tileAt(p.worldX,p.worldY),object=!$('build-controls').hidden&&!movingFurniture&&!this.actionSprite&&!pendingFarmAction&&!pendingFarmWrite&&tile&&buildings.objects.find(o=>o.tileId===tile.id);
  if(object&&Math.hypot(this.player.x-tile.x,this.player.y-tile.y)<95){this.furnitureDrag={pointerId:p.id,startX:p.x,startY:p.y,id:object.id,source:tile.id,dragging:false};return}mapTap(p);
 });
 this.input.on('pointermove',p=>{const drag=this.furnitureDrag;if(!drag||drag.pointerId!==p.id||!p.isDown)return;if($('build-controls').hidden||room||profileEditorOpen||$('dialog').open){this.furnitureDrag=null;if(drag.dragging){movingFurniture=null;updateBuildMode()}return}
  if(!drag.dragging&&Math.hypot(p.x-drag.startX,p.y-drag.startY)<12)return;
  if(!drag.dragging){drag.dragging=true;interruptWorkForMovement();this.stopFarmAction();movingFurniture=drag.id;updateBuildMode()}
  const tile=tileAt(p.worldX,p.worldY);selectedPlot=tile?.id??null;this.drawPlots();updatePlotInfo();refreshBuildPreview();
 });
 this.input.on('pointerup',p=>{const drag=this.furnitureDrag;if(!drag||drag.pointerId!==p.id)return;this.furnitureDrag=null;
  if(['pointercancel','touchcancel'].includes(p.event?.type)||room||profileEditorOpen||$('dialog').open||$('build-controls').hidden){if(drag.dragging){movingFurniture=null;updateBuildMode()}return}
  if(!drag.dragging){mapTap(p);return}const tile=tileAt(p.worldX,p.worldY);selectedPlot=tile?.id??null;this.drawPlots();updatePlotInfo();refreshBuildPreview();
  if(!tile||tile.id===drag.source){movingFurniture=null;updateBuildMode();toast('家具保持原位。');return}$('build-move').click();
 });
 this.input.on('pointerupoutside',p=>{const drag=this.furnitureDrag;if(!drag||drag.pointerId!==p.id)return;this.furnitureDrag=null;if(drag.dragging){movingFurniture=null;updateBuildMode();toast('已取消移动家具。')}});this.drawPlots();sync();}
 drawTrees(){if(!this.treeSprites)return;const winter=save.calendar.season==='winter';const cottage=winter?'cottage-winter':'cottage',pond=winter?'pond-winter':'pond';if(this.cottageSprite.texture.key!==cottage)this.cottageSprite.setTexture(cottage).setDisplaySize(550,367);if(this.pondSprite.texture.key!==pond)this.pondSprite.setTexture(pond).setDisplaySize(510,340);const ground=({summer:'grass-summer',autumn:'grass-autumn',winter:'grass-winter'})[save.calendar.season]||'grass';if(this.ground.displayTexture.key!==ground)this.ground.setTexture(ground).setSize(2400,1800).setTileScale(.35);const texture=({summer:'tree-summer',autumn:'tree-autumn',winter:'tree-winter'})[save.calendar.season]||'cherry';for(const {sprite,size} of this.treeSprites)if(sprite.texture.key!==texture)sprite.setTexture(texture).setDisplaySize(size,size*1.04)}
 refreshFurnitureCollision(){cancelNavigation();for(const entry of this.furniturePhysics||[]){entry.collider.destroy();entry.zone.destroy()}this.furniturePhysics=[];const obstacles=BLOCKERS.map(([x,y,width,height])=>({x:x-width/2,y:y-height/2,width,height}));const snapshot=createFurnitureNavigation({width:2400,height:1800,cellSize:24,radius:ACTOR_NAV_RADIUS,obstacles,objects:buildings.objects});this.navigator=snapshot.navigator;for(const r of snapshot.furniture){const zone=this.add.zone(r.x+r.width/2,r.y+r.height/2,r.width,r.height);this.physics.add.existing(zone,true);const collider=this.physics.add.collider(this.player,zone);this.furniturePhysics.push({zone,collider})}}
 drawResources(){if(!this.resourceSprites)return;for(const [id,node] of Object.entries(RESOURCE_NODES)){let item=this.resourceSprites.get(id);if(!item){const image=node.kind==='stone'?this.add.image(node.x,node.y,'resource-stones').setDisplaySize(70,55).setDepth(node.y):null;const label=this.add.text(node.x,node.y-48,node.kind==='wood'?'拾落枝':'拾石料',{fontFamily:'sans-serif',fontSize:'13px',color:'#65452f',backgroundColor:'#f6e4c6',padding:{x:7,y:4}}).setOrigin(.5).setDepth(node.y+1);item={image,label};this.resourceSprites.set(id,item)}const show=resourceNodeVisible(node);item.image?.setVisible(show);item.label.setVisible(show&&!$('build-controls').hidden)}}
 drawBuildings(){if(!this.buildingSprites)return;for(const sprite of this.buildingSprites.values())sprite.destroy();this.buildingSprites.clear();for(const object of buildings.objects){const tile=tileFromId(object.tileId);if(tile){const side=object.kind==='bench'&&object.orientation==='side',texture=side?'bench-side':object.kind;const size=side?[50,68]:{bench:[74,50],lantern:[45,70],planter:[64,60]}[object.kind];this.buildingSprites.set(object.id,this.add.image(tile.x,tile.y,texture).setOrigin(.5,.8).setDisplaySize(...size).setDepth(tile.y))}}}
 updateBodyLayer(role,base){const width=shapeFromBMI(profiles?.[role]?.bmi??null).bodyWidth,key=role==='self'?'selfBodyLayer':'partnerBodyLayer';let layer=this[key];if(!base||Math.abs(width-1)<.001){if(layer){layer.destroy();this[key]=null}if(base)base.setCrop();return}const frame=base.frame,w=frame.width,h=frame.height,split=Math.round(h*.36);base.setCrop(0,0,w,split);if(!layer)this[key]=layer=this.add.image(base.x,base.y,base.texture.key,frame.name);else if(layer.texture.key!==base.texture.key||layer.frame.name!==frame.name)layer.setTexture(base.texture.key,frame.name);layer.setOrigin(base.originX,base.originY).setPosition(base.x,base.y).setDisplaySize(base.displayWidth*width,base.displayHeight).setFlipX(base.flipX).setDepth(base.depth-.01).setVisible(base.visible).setCrop(0,split,w,h-split)}
 stopCompanionWalk(){if(this.companionWalk){this.companionWalk.destroy();this.companionWalk=null}this.partner?.setVisible(true)}
 playRigExperiment(){
  if(room||profileEditorOpen||$('dialog').open)return;
  if(this.reduceMotion.matches){toast('已启用减少动态效果，暂不播放动作试验。');return}
  interruptWorkForMovement();this.stopFarmAction();this.rigIdleSelf.setVisible(false);this.player.body.setVelocity(0,0);this.travelSpeed=0;this.actionKind='rig-experiment';this.player.setVisible(false);
  if(!this.anims.exists('rig-interact-experiment'))this.anims.create({key:'rig-interact-experiment',frames:this.anims.generateFrameNumbers('male-rig-interact',{frames:[0,1,2,3]}),frameRate:2,repeat:0});
  const sprite=this.add.sprite(this.player.x,this.player.y,'male-rig-interact').setOrigin(.5,.85).setDisplaySize(105,140).setDepth(this.player.y);this.actionSprite=sprite;sprite.once('animationcomplete',()=>this.stopFarmAction());sprite.play('rig-interact-experiment');
 }
 stopFarmAction(){if(this.walkSprite){this.walkSprite.destroy();this.walkSprite=null}if(this.actionSprite){this.actionSprite.destroy();this.actionSprite=null}this.actionKind=null;this.player?.setVisible(true)}
 playFarmAction(type,plot,onComplete){const name={till:'hoe',plant:'plant',water:'water',harvest:'harvest',build:'build',adjust:'adjust'}[type];if(!name)return;this.stopFarmAction();this.actionKind=type;cancelNavigation();this.player.body.setVelocity(0,0);this.player.setAngle(0);this.facingLeft=plot.x<this.player.x;this.characterMotion.face(this.facingLeft);this.player.setTexture('male-idle-side').setFlipX(this.facingLeft);this.player.setVisible(false);const sprite=this.add.sprite(this.player.x,this.player.y,`male-${name}`).setOrigin(.5,.85).setDisplaySize(105,140).setDepth(this.player.y).setFlipX(type==='plant'?plot.x>this.player.x:plot.x<this.player.x);this.actionSprite=sprite;const frames=name==='hoe'?[0,1,2,3,2,0]:name==='water'?[0,1,2,1,3]:[0,1,2,3];if(!this.anims.exists(`farm-${name}`))this.anims.create({key:`farm-${name}`,frames:this.anims.generateFrameNumbers(`male-${name}`,{frames}),frameRate:5,repeat:0});sprite.once('animationcomplete',()=>{this.stopFarmAction();onComplete?.()});sprite.play(`farm-${name}`)}
 drawSeasonAtmosphere(time){
  if(!this.seasonGraphics||!this.scale.width||!this.scale.height)return;
  const particles=seasonalAtmosphere({season:save.calendar.season,weather:weatherForDay(save.calendar),width:this.scale.width,height:this.scale.height,timeMs:Math.max(0,time),reducedMotion:this.reduceMotion.matches});
  this.seasonParticles=particles;this.seasonGraphics.clear();
  for(const p of particles){this.seasonGraphics.fillStyle(p.color,p.alpha);if(p.kind==='rain'){this.seasonGraphics.lineStyle(1,p.color,p.alpha).lineBetween(p.x,p.y,p.x-2,p.y+p.size*2)}else if(p.kind==='snow')this.seasonGraphics.fillCircle(p.x,p.y,p.size);else this.seasonGraphics.fillEllipse(p.x,p.y,p.size*2,p.size*(p.kind==='petal'?1.2:.8));}
 }
 drawPlots(){if(!this.plotGraphics)return;const g=this.plotGraphics;g.clear();for(const sprite of this.soilSprites.values())sprite.setVisible(false);for(const sprite of this.plotSprites.values())sprite.setVisible(false);for(const [id,sprite] of this.cropIndicators){if(!Object.hasOwn(save.plots,id)){sprite.destroy();this.cropIndicators.delete(id)}else sprite.setVisible(false)}const list=allPlots();const selected=plotById(selectedPlot);if(selected&&!list.some(p=>p.id===selected.id))list.push(selected);for(const p of list){if(p.id===selectedPlot)g.lineStyle(2,0xfff4b6,.95).strokeRoundedRect(p.x-23,p.y-23,46,46,8);if(soilExists(p.id)){if(!this.soilSprites.has(p.id))this.soilSprites.set(p.id,this.add.image(p.x,p.y,'soil').setDisplaySize(64,64).setDepth(1));const crop=save.plots[p.id];const appearance=crop?cropPresentation(crop):null;this.soilSprites.get(p.id).setTint(appearance?.soilTint??0xffffff).setVisible(true)}const crop=save.plots[p.id];if(!crop)continue;const appearance=cropPresentation(crop);if(!this.plotSprites.has(p.id))this.plotSprites.set(p.id,this.add.image(p.x,p.y-5,'seedling'));this.plotSprites.get(p.id).setTexture(appearance.texture).setDisplaySize(appearance.width,appearance.height).setDepth(p.y+appearance.height/2-5).setVisible(true);if(appearance.indicator){if(!this.cropIndicators.has(p.id))this.cropIndicators.set(p.id,this.add.image(p.x+18,p.y-29,'crop-thirsty').setOrigin(.5,1).setDisplaySize(20,20));this.cropIndicators.get(p.id).setTexture(appearance.indicator==='ready'?'crop-ready':'crop-thirsty').setDepth(p.y+appearance.height/2-4).setVisible(true)}}}
 update(time,delta){if(!this.player)return;if(this.rigIdleSelf.visible){this.rigIdleSelf.setVisible(false).setCrop();if(!this.walkSprite&&!this.actionSprite)this.player.setVisible(true)}if(this.rigIdlePartner.visible){this.rigIdlePartner.setVisible(false).setCrop();if(!this.companionWalk)this.partner.setVisible(true)}for(const {subject,image,offset} of this.contactShadows||[])image.setPosition(subject.x,subject.y+offset).setDepth(subject.y-.1);if(time-(this.lastAtmosphereUpdate??-Infinity)>=80){this.drawSeasonAtmosphere(time);this.lastAtmosphereUpdate=time}$('kitchen').hidden=Math.hypot(this.player.x-525,this.player.y-555)>115;$('fish').hidden=Math.hypot(this.player.x-1480,this.player.y-630)>105;if(room||profileEditorOpen||$('dialog').open){if(pendingFarmWrite)pendingFarmWrite.cancelled=true;const selfPose=this.characterMotion.pose(),partnerPose=this.partnerMotion.pose();this.stopCompanionWalk();this.stopFarmAction();const selfIdle=({back:'male-idle-back',side:'male-idle-side'})[selfPose.direction]||'male',partnerIdle=({back:'female-idle-back',side:'female-idle-side'})[partnerPose.direction]||'female';if(this.player.texture.key!==selfIdle)this.player.setTexture(selfIdle);if(this.partner.texture.key!==partnerIdle)this.partner.setTexture(partnerIdle);this.player.setFlipX(selfPose.direction==='side'&&selfPose.facingLeft);this.partner.setFlipX(partnerPose.direction==='side'&&partnerPose.facingLeft);this.characterMotion.reset({x:this.player.x,y:this.player.y},{preserveDirection:true});cancelNavigation();this.player.body.setVelocity(0,0);this.travelSpeed=0;this.manualVelocity=null;this.player.setDisplaySize(105,140);this.partner.setDisplaySize(105,140);this.updateBodyLayer('self',this.player);this.updateBodyLayer('partner',this.partner);directionPointers.clear();directionKeys.clear();this.dirs={};return}const editing=Boolean(document.activeElement?.closest?.('input,textarea,select,[contenteditable]:not([contenteditable="false"])'));if(editing)for(const key of Object.values(this.keys))key.reset();let x=(this.keys.D.isDown||this.keys.RIGHT.isDown||this.dirs.right?1:0)-(this.keys.A.isDown||this.keys.LEFT.isDown||this.dirs.left?1:0),y=(this.keys.S.isDown||this.keys.DOWN.isDown||this.dirs.down?1:0)-(this.keys.W.isDown||this.keys.UP.isDown||this.dirs.up?1:0);const manualInput=Boolean(x||y);if(manualInput){interruptWorkForMovement()}else if(target){let dx=target.x-this.player.x,dy=target.y-this.player.y;if(Math.hypot(dx,dy)>(this.navigator.isWalkable(this.player.body.center)?8:0.005)){x=dx;y=dy}else{target=route.shift()||null;if(!target){destination=null;const pending=pendingFarmAction;pendingFarmAction=null;if(pending&&pending.plotId===selectedPlot)action(pending.type,pending.crop)}}}let v=new Phaser.Math.Vector2(x,y);if(manualInput){const next=steerManualVelocity(this.manualVelocity||{x:0,y:0},{x,y},delta);this.manualVelocity=next;v.set(next.x,next.y);this.travelSpeed=v.length()}else{this.manualVelocity=null;if(v.length()){this.travelSpeed=Math.min(175,(this.travelSpeed||0)+Math.min(delta,50)*1.4);const distance=v.length();v.normalize().scale(navigationApproachSpeed(distance,this.travelSpeed))}else this.travelSpeed=0}this.player.body.setVelocity(v.x,v.y);if(target&&v.length()){const t=this.player.body.touching;this.blockedFor=(t.left||t.right||t.up||t.down)?(this.blockedFor||0)+delta:0;if(this.blockedFor>600){cancelNavigation();this.blockedFor=0;this.player.body.setVelocity(0,0);toast('前方暂时走不过去，换个方向试试。')}}else this.blockedFor=0;const motion=this.characterMotion.update({position:{x:this.player.x,y:this.player.y},movingIntent:v.length()>0&&this.player.body.velocity.length()>0,delta});this.facingLeft=motion.facingLeft;if(!motion.walking&&!this.actionSprite){const idle=({back:'male-idle-back',side:'male-idle-side'})[motion.direction]||'male';if(this.player.texture.key!==idle)this.player.setTexture(idle)}this.player.setFlipX(motion.direction==='side'&&this.facingLeft);this.player.setAngle(0);if(motion.walking&&!this.actionSprite){if(!this.walkSprite)this.walkSprite=this.add.sprite(this.player.x,this.player.y,'male-walk').setOrigin(.5,.85).setDisplaySize(105,140).play('walk-male');playWalkDirection(this.walkSprite,({back:'walk-male-back',front:'walk-male-front'})[motion.direction]||'walk-male');this.walkSprite.anims.timeScale=strideTimeScale(motion.speed,175);this.walkSprite.setPosition(this.player.x,this.player.y).setFlipX(motion.direction==='side'&&Boolean(this.facingLeft)).setDepth(this.player.y);this.player.setVisible(false)}else if(this.walkSprite){this.walkSprite.destroy();this.walkSprite=null;if(!this.actionSprite)this.player.setVisible(true)}const catX=this.cat.x;const catFollow=this.catFollow.update({position:{x:this.cat.x,y:this.cat.y+18},leader:{x:this.player.body.center.x,y:this.player.body.center.y},now:time,delta,navigator:this.navigator});this.cat.setPosition(catFollow.position.x,catFollow.position.y-18);if(catFollow.moving&&Math.abs(this.cat.x-catX)>.05)this.cat.setFlipX(this.cat.x<catX);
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
  const nextSave=store.load(),nextTerrain=terrainStore.load(),nextLegacySoil=legacySoilStore.load(),nextBuildings=buildingStore.load();
  const changed=JSON.stringify([save,terrain,legacySoil,buildings])!==JSON.stringify([nextSave,nextTerrain,nextLegacySoil,nextBuildings]);
  if(!changed&&!localStateUnavailable)return;
  suspendControls();room?.close();if($('dialog').open)$('dialog').close();
  const furnitureChanged=JSON.stringify(buildings.objects)!==JSON.stringify(nextBuildings.objects);
  save=nextSave;terrain=nextTerrain;legacySoil=nextLegacySoil;buildings=nextBuildings;localStateUnavailable=false;movingFurniture=null;
  if(furnitureChanged)world.refreshFurnitureCollision();updateBuildMode();sync();toast('本机其他页面的更改已更新。');
 }catch{localStateUnavailable=true;suspendControls();room?.close();if($('dialog').open)$('dialog').close();toast('本机存档无法读取，已暂停修改，请检查后重试。')}
}
const watchedLocalKeys=new Set([FARM_CALENDAR_SAVE_KEY,LEGACY_FARM_CALENDAR_SAVE_KEY,FARM_TERRAIN_SAVE_KEY,LEGACY_SOIL_SAVE_KEY,BUILDING_SAVE_KEY,OVERWORLD_SAVE_KEY,CALENDAR_SAVE_KEY]);
window.addEventListener('storage',e=>{if(e.storageArea===localStorage&&(e.key===null||watchedLocalKeys.has(e.key)))refreshLocalState()});
document.addEventListener('visibilitychange',()=>{if(document.hidden)suspendControls();else refreshLocalState()});
// Fail closed if a snapshot could not be validated; a later valid storage event
// or returning to the page retries the read without changing the saved bytes.
document.addEventListener('click',e=>{if(localStateUnavailable&&e.target.closest?.('#till,#plant,#water,#harvest,#gather,#reclaim-soil,#clear-crop,#build-place,#build-move,#build-rotate,#build-remove,#pet-room,#next-day')){e.preventDefault();e.stopImmediatePropagation();toast('本机存档无法读取，已暂停修改，请检查后重试。')}},true);
$('toggle-dpad').onclick=()=>{const pad=$('direction-pad');pad.hidden=!pad.hidden;$('toggle-dpad').setAttribute('aria-expanded',String(!pad.hidden));if(pad.hidden){directionPointers.clear();directionKeys.clear();if(world)world.dirs={}}};
for(const b of document.querySelectorAll('[data-dir]')){
 const dir=b.dataset.dir;
 const clear=e=>{if(directionPointers.get(e.pointerId)!==dir)return;directionPointers.delete(e.pointerId);refreshDirection(dir)};
 b.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse'&&e.button!==0)return;e.preventDefault();directionPointers.set(e.pointerId,dir);if(world)world.dirs[dir]=true;interruptWorkForMovement();b.setPointerCapture(e.pointerId)});
 b.addEventListener('pointerup',clear);b.addEventListener('pointercancel',clear);b.addEventListener('lostpointercapture',clear);
 b.addEventListener('keydown',e=>{if(e.key!==' '&&e.key!=='Enter')return;e.preventDefault();const key=dir+':'+e.key;if(directionKeys.has(key))return;directionKeys.set(key,dir);refreshDirection(dir);interruptWorkForMovement()});
 b.addEventListener('keyup',e=>{if(e.key!==' '&&e.key!=='Enter')return;e.preventDefault();directionKeys.delete(dir+':'+e.key);refreshDirection(dir)});
 b.addEventListener('blur',()=>{directionKeys.delete(dir+': ');directionKeys.delete(dir+':Enter');refreshDirection(dir)});
}

function playCheckedCropAction(type,p,crop){
 const expected={farm:save.revision,terrain:terrain.revision,legacy:legacySoil.revision,buildings:buildings.revision};
 world.playFarmAction(type,p,async()=>{
  const pending={cancelled:false};pendingFarmWrite=pending;
  try{await withFarmWriteLock(()=>{
   if(pending.cancelled||document.hidden||room||profileEditorOpen||$('dialog').open||selectedPlot!==p.id||!isAtFarmStance(p))throw Error('操作已取消，请重新选择土地。');
   const fresh=store.load(),freshTerrain=terrainStore.load(),freshLegacy=legacySoilStore.load(),freshBuildings=buildingStore.load();
   if(fresh.revision!==expected.farm||freshTerrain.revision!==expected.terrain||freshLegacy.revision!==expected.legacy||freshBuildings.revision!==expected.buildings)throw Error('农场已变化，请重新操作。');
   save=fresh;terrain=freshTerrain;legacySoil=freshLegacy;buildings=freshBuildings;
   const problem=preflightCropAction(type,p,crop);if(problem)throw Error(problem);
   action(type,crop,true);
  })}catch(e){refreshLocalState();toast(e.message||'操作未保存。')}finally{if(pendingFarmWrite===pending)pendingFarmWrite=null}
 });
}
function preflightCropAction(type,p,crop){
 const plot=save.plots[p.id];
 if(type==='till'){
  if(plotOverlapsFurniture(p,buildings.objects))return '这里有家具，请先收回。';
  if(soilExists(p.id))return '这块土地已经开垦。';
  if(!canTill(p))return '这里只能走路或休息，不能开垦。';
  return null;
 }
 if(!soilExists(p.id))return '先锄地，再播种。';
 if(type==='plant'){
  if(plot)return '这块地已种植。';
  if(!CROPS[crop]||save.inventory[CROPS[crop].seed]<1)return '种子不足。';
 }else if(type==='water'||type==='harvest'){
  if(!plot)return '这块地还没有作物。';
  const ready=plot.watered>=CROPS[plot.crop].waters;
  if(type==='water'&&ready)return '作物已经成熟，可以收获。';
  if(type==='water'&&plot.wateredToday)return '今天已经浇过水了。';
  if(type==='harvest'&&!ready)return '作物还没有成熟。';
 }
 return null;
}
function action(type,crop=currentCrop,finish=false){if(!world)return;const p=plotById(selectedPlot);if(!p){toast('先点击一块草地或已种植的地块。');return}if(world.actionSprite||pendingFarmAction||(!finish&&pendingFarmWrite)){toast('正在操作，请稍等。');return}if(!isAtFarmStance(p)){cancelNavigation();try{save=store.load();terrain=terrainStore.load();legacySoil=legacySoilStore.load();buildings=buildingStore.load();sync();const problem=preflightCropAction(type,p,crop);if(problem){toast(problem);return}}catch(e){toast(e.message||'农田暂时无法读取。');return}if(approachPlot(p)){pendingFarmAction={type,plotId:p.id,crop};toast('正在走向土地，靠近后开始操作。')}return}cancelNavigation();try{save=store.load();terrain=terrainStore.load();legacySoil=legacySoilStore.load();buildings=buildingStore.load();sync()}catch(e){toast(e.message);return}if(type==='till'){try{buildings=buildingStore.load()}catch(e){toast(e.message);return}try{if(plotOverlapsFurniture(p,buildings.objects)){toast('这里有家具，请先收回。');return}}catch{toast('无法确认家具位置，请稍后再试。');return}if(soilExists(p.id)){toast('这块土地已经开垦。');return}if(!canTill(p)){toast('这里只能走路或休息，不能开垦。');return}if(!finish){playCheckedCropAction('till',p,crop);toast('正在开垦土地。');return}try{terrain=terrainStore.till(p.id,{expectedRevision:terrain.revision});sync();toast('土地开垦好了，可以播种。')}catch(e){toast(e.message);if(e.code==='REVISION_CONFLICT')terrain=terrainStore.load()}return}if(!soilExists(p.id)){toast('先锄地，再播种。');return}if(type==='plant'&&!finish){if(save.plots[p.id]){toast('这块地已种植。');return}if(!CROPS[crop]||save.inventory[CROPS[crop].seed]<1){toast('种子不足。');return}playCheckedCropAction('plant',p,crop);toast('正在播种。');return}if(type==='water'&&!finish){const plot=save.plots[p.id];if(!plot){toast('这块地还没有作物。');return}if(plot.watered>=CROPS[plot.crop].waters){toast('作物已经成熟，可以收获。');return}if(plot.wateredToday){toast('今天已经浇过水了。');return}playCheckedCropAction('water',p,crop);toast('正在浇水。');return}if(type==='harvest'&&!finish){const plot=save.plots[p.id];if(!plot){toast('这块地还没有作物。');return}if(plot.watered<CROPS[plot.crop].waters){toast('作物还没有成熟。');return}playCheckedCropAction('harvest',p,crop);toast('正在收获。');return}let command=type==='plant'?{type,plotId:p.id,crop}:{type,plotId:p.id};const harvested=type==='harvest'?save.plots[p.id]?.crop:null;const harvestAmount=harvested?harvestYield(harvested,save.calendar.season):0;if(commit(command)){toast(type==='plant'?'种子种好了。':type==='water'?'浇过水了。':`收获了 ${harvestAmount} 个作物。${harvested&&CROPS[harvested].regrowDays?'植株会再次结果。':''}`)} }
for(const type of ['till','plant','water','harvest'])$(type).onclick=()=>action(type);
// Stones are decorative pickup points, not new solid obstacles. Hide a point
// if an older farm or furniture save already occupies its footprint.
function resourceNodeVisible(node){return node.kind==='wood'||(!allPlots().some(p=>Math.hypot(p.x-node.x,p.y-node.y)<65)&&!buildings.objects.some(o=>{const p=tileFromId(o.tileId);return p&&Math.hypot(p.x-node.x,p.y-node.y)<65}))}
function nearestResource(){if(!world?.player)return null;return Object.entries(RESOURCE_NODES).filter(([,node])=>resourceNodeVisible(node)).map(([id,node])=>({id,node,distance:Math.hypot(world.player.x-node.x,world.player.y-node.y)})).sort((a,b)=>a.distance-b.distance)[0]||null}
function updateGatherInfo(){const el=$('gather-info');if(!el||!save||!buildings)return;const near=nearestResource();let text='走近树木或石料堆拾取材料';if(near&&near.distance<=100){const wait=Math.max(0,(buildings.resourceReadyDays[near.id]??0)-resourceDay(save.calendar));text=`附近：${near.node.kind==='wood'?'落枝':'石料'} · ${wait?`还需 ${wait} 天恢复`:'可以拾取'}`}if(el.textContent!==text)el.textContent=text}
function sceneRevisions(){return {farm:save.revision,terrain:terrain.revision,legacy:legacySoil.revision,buildings:buildings.revision}}
async function commitSceneChange(expected,validate,mutate){
 const pending={cancelled:false};pendingFarmWrite=pending;
 try{await withFarmWriteLock(()=>{
  if(pending.cancelled||document.hidden||room||profileEditorOpen||$('dialog').open)throw Error('操作已取消，请重新操作。');
  save=store.load();terrain=terrainStore.load();legacySoil=legacySoilStore.load();buildings=buildingStore.load();
  if(save.revision!==expected.farm||terrain.revision!==expected.terrain||legacySoil.revision!==expected.legacy||buildings.revision!==expected.buildings)throw Error('场景已变化，请重新操作。');
  validate();mutate();
 })}catch(e){toast(e.message||'操作未保存。');try{refreshLocalState()}catch{}}finally{if(pendingFarmWrite===pending)pendingFarmWrite=null}
}
$('gather').onclick=()=>{
 if(!world||world.actionSprite||pendingFarmAction||pendingFarmWrite){toast('正在操作，请稍等。');return}
 try{save=store.load();terrain=terrainStore.load();legacySoil=legacySoilStore.load();buildings=buildingStore.load();sync();
  const near=nearestResource();if(!near||near.distance>100){toast('走近标记的树木或石料堆。');return}
  const wait=(buildings.resourceReadyDays[near.id]??0)-resourceDay(save.calendar);if(wait>0){toast(`这里需要再休息 ${wait} 天。`);return}
  const id=near.id,expected=sceneRevisions();
  world.playFarmAction('harvest',near.node,()=>commitSceneChange(expected,()=>{
   const node=RESOURCE_NODES[id];if($('build-controls').hidden||Math.hypot(world.player.x-node.x,world.player.y-node.y)>100)throw Error('位置已改变，请走近材料。');
   if(!resourceNodeVisible(node))throw Error('这里已有农田或家具，暂时无法拾取。');
  },()=>{const node=RESOURCE_NODES[id];buildings=buildingStore.commit({type:'gather',nodeId:id},{expectedRevision:expected.buildings,calendar:save.calendar,playerPosition:{x:world.player.x,y:world.player.y}});sync();toast(`拾取了 ${node.amount} 份${node.kind==='wood'?'木材':'石材'}。`)}));toast('正在拾取材料。');
 }catch(e){toast(e.message)}
};
// Companion and cat are currently sprites rather than physics bodies; use
// conservative foot positions until their collision bodies are introduced.
function furnitureOccupiedByActors(object){return Object.values(buildActors()).some(actor=>furnitureOverlapsActor([object],actor,actor.radius))}
function refreshBuildPreview(){
 if(!world?.player||!buildings)return;const open=!$('build-controls').hidden,p=plotById(selectedPlot);
 $('reclaim-soil').hidden=!(open&&p&&(terrain.tiles.includes(p.id)!==legacySoil.plots.includes(p.id))&&!Object.hasOwn(save.plots,p.id));
 $('reclaim-soil').textContent=p&&legacySoil.plots.includes(p.id)?'整理旧耕地':'恢复草地';
 $('clear-crop').hidden=!(open&&p&&Object.hasOwn(save.plots,p.id));
 if(!world.buildPreviewGraphics)world.buildPreviewGraphics=world.add.graphics();
 if(!open||!p||!p.id.startsWith('tile-')){world.buildPreviewGraphics.clear();world.buildPreviewSprite?.setVisible(false);if($('build-preview-info').textContent!=='选择地面查看摆放预览')$('build-preview-info').textContent='选择地面查看摆放预览';return}
 const selectedObject=!movingFurniture?buildings.objects.find(o=>o.tileId===p.id):null;
 if(selectedObject){world.buildPreviewGraphics.clear();world.buildPreviewSprite?.setVisible(false);const text=selectedObject.kind==='bench'?'已选中长椅 · 可移动、旋转或收回':'已选中家具 · 可移动或收回';if($('build-preview-info').textContent!==text)$('build-preview-info').textContent=text;return}
 const source=movingFurniture?buildings.objects.find(o=>o.id===movingFurniture):null;
 const command=movingFurniture?{type:'move',id:movingFurniture,tileId:p.id}:{type:'place',kind:$('build-kind').value,tileId:p.id};
 const actors=buildActors();
 const result=previewBuildPlacement({command,buildings,occupiedPlots:allPlots(),actors});const kind=source?.kind||$('build-kind').value;
 const near=Math.hypot(world.player.x-p.x,world.player.y-p.y)<95;
 const message=result.ok?(near?(movingFurniture?'可以放置 · 点击放到这里':'可以放置 · 点击放置家具'):'可以放置 · 走近后操作'):result.message;if($('build-preview-info').textContent!==message)$('build-preview-info').textContent=message;
 const color=result.ok?0x82c991:0xe78674,g=world.buildPreviewGraphics;g.clear().fillStyle(color,.24).fillRoundedRect(p.x-23,p.y-23,46,46,7).lineStyle(2,color,.95).strokeRoundedRect(p.x-23,p.y-23,46,46,7).setDepth(p.y+1);
 if(!world.buildPreviewSprite)world.buildPreviewSprite=world.add.image(p.x,p.y,kind);const side=source?.kind==='bench'&&source.orientation==='side',size=side?[50,68]:{bench:[74,50],lantern:[45,70],planter:[64,60]}[kind];
 if(size)world.buildPreviewSprite.setPosition(p.x,p.y).setTexture(side?'bench-side':kind).setOrigin(.5,.8).setDisplaySize(...size).setAlpha(.75).setTint(result.ok?0xffffff:0xffaaaa).setDepth(p.y+2).setVisible(true);else world.buildPreviewSprite.setVisible(false);
}
function updateBuildMode(){const moving=Boolean(movingFurniture);$('build-place').hidden=moving;$('build-kind').hidden=moving;document.querySelector('label[for=build-kind]').hidden=moving;$('build-remove').hidden=moving;$('build-rotate').hidden=moving;$('build-cancel').hidden=!moving;$('build-move').textContent=moving?'放到这里':'移动家具';refreshBuildPreview()}
$('rig-experiment').onclick=()=>world?.playRigExperiment();
$('toggle-build').onclick=()=>{if(pendingFarmWrite)pendingFarmWrite.cancelled=true;const panel=$('build-controls');panel.hidden=!panel.hidden;world?.drawResources();updateGatherInfo();refreshBuildPreview();$('toggle-build').setAttribute('aria-expanded',String(!panel.hidden));updatePlotInfo();if(panel.hidden){if(['build','adjust'].includes(world?.actionKind))world.stopFarmAction();movingFurniture=null;updateBuildMode()}else toast('选择草地建造，也可拖动附近家具。')};
$('build-cancel').onclick=()=>{if(pendingFarmWrite)pendingFarmWrite.cancelled=true;if(world?.actionKind==='adjust')world.stopFarmAction();movingFurniture=null;updateBuildMode();toast('已取消移动家具。')};
function buildActors(){return {player:{x:world.player.body.center.x,y:world.player.body.center.y,radius:ACTOR_NAV_RADIUS},partner:{x:world.partner.x,y:world.partner.y+20,radius:ACTOR_NAV_RADIUS},cat:{x:world.cat.x,y:world.cat.y+18,radius:ACTOR_NAV_RADIUS}}}
function adjustFurniture(command,p){
 const preview=previewBuildPlacement({command,buildings,occupiedPlots:allPlots(),actors:buildActors()});
 if(!preview.ok){toast(preview.message);return}
 const revisions=sceneRevisions();
 world.playFarmAction('adjust',p,()=>commitSceneChange(revisions,()=>{
  if($('build-controls').hidden||selectedPlot!==p.id||Math.hypot(world.player.x-p.x,world.player.y-p.y)>=95||(command.type==='move'&&movingFurniture!==command.id))throw Error('位置已改变，请重新选择。');
  const current=previewBuildPlacement({command,buildings,occupiedPlots:allPlots(),actors:buildActors()});if(!current.ok)throw Error(current.message);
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
   const preview=previewBuildPlacement({command,buildings,occupiedPlots:allPlots(),actors});if(!preview.ok){toast(preview.message);return}
  }
  const revisions=sceneRevisions();
  world.playFarmAction('build',p,()=>commitSceneChange(revisions,()=>{
   if($('build-controls').hidden||selectedPlot!==p.id||Math.hypot(world.player.x-p.x,world.player.y-p.y)>=95)throw Error('位置已改变，请重新选择。');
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
  save=store.load();terrain=terrainStore.load();legacySoil=legacySoilStore.load();buildings=buildingStore.load();
  if(save.revision!==expected.farm||terrain.revision!==expected.terrain||legacySoil.revision!==expected.legacy||buildings.revision!==expected.buildings)throw Error('农场已变化，请重新操作。');
  mutate();sync();
 })}catch(e){refreshLocalState();toast(e.message||'土地操作未保存。')}finally{if(pendingFarmWrite===pending)pendingFarmWrite=null}
}
$('clear-crop').onclick=()=>{
 const p=plotById(selectedPlot);if(!p||!world||world.actionSprite||pendingFarmAction||pendingFarmWrite){toast('请先选择作物并等待当前操作结束。');return}
 if(!isAtFarmStance(p)){toast('先走近这块土地，再清理作物。');return}
 try{
  save=store.load();terrain=terrainStore.load();legacySoil=legacySoilStore.load();buildings=buildingStore.load();const plot=save.plots[p.id];if(!plot){sync();toast('这块地没有作物。');return}
  if(!confirm(`清理${CROPS[plot.crop].name}？作物和已投入的种子不会返还。`))return;
  const expected={farm:save.revision,terrain:terrain.revision,legacy:legacySoil.revision,buildings:buildings.revision};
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
  const expected={farm:save.revision,terrain:terrain.revision,legacy:legacySoil.revision,buildings:buildings.revision};
  world.playFarmAction('till',p,()=>commitLandChange(p,expected,()=>{
   if(Object.hasOwn(save.plots,p.id)||terrain.tiles.includes(p.id)===legacySoil.plots.includes(p.id))throw Error('农场已变化，请重新操作。');
   if(legacySoil.plots.includes(p.id)){legacySoil=legacySoilStore.reclaim(p.id,{expectedRevision:expected.legacy,occupiedPlotIds:Object.keys(save.plots)});toast('旧耕地已整理。')}else{terrain=terrainStore.reclaim(p.id,{expectedRevision:expected.terrain,occupiedPlotIds:Object.keys(save.plots)});toast('土地恢复成草地了。')}
  }));toast('正在整理土地。');
 }catch(e){toast(e.message)}
};
$('build-kind').onchange=()=>refreshBuildPreview();
$('build-place').onclick=()=>buildCommand('place');$('build-remove').onclick=()=>buildCommand('remove');
$('crop').onchange=e=>{currentCrop=e.target.value;updatePlotInfo()};
function petRoomView(state){return {schemaVersion:1,revision:state.revision,inventory:state.inventory,dishes:state.dishes,plots:Object.fromEntries(Object.entries(state.plots).map(([id,p])=>[id,{crop:p.crop,watered:p.watered,wateredToday:p.wateredToday}])),pet:state.pet}}
$('pet-room').onclick=()=>{if(room)return;if(pendingFarmWrite)pendingFarmWrite.cancelled=true;world?.stopFarmAction();cancelNavigation();let healthCatView=null;try{healthCatView=createLocalHealthCatView()}catch{}let memories=null;try{memories=createIslandMemories()}catch{}room=openPetRoom({catUrl,catSheetUrl,state:petRoomView(save),healthCatView,memoryJournal:memories?{load:()=>memories.load(),save:(id,revision)=>{const activeRoom=room,generation=modalWriteGeneration;return withFarmWriteLock(()=>{if(!activeRoom||room!==activeRoom||document.hidden||generation!==modalWriteGeneration)throw Error('手记保存已取消，请重试。');return memories.save(id,{farm:petRoomView(store.load()),expectedRevision:revision})})}}:null,onVisitPlot:kind=>{
 try{save=store.load();terrain=terrainStore.load();legacySoil=legacySoilStore.load();buildings=buildingStore.load();
  if(kind==='kitchen-walk'){
   const kitchenDoor={x:525,y:620};
   if(Math.hypot(world.player.x-525,world.player.y-555)>110&&!navigateTo(kitchenDoor))throw Error('小屋附近暂时无法到达，请调整路径。');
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
function show(title,content){modalWriteGeneration++;if(pendingFarmWrite)pendingFarmWrite.cancelled=true;world?.stopFarmAction();cancelNavigation();$('dialog-content').replaceChildren();const h=document.createElement('h2');h.id='dialog-title';h.textContent=title;const p=document.createElement('p');p.textContent=content;$('dialog-content').append(h);if(content)$('dialog-content').append(p);$('dialog').showModal()}
$('body-profile').onclick=()=>{if(pendingFarmWrite)pendingFarmWrite.cancelled=true;world?.stopFarmAction();world?.stopCompanionWalk();cancelNavigation();profileEditorOpen=true;try{openBodyProfileDialog({repository:bodyProfiles,weightLinks,readLatestWeight:readLatestLocalWeight,onChange:()=>reloadBodyProfiles(),onLinkChange:()=>reloadBodyProfiles(),onClose:()=>{profileEditorOpen=false}})}catch(e){profileEditorOpen=false;toast('人物资料暂时无法打开。')}};
// The identity of the opened dialog and its anchor are checked after the
// lock is granted. No write is made after close, replacement, or blur.
async function modalFarmWrite(anchor,command,expectedRevision,generation,validate=()=>{}){
 return withFarmWriteLock(()=>{
  if(document.hidden||localStateUnavailable||!$('dialog').open||!anchor.isConnected||modalWriteGeneration!==generation)throw Error('界面已关闭或切换，操作没有保存。');
  const current=store.load();if(current.revision!==expectedRevision)throw Error('农场已变化，请重新操作。');validate();
  save=store.commit(command,{expectedRevision:current.revision});if(command.type==='cook')observeMemory('harvest_day');syncAfterSave();return save;
 });
}
$('game-date').onclick=()=>{refreshLocalState();if(localStateUnavailable){toast('本机存档无法读取，已暂停修改，请检查后重试。');return}const counts={water:0,ready:0,watered:0};for(const plot of Object.values(save.plots)){const indicator=cropPresentation(plot).indicator;if(indicator==='needs-water')counts.water++;else if(indicator==='ready')counts.ready++;else counts.watered++}show(`第 ${save.calendar.year} 年 · ${SEASON_NAMES[save.calendar.season]}天 ${save.calendar.day} 日`,`${weatherForDay(save.calendar)==='rain'?'今日小雨：新播种的作物会自动浇水。':'今日天气晴朗。'}游戏时间只在你主动选择后推进。春季草莓、春秋胡萝卜、秋季南瓜收获时额外获得 1 个；其他季节也能正常种植。`);const summary=document.createElement('p');summary.id='day-farm-summary';summary.textContent=Object.keys(save.plots).length?`今日农事：${counts.water} 块待浇水 · ${counts.watered} 块已浇水 · ${counts.ready} 块可收获。已浇水的作物会在新的一天生长。`:'田地里还没有作物，开垦后可以播种。';$('dialog-content').append(summary);
 const forecast=nextWeather(save.calendar),forecastText=document.createElement('p');forecastText.id='weather-forecast';forecastText.textContent=forecast?`明日预报：${forecast.weather==='rain'?'小雨，未成熟作物会自动浇水':'晴朗，作物需要自行浇水'}。`:'日历已到最后一天。';$('dialog-content').append(forecastText);
 const guidance=document.createElement('div');guidance.className='island-photo-actions';const guidanceStatus=document.createElement('p');guidanceStatus.setAttribute('role','status');
 for(const [kind,label,count] of [['needs-water','去照看待浇水的作物',counts.water],['ready','去看看成熟的作物',counts.ready]]){
  if(!count)continue;const button=document.createElement('button');button.type='button';button.textContent=label;
  button.onclick=()=>{try{save=store.load();terrain=terrainStore.load();legacySoil=legacySoilStore.load();buildings=buildingStore.load();const candidates=Object.entries(save.plots).filter(([,plot])=>cropPresentation(plot).indicator===kind).map(([id])=>plotById(id)).filter(Boolean).sort((a,b)=>Math.hypot(a.x-world.player.x,a.y-world.player.y)-Math.hypot(b.x-world.player.x,b.y-world.player.y));
   if(!candidates.length){guidanceStatus.textContent='农田状态已变化，请重新打开日历。';return}
   for(const plot of candidates){if(isAtFarmStance(plot)||approachPlot(plot)){selectedPlot=plot.id;sync();$('dialog').close();toast(kind==='ready'?'去看看成熟的作物。':'去照看需要浇水的作物。');return}}
   guidanceStatus.textContent='暂时找不到可到达的作物，请调整路线。';
  }catch(e){guidanceStatus.textContent=e.message||'农田暂时无法读取。'}};guidance.append(button);
 }
 $('dialog-content').append(guidance,guidanceStatus);const next=document.createElement('button');next.id='next-day';next.textContent='休息，进入下一天';next.onclick=async()=>{if(next.disabled)return;next.disabled=true;const generation=modalWriteGeneration,revision=save.revision;try{await modalFarmWrite(next,{type:'advanceDay'},revision,generation);if(next.isConnected&&$('dialog').open&&modalWriteGeneration===generation){$('dialog').close();toast('新的一天开始了。')}}catch(e){if(next.isConnected&&$('dialog').open&&modalWriteGeneration===generation)toast(e.message||'日期没有改变。')}finally{if(next.isConnected)next.disabled=false}};$('dialog-content').append(next)};
$('bag').onclick=()=>{
 refreshLocalState();if(localStateUnavailable){toast('本机存档无法读取，已暂停修改，请检查后重试。');return}
 let fish=null;try{fish=createFishingStore().load().inventory}catch(e){toast(e.message)}
 show('随身背包','');let view,busy=false;
 async function writeBag(command,message){
  if(busy||!view?.isConnected)return;busy=true;const anchor=view,generation=modalWriteGeneration,revision=save.revision;
  for(const el of anchor.querySelectorAll('button,select'))el.disabled=true;
  try{await modalFarmWrite(anchor,command,revision,generation);if(anchor.isConnected&&$('dialog').open&&generation===modalWriteGeneration)renderBag(message)}
  catch(e){if(anchor.isConnected&&$('dialog').open&&generation===modalWriteGeneration){try{save=store.load();sync();renderBag(e.message)}catch{$('dialog').close();refreshLocalState();toast(e.message)}}}
  finally{busy=false;if(anchor.isConnected&&$('dialog').open&&generation!==modalWriteGeneration){try{save=store.load();sync();renderBag('操作已取消，请重新选择。')}catch{ $('dialog').close();refreshLocalState()}}}
 }
 function renderBag(message=''){
  const scroll=view?.scrollTop||0;
  const next=createInventoryView({inventory:save.inventory,materials:buildings.materials,fish,dishes:save.dishes,currentCrop,message,canGetStarterSeeds:Object.keys(save.plots).length===0&&Object.values(CROPS).every(({seed,produce})=>save.inventory[seed]===0&&save.inventory[produce]===0),
   onExchangeSeeds:(source,target)=>writeBag({type:'exchangeSeeds',source,target},`已用 2 个${CROPS[source].name}换取 1 个${CROPS[target].name}种子。`),
   onStarterSeeds:()=>writeBag({type:'starterSeeds'},'已领取 3 个胡萝卜种子。'),
   onSelectSeed:crop=>{if(busy)return;currentCrop=crop;$('crop').value=crop;$('dialog').close();toast(`已选择${CROPS[crop].name}种子，选择土地后播种。`)},
   onSaveSeeds:crop=>writeBag({type:'saveSeeds',crop},`已将 1 个${CROPS[crop].name}留成 2 个种子。`)});
  if(view)view.replaceWith(next);else $('dialog-content').append(next);view=next;view.scrollTop=scroll;
 }
 renderBag();
};
$('kitchen').onclick=()=>{
 if(!world||Math.hypot(world.player.x-525,world.player.y-555)>115)return;
 refreshLocalState();if(localStateUnavailable){toast('本机存档无法读取，已暂停修改。');return}
 show('小屋厨房','');let view,busy=false;view=createKitchenView({onCook:async recipe=>{
  if(busy)return;busy=true;const anchor=view.element,generation=modalWriteGeneration,revision=save.revision;
  for(const button of anchor.querySelectorAll('button'))button.disabled=true;
  try{await modalFarmWrite(anchor,{type:'cook',recipe},revision,generation,()=>{if(Math.hypot(world.player.x-525,world.player.y-555)>115)throw Error('请先走近厨房。')});if(anchor.isConnected&&$('dialog').open&&generation===modalWriteGeneration)view.render(save,`${COOKING_RECIPES[recipe].name}做好了，已放进背包。`)}
  catch(e){if(anchor.isConnected&&$('dialog').open&&generation===modalWriteGeneration){try{save=store.load();sync();view.render(save,e.message)}catch{$('dialog').close();refreshLocalState();toast(e.message)}}}
  finally{busy=false;if(anchor.isConnected&&$('dialog').open&&generation!==modalWriteGeneration){try{save=store.load();sync();view.render(save,'操作已取消，请重试。')}catch{$('dialog').close();refreshLocalState()}}}
 },onPicnic:()=>{if(busy)return;$('dialog').close();$('pet-room').click()}});$('dialog-content').append(view.element);view.render(save);
};
$('fish').onclick=()=>{
 if(!world||Math.hypot(world.player.x-1480,world.player.y-630)>105)return;
 let fishing;try{fishing=createFishingStore();fishing.load()}catch(e){toast(e.message);return}
 let message='',catchName='',busy=false;let view;let timer;
 function render(){try{const state=fishing.load();const phase=state.pending?(Date.now()>=state.pending.readyAt?'ready':'waiting'):(catchName?'caught':'idle');view.render({phase,message,catchName,inventory:state.inventory,released:state.released,weather:weatherForDay(save.calendar),season:save.calendar.season,disabled:busy});}catch(e){view.render({phase:'idle',message:e.message,disabled:true})}}
 async function command(type,fish){
  if(busy||!view.element.isConnected)return;
  let before;try{before=fishing.load()}catch(e){message=e.message;render();return}
  const generation=modalWriteGeneration,anchor=view.element;busy=true;render();
  try{
   const name=await withFarmWriteLock(()=>{
    if(document.hidden||generation!==modalWriteGeneration||!$('dialog').open||!anchor.isConnected||!world||Math.hypot(world.player.x-1480,world.player.y-630)>105)throw Error('钓鱼操作已取消，没有保存。');
    const current=fishing.load();
    if(current.revision!==before.revision)throw Error('钓鱼记录已变化，请重新选择。');
    const latestFarm=store.load();
    const name=type==='release'?FISH[fish].name:current.pending?FISH[current.pending.fish].name:'';
    fishing.commit(type==='release'?{type,fish}:{type},{expectedRevision:before.revision,now:Date.now(),weather:weatherForDay(latestFarm.calendar),season:latestFarm.calendar.season});
    return name;
   });
   catchName=type==='reel'?name:'';message=type==='reel'?`钓到了${name}，已放入背包。`:type==='release'?`一条${name}游回池塘了。`:type==='cancel'?'鱼竿收好了，随时可以再来。':'';
  }catch(e){message=e.message}
  finally{busy=false;if(anchor.isConnected&&$('dialog').open){if(generation!==modalWriteGeneration)message='钓鱼操作已取消，请重试。';render()}}
 }
 show('池塘钓鱼','');view=createFishingView({onCast:()=>command('cast'),onReel:()=>command('reel'),onCancel:()=>command('cancel'),onRelease:id=>command('release',id)});$('dialog-content').append(view.element);render();timer=setInterval(render,250);$('dialog').addEventListener('close',()=>clearInterval(timer),{once:true});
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
