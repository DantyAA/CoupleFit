import Phaser from 'phaser';
import {createOverworldStore,CROPS} from './overworld-systems.mjs';
import {openPetRoom} from './pet-room.mjs';
import catUrl from '../assets/2d/silver-cat.png';

const $=id=>document.getElementById(id), store=createOverworldStore();
let save, world, target=null, toastTimer, currentCrop='carrot', room=null;
try{save=store.load()}catch(e){$('notice').textContent=e.message;throw e}
function toast(message){$('notice').textContent=message;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('notice').textContent='使用方向键或点击地面探索，走近菜地种植。',3500)}
function sync(){ $('status').textContent=`亲密 ${save.pet.affection} · 陪伴 ${save.pet.interactions} 次`; world?.drawPlots() }
function commit(command){try{save=store.commit(command,{expectedRevision:save.revision});sync();return true}catch(e){toast(e.message);if(e.code==='REVISION_CONFLICT'){save=store.load();sync()}return false}}
const plots=Array.from({length:12},(_,i)=>({id:`field-${i+1}`,x:410+(i%4)*64,y:720+Math.floor(i/4)*58}));
function closestPlot(){let best=null;for(const p of plots){const d=Phaser.Math.Distance.Between(world.player.x,world.player.y,p.x,p.y);if(!best||d<best.d)best={...p,d}}return best?.d<95?best:null}
function drawCharacter(scene,key,coat,hair){const g=scene.make.graphics({x:0,y:0,add:false});g.fillStyle(0x324936,.18).fillEllipse(24,62,39,12);g.fillStyle(0x675143).fillRoundedRect(12,45,10,15,4).fillRoundedRect(26,45,10,15,4);g.fillStyle(coat).fillRoundedRect(8,27,32,24,9);g.fillStyle(0xf1ccb0).fillCircle(24,20,13);g.fillStyle(hair).fillEllipse(24,12,27,17).fillRoundedRect(10,12,6,15,3);g.fillStyle(0x3e3634).fillCircle(19,20,1.6).fillCircle(29,20,1.6);g.generateTexture(key,48,66);g.destroy()}
class FarmScene extends Phaser.Scene{
 constructor(){super('farm');this.dirs={}}
 preload(){this.load.image('cat',catUrl)}
 create(){world=this;const W=2400,H=1800;this.physics.world.setBounds(0,0,W,H);this.cameras.main.setBounds(0,0,W,H);const g=this.add.graphics();g.fillStyle(0xa9c689).fillRect(0,0,W,H);
 // These generated shapes are temporary prototype graphics, not final game assets.
 let seed=17;const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647};
 for(let i=0;i<2000;i++){const x=rnd()*W,y=rnd()*H;g.fillStyle(i%3?0x8fb576:0xc4d79e,.38).fillEllipse(x,y,8+rnd()*18,3+rnd()*8)}
 g.lineStyle(145,0xd5c39a,1).beginPath().moveTo(100,590).lineTo(900,590).lineTo(1420,820).lineTo(2250,820).strokePath();g.lineStyle(100,0xd5c39a,1).beginPath().moveTo(640,100).lineTo(640,1400).strokePath();
 g.fillStyle(0x87b9bb).fillEllipse(1480,475,450,250);g.lineStyle(9,0xc5b895).strokeEllipse(1480,475,450,250);g.fillStyle(0xe9d6b0).fillRoundedRect(290,250,470,250,18);g.fillStyle(0xb77765).fillTriangle(245,260,525,90,800,260);g.fillStyle(0x7f9b76).fillRoundedRect(460,335,90,165,12);g.fillStyle(0xcfe3d2).fillRoundedRect(330,330,78,80,8).fillRoundedRect(607,330,78,80,8);
 for(let i=0;i<65;i++){let x=80+rnd()*(W-160),y=80+rnd()*(H-160);if((x>260&&x<850&&y>160&&y<950)||(x>1180&&x<1750&&y>280&&y<650)||Math.abs(y-590)<90||Math.abs(x-640)<95||Math.abs(y-820)<85)continue;g.fillStyle(0x806d4c).fillRoundedRect(x-6,y,12,38,5);g.fillStyle(0x638d61).fillCircle(x,y-9,27).fillCircle(x-18,y+2,20).fillCircle(x+20,y+1,21);g.fillStyle(0x9aba80,.8).fillCircle(x-7,y-17,13)}
 for(let i=0;i<300;i++){let x=rnd()*W,y=rnd()*H;g.fillStyle([0xf4c4c0,0xf7e5c0,0xd2bad3][i%3],.8).fillCircle(x,y,2+rnd()*2)}
 this.plotGraphics=this.add.graphics().setDepth(2);drawCharacter(this,'self',0x769683,0x503f3b);drawCharacter(this,'partner',0xc48e85,0x65483e);
 this.partner=this.add.image(680,550,'partner').setDepth(20);this.player=this.physics.add.sprite(620,600,'self').setDepth(21);this.player.body.setSize(26,18).setOffset(11,46);this.player.setCollideWorldBounds(true);
 this.cat=this.add.image(665,625,'cat').setDisplaySize(54,50).setDepth(22);this.catPhase=0;this.cameras.main.startFollow(this.player,true,.08,.08);this.cameras.main.setZoom(1);this.keys=this.input.keyboard.addKeys('W,A,S,D,UP,DOWN,LEFT,RIGHT');this.input.on('pointerdown',p=>{if(p.event.target.tagName==='CANVAS')target={x:p.worldX,y:p.worldY}});this.drawPlots();sync();}
 drawPlots(){if(!this.plotGraphics)return;const g=this.plotGraphics;g.clear();for(const p of plots){g.fillStyle(0x866446).fillRoundedRect(p.x-26,p.y-22,52,44,7);g.lineStyle(2,0xae8b64).strokeRoundedRect(p.x-26,p.y-22,52,44,7);let crop=save.plots[p.id];if(crop){let ready=crop.watered>=CROPS[crop.crop].waters;g.fillStyle(ready?0xd77155:0x7eac69).fillCircle(p.x,p.y,ready?11:6);g.lineStyle(3,0x528451).lineBetween(p.x,p.y+9,p.x,p.y-10);g.fillStyle(0x74a85f).fillEllipse(p.x-7,p.y-5,11,6).fillEllipse(p.x+7,p.y-9,11,6)}}}
 update(time,delta){if(!this.player)return;let x=(this.keys.D.isDown||this.keys.RIGHT.isDown||this.dirs.right?1:0)-(this.keys.A.isDown||this.keys.LEFT.isDown||this.dirs.left?1:0),y=(this.keys.S.isDown||this.keys.DOWN.isDown||this.dirs.down?1:0)-(this.keys.W.isDown||this.keys.UP.isDown||this.dirs.up?1:0);if(x||y)target=null;else if(target){let dx=target.x-this.player.x,dy=target.y-this.player.y;if(Math.hypot(dx,dy)>8){x=dx;y=dy}else target=null}let v=new Phaser.Math.Vector2(x,y);if(v.length())v.normalize().scale(175);this.player.body.setVelocity(v.x,v.y);this.player.setFlipX(v.x<0);this.player.setAngle(v.length()?Math.sin(time/120)*2:0);const dx=this.player.x-this.cat.x,dy=this.player.y-this.cat.y;if(Math.hypot(dx,dy)>75){const f=Math.min(1,delta/900);this.cat.x+=dx*f;this.cat.y+=dy*f}this.cat.setAngle(Math.sin(time/650)*2);this.cat.setFlipX(dx<0);this.partner.x+=(this.player.x+60-this.partner.x)*Math.min(1,delta/1800);this.partner.y+=(this.player.y-45-this.partner.y)*Math.min(1,delta/1800);}
}
const game=new Phaser.Game({type:Phaser.AUTO,parent:'game',width:innerWidth,height:innerHeight,backgroundColor:'#a9c689',physics:{default:'arcade'},scene:FarmScene,scale:{mode:Phaser.Scale.RESIZE,autoCenter:Phaser.Scale.CENTER_BOTH}});
for(const b of document.querySelectorAll('[data-dir]')){const dir=b.dataset.dir;const clear=()=>{if(world)world.dirs[dir]=false};b.addEventListener('pointerdown',e=>{e.preventDefault();if(world)world.dirs[dir]=true;target=null;b.setPointerCapture(e.pointerId)});b.addEventListener('pointerup',clear);b.addEventListener('pointercancel',clear);b.addEventListener('lostpointercapture',clear)}
function action(type){if(!world)return;const p=closestPlot();if(!p){toast('走近菜地后再操作。');return}let command=type==='plant'?{type,plotId:p.id,crop:currentCrop}:{type,plotId:p.id};if(commit(command))toast(type==='plant'?'种子种好了。':type==='water'?'浇过水了。':'收获成功。')}
for(const type of ['plant','water','harvest'])$(type).onclick=()=>action(type);
$('crop').onchange=e=>{currentCrop=e.target.value};
$('pet-room').onclick=()=>{if(room)return;room=openPetRoom({catUrl,state:save,onAction:type=>{if(!commit({type}))throw Error('照护未保存');return save.pet},onClose:()=>{room=null}})};
function show(title,content){$('dialog-content').replaceChildren();const h=document.createElement('h2');h.textContent=title;const p=document.createElement('p');p.textContent=content;$('dialog-content').append(h,p);$('dialog').showModal()}
$('bag').onclick=()=>show('随身背包',`胡萝卜种子 ${save.inventory.carrotSeed} · 草莓种子 ${save.inventory.strawberrySeed} · 南瓜种子 ${save.inventory.pumpkinSeed}\n胡萝卜 ${save.inventory.carrot} · 草莓 ${save.inventory.strawberry} · 南瓜 ${save.inventory.pumpkin}。`);
$('help').onclick=()=>show('在晴屿慢慢生活','点击地面、方向键或屏幕方向按钮移动。走近棕色菜地，按播种、浇水、收获。当前为本机开发原型：临时图形、浇水成长规则；联机、健康积分和最终美术还未完成。');$('close').onclick=()=>$('dialog').close();
window.CoupleFit2D={getState:()=>({save,player:world?{x:world.player.x,y:world.player.y}:null}),moveTo:(x,y)=>{target={x,y}},game};
