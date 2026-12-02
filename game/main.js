import Phaser from 'phaser';
import {createNavigator} from './pathfinding.mjs';
import {createFarmTerrainStore} from './farm-terrain.mjs';
import {tileAt,tileFromId,canTill} from './farm-geometry.mjs';
import {createOverworldStore,CROPS} from './overworld-systems.mjs';
import {openPetRoom} from './pet-room.mjs';
import catUrl from '../assets/2d/silver-cat.png';
import catSheetUrl from '../assets/2d/silver-cat-blink.webp';
import cottageUrl from '../assets/2d/cottage.webp';
import treeUrl from '../assets/2d/cherry-tree.webp';
import maleUrl from '../assets/2d/avatar-male.webp';
import maleHoeUrl from '../assets/2d/avatar-male-hoe.webp';
import femaleUrl from '../assets/2d/avatar-female.webp';
import grassUrl from '../assets/2d/grass.webp';
import cobbleUrl from '../assets/2d/cobble.webp';
import soilUrl from '../assets/2d/soil.webp';
import strawberryUrl from '../assets/2d/strawberry.webp';
import carrotUrl from '../assets/2d/carrot.webp';
import pumpkinUrl from '../assets/2d/pumpkin.webp';
import seedlingUrl from '../assets/2d/seedling.webp';

const $=id=>document.getElementById(id), store=createOverworldStore(), terrainStore=createFarmTerrainStore();
let save, terrain, world, target=null, destination=null, route=[], toastTimer, currentCrop='carrot', room=null, selectedPlot=null;
const BLOCKERS=[[525,492,300,38],[1480,475,380,165],[360,510,28,22],[870,540,28,22],[250,720,28,22],[920,750,28,22],[185,1010,28,22],[1000,1110,28,22],[1810,570,28,22],[2000,1090,28,22],[1700,1100,28,22],[1350,1300,28,22],[2200,1450,28,22],[360,1450,28,22]];
function cancelNavigation(){target=null;destination=null;route=[]}
function navigateTo(point){if(!world?.navigator||!world.player?.body)return false;const body=world.player.body,offset={x:body.center.x-world.player.x,y:body.center.y-world.player.y};const start={x:body.center.x,y:body.center.y},end={x:point.x+offset.x,y:point.y+offset.y};const path=world.navigator.findPath(start,end);if(!path){cancelNavigation();toast('那里暂时无法到达，请换个位置试试。');return false}destination={...point};route=path.map(p=>({x:p.x-offset.x,y:p.y-offset.y}));target=route.shift()||null;world.blockedFor=0;return true}
try{save=store.load();terrain=terrainStore.load()}catch(e){$('notice').textContent=e.message;throw e}
function toast(message){$('notice').textContent=message;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('notice').textContent='点击草地选择，走近后锄地种植。',3500)}
function sync(){ $('status').textContent=`亲密 ${save.pet.affection} · 陪伴 ${save.pet.interactions} 次`; world?.drawPlots();updatePlotInfo() }
const legacyPlots=Array.from({length:12},(_,i)=>({id:`field-${i+1}`,x:410+(i%4)*64,y:720+Math.floor(i/4)*58}));
function plotById(id){return legacyPlots.find(p=>p.id===id)||tileFromId(id||'')}
function soilExists(id){return terrain.tiles.includes(id)||Boolean(save.plots[id])}
function allPlots(){const ids=new Set([...terrain.tiles,...Object.keys(save.plots)]);return [...ids].map(plotById).filter(Boolean)}
function updatePlotInfo(){const p=plotById(selectedPlot);if(!p){$('plot-info').textContent='点击草地选择地块';return}const crop=save.plots[p.id];let detail=soilExists(p.id)?'已开垦 · 可播种':'草地 · 可以锄地';if(crop){const c=CROPS[crop.crop];detail=crop.watered>=c.waters?`${c.name} · 已成熟，可收获`:`${c.name} · 浇水 ${crop.watered}/${c.waters}`}const near=world&&Phaser.Math.Distance.Between(world.player.x,world.player.y,p.x,p.y)<95;const text=`${detail}${near?'':' · 走近后操作'}`;if($('plot-info').textContent!==text)$('plot-info').textContent=text}
function commit(command){try{save=store.commit(command,{expectedRevision:save.revision});sync();return true}catch(e){toast(e.message);if(e.code==='REVISION_CONFLICT'){save=store.load();sync()}return false}}
class FarmScene extends Phaser.Scene{
 constructor(){super('farm');this.dirs={}}
 preload(){this.load.image('cat',catUrl);this.load.image('cottage',cottageUrl);this.load.image('cherry',treeUrl);this.load.image('male',maleUrl);this.load.spritesheet('male-hoe',maleHoeUrl,{frameWidth:543,frameHeight:724});this.load.image('female',femaleUrl);this.load.image('grass',grassUrl);this.load.image('cobble',cobbleUrl);this.load.image('soil',soilUrl);this.load.image('strawberry',strawberryUrl);this.load.image('carrot',carrotUrl);this.load.image('pumpkin',pumpkinUrl);this.load.image('seedling',seedlingUrl)}
 create(){world=this;const W=2400,H=1800;this.physics.world.setBounds(0,0,W,H);this.cameras.main.setBounds(0,0,W,H);// Repeating ground textures and independent objects let the world stay explorable.
 this.add.tileSprite(0,0,W,H,'grass').setOrigin(0).setTileScale(.35).setDepth(-3);
 const pathShape=this.make.graphics({x:0,y:0,add:false});
 pathShape.lineStyle(145,0xffffff).beginPath().moveTo(100,590).lineTo(900,590).lineTo(1420,820).lineTo(2250,820).strokePath();
 pathShape.lineStyle(100,0xffffff).beginPath().moveTo(640,100).lineTo(640,1400).strokePath();
 this.add.tileSprite(0,0,W,H,'cobble').setOrigin(0).setTileScale(.32).setDepth(-2).setMask(pathShape.createGeometryMask());
 const g=this.add.graphics().setDepth(-1);g.fillStyle(0x87b9bb).fillEllipse(1480,475,450,250);g.lineStyle(9,0xc5b895).strokeEllipse(1480,475,450,250);
 this.plotGraphics=this.add.graphics().setDepth(2);this.soilSprites=new Map();this.plotSprites=new Map();
 // Independent sprites are anchored to their feet so that depth follows world Y.
 this.add.image(525,505,'cottage').setOrigin(.5,1).setDisplaySize(550,367).setDepth(505);
 for(const [x,y,size] of [[360,510,210],[870,540,200],[250,720,200],[920,750,190],[185,1010,200],[1000,1110,220],[1810,570,190],[2000,1090,220],[1700,1100,230],[1350,1300,210],[2200,1450,200],[360,1450,200]])this.add.image(x,y,'cherry').setOrigin(.5,.9).setDisplaySize(size,size*1.04).setDepth(y);
 this.partner=this.add.image(680,550,'female').setOrigin(.5,.83).setDisplaySize(105,140).setDepth(550);this.player=this.physics.add.sprite(620,600,'male').setOrigin(.5,.85).setDisplaySize(105,140).setDepth(600);this.player.body.setSize(240,150).setOffset(420,1050);this.player.setCollideWorldBounds(true);
 // Small foot-level blockers avoid treating the whole decorative sprite as solid.
 this.navigator=createNavigator({width:W,height:H,cellSize:24,radius:20,obstacles:BLOCKERS.map(([x,y,width,height])=>({x:x-width/2,y:y-height/2,width,height}))});
 for(const [x,y,w,h] of BLOCKERS){const blocker=this.add.zone(x,y,w,h);this.physics.add.existing(blocker,true);this.physics.add.collider(this.player,blocker)}
 this.cat=this.add.image(665,625,'cat').setDisplaySize(54,50).setDepth(625);this.catPhase=0;this.cameras.main.startFollow(this.player,true,.08,.08);this.cameras.main.setFollowOffset(0,-70);this.cameras.main.setZoom(1);this.keys=this.input.keyboard.addKeys('W,A,S,D,UP,DOWN,LEFT,RIGHT');this.input.on('pointerdown',p=>{if(p.event.target.tagName!=='CANVAS'||room||$('dialog').open)return;const legacy=legacyPlots.find(q=>save.plots[q.id]&&Math.abs(q.x-p.worldX)<24&&Math.abs(q.y-p.worldY)<24);const tile=tileAt(p.worldX,p.worldY);const plot=legacy||(canTill(tile)?tile:null);selectedPlot=plot?.id??null;if(plot){const dx=this.player.x-plot.x,dy=this.player.y-plot.y,d=Math.hypot(dx,dy);if(d>80)navigateTo({x:plot.x+dx/d*70,y:plot.y+dy/d*70});else cancelNavigation()}else navigateTo({x:p.worldX,y:p.worldY});this.drawPlots();updatePlotInfo()});this.drawPlots();sync();}
 stopFarmAction(){if(this.actionSprite){this.actionSprite.destroy();this.actionSprite=null}this.player?.setVisible(true)}
 playFarmAction(type,plot){if(type!=='till')return;this.stopFarmAction();cancelNavigation();this.player.body.setVelocity(0,0);this.player.setAngle(0);this.player.setVisible(false);const sprite=this.add.sprite(this.player.x,this.player.y,'male-hoe').setOrigin(.5,.85).setDisplaySize(105,140).setDepth(this.player.y).setFlipX(plot.x<this.player.x);this.actionSprite=sprite;if(!this.anims.exists('farm-hoe'))this.anims.create({key:'farm-hoe',frames:this.anims.generateFrameNumbers('male-hoe',{start:0,end:3}),frameRate:5,repeat:0});sprite.once('animationcomplete',()=>this.stopFarmAction());sprite.play('farm-hoe')}
 drawPlots(){if(!this.plotGraphics)return;const g=this.plotGraphics;g.clear();for(const sprite of this.soilSprites.values())sprite.setVisible(false);for(const sprite of this.plotSprites.values())sprite.setVisible(false);const list=allPlots();const selected=plotById(selectedPlot);if(selected&&!list.some(p=>p.id===selected.id))list.push(selected);for(const p of list){if(p.id===selectedPlot)g.lineStyle(2,0xfff4b6,.95).strokeRoundedRect(p.x-23,p.y-23,46,46,8);if(soilExists(p.id)){if(!this.soilSprites.has(p.id))this.soilSprites.set(p.id,this.add.image(p.x,p.y,'soil').setDisplaySize(64,64).setDepth(1));this.soilSprites.get(p.id).setVisible(true)}const crop=save.plots[p.id];if(!crop)continue;const ripe=crop.watered>=CROPS[crop.crop].waters;if(!this.plotSprites.has(p.id))this.plotSprites.set(p.id,this.add.image(p.x,p.y-5,'seedling').setDepth(3));this.plotSprites.get(p.id).setTexture(ripe?crop.crop:'seedling').setDisplaySize(ripe?58:40,ripe?54:38).setVisible(true)}}
 update(time,delta){if(!this.player)return;if(room||$('dialog').open){cancelNavigation();this.player.body.setVelocity(0,0);this.dirs={};return}let x=(this.keys.D.isDown||this.keys.RIGHT.isDown||this.dirs.right?1:0)-(this.keys.A.isDown||this.keys.LEFT.isDown||this.dirs.left?1:0),y=(this.keys.S.isDown||this.keys.DOWN.isDown||this.dirs.down?1:0)-(this.keys.W.isDown||this.keys.UP.isDown||this.dirs.up?1:0);if(x||y){cancelNavigation();if(this.actionSprite)this.stopFarmAction()}else if(target){let dx=target.x-this.player.x,dy=target.y-this.player.y;if(Math.hypot(dx,dy)>8){x=dx;y=dy}else{target=route.shift()||null;if(!target)destination=null}}let v=new Phaser.Math.Vector2(x,y);if(v.length())v.normalize().scale(175);this.player.body.setVelocity(v.x,v.y);if(target&&v.length()){const t=this.player.body.touching;this.blockedFor=(t.left||t.right||t.up||t.down)?(this.blockedFor||0)+delta:0;if(this.blockedFor>600){cancelNavigation();this.blockedFor=0;this.player.body.setVelocity(0,0);toast('前方暂时走不过去，换个方向试试。')}}else this.blockedFor=0;this.player.setFlipX(v.x<0);this.player.setAngle(v.length()?Math.sin(time/120)*2:0);const dx=this.player.x-this.cat.x,dy=this.player.y-this.cat.y;if(Math.hypot(dx,dy)>75){const f=Math.min(1,delta/900);this.cat.x+=dx*f;this.cat.y+=dy*f}this.cat.setAngle(Math.sin(time/650)*2);this.cat.setFlipX(dx<0);this.partner.x+=(this.player.x+60-this.partner.x)*Math.min(1,delta/1800);this.partner.y+=(this.player.y-45-this.partner.y)*Math.min(1,delta/1800);this.player.setDepth(this.player.y);this.partner.setDepth(this.partner.y);this.cat.setDepth(this.cat.y);if(selectedPlot&&time-(this.lastPlotInfoUpdate||0)>250){updatePlotInfo();this.lastPlotInfoUpdate=time}}
}
const game=new Phaser.Game({type:Phaser.AUTO,parent:'game',width:innerWidth,height:innerHeight,backgroundColor:'#a9c689',physics:{default:'arcade'},scene:FarmScene,scale:{mode:Phaser.Scale.RESIZE,autoCenter:Phaser.Scale.CENTER_BOTH}});
$('toggle-dpad').onclick=()=>{const pad=$('direction-pad');pad.hidden=!pad.hidden;$('toggle-dpad').setAttribute('aria-expanded',String(!pad.hidden));if(pad.hidden&&world)world.dirs={}};
for(const b of document.querySelectorAll('[data-dir]')){const dir=b.dataset.dir;const clear=()=>{if(world)world.dirs[dir]=false};b.addEventListener('pointerdown',e=>{e.preventDefault();if(world)world.dirs[dir]=true;cancelNavigation();b.setPointerCapture(e.pointerId)});b.addEventListener('pointerup',clear);b.addEventListener('pointercancel',clear);b.addEventListener('lostpointercapture',clear)}
function action(type){if(!world)return;const p=plotById(selectedPlot);if(!p){toast('先点击一块草地或已种植的地块。');return}if(Phaser.Math.Distance.Between(world.player.x,world.player.y,p.x,p.y)>=95){toast('走近选择的土地后再操作。');return}if(type==='till'){if(soilExists(p.id)){toast('这块土地已经开垦。');return}if(!canTill(p)){toast('这里只能走路或休息，不能开垦。');return}try{terrain=terrainStore.till(p.id,{expectedRevision:terrain.revision});sync();world.playFarmAction('till',p);toast('土地开垦好了，可以播种。')}catch(e){toast(e.message);if(e.code==='REVISION_CONFLICT')terrain=terrainStore.load()}return}if(!soilExists(p.id)){toast('先锄地，再播种。');return}let command=type==='plant'?{type,plotId:p.id,crop:currentCrop}:{type,plotId:p.id};if(commit(command)){world.stopFarmAction();toast(type==='plant'?'种子种好了。':type==='water'?'浇过水了。':'收获成功。')} }
for(const type of ['till','plant','water','harvest'])$(type).onclick=()=>action(type);
$('crop').onchange=e=>{currentCrop=e.target.value};
$('pet-room').onclick=()=>{if(room)return;room=openPetRoom({catUrl,catSheetUrl,state:save,onAction:type=>{if(!commit({type}))throw Error('照护未保存');return save},onClose:()=>{room=null}})};
function show(title,content){$('dialog-content').replaceChildren();const h=document.createElement('h2');h.textContent=title;const p=document.createElement('p');p.textContent=content;$('dialog-content').append(h,p);$('dialog').showModal()}
$('bag').onclick=()=>show('随身背包',`胡萝卜种子 ${save.inventory.carrotSeed} · 草莓种子 ${save.inventory.strawberrySeed} · 南瓜种子 ${save.inventory.pumpkinSeed}\n胡萝卜 ${save.inventory.carrot} · 草莓 ${save.inventory.strawberry} · 南瓜 ${save.inventory.pumpkin}。`);
$('help').onclick=()=>show('在晴屿慢慢生活','点击草地选择位置，走近后先锄地，再播种、浇水和收获。石路、水边和树旁不能开垦。方向键和屏幕方向按钮也可移动。当前为本机开发原型：临时图形、浇水成长规则；联机、健康积分和最终美术还未完成。');$('close').onclick=()=>$('dialog').close();
window.CoupleFit2D={getState:()=>({save,terrain,selectedPlot,player:world?{x:world.player.x,y:world.player.y}:null,destination:destination?{...destination}:null}),moveTo:(x,y)=>{selectedPlot=null;return navigateTo({x,y})},game};
