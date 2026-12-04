import {createPhaserIndoorPet} from './pet-indoor-phaser.mjs';
import seatedAvatarUrl from '../assets/2d/avatar-male-seated-v1.png';
import {planInteriorSeat,isInteriorSeat} from './interior-seating-host.mjs';
/** A playable cottage on the existing Phaser canvas. Decoration controls are
 * separate from rendering; every write remains owned by the caller's adapter. */
import Phaser from 'phaser';
import {preloadFishTankSceneAssets,createFishTankSceneLayer} from './ported/fishing/fish-tank-scene-layer.mjs';
import {createFishTank,fishTankView} from './ported/fishing/fish-tank-rules.mjs';
import {occupiedFishTankFurnitureIds} from './interior-fish-tanks.mjs';
import {TABLETOP_ATLAS_URL,TABLETOP_ATLAS_KEY,TABLETOP_ART_FRAMES} from './interior-decoration-art.mjs';
import furnitureAtlas from '../assets/2d/interiors/cottage-furniture-atlas-v1.webp';
import {INTERIOR_CATALOG,validateInteriorLayout} from './interior-layout.mjs';
import {createNavigator} from './pathfinding.mjs';
import {createCharacterMotion,steerManualVelocity,navigationApproachSpeed,strideTimeScale} from './character-motion.mjs';
import {KITCHEN_ATLAS_URL,KITCHEN_RAW_URL,KITCHEN_ATLAS_KEY,KITCHEN_ART_FRAMES} from './cooperative-kitchen-art.mjs';
import {validateCooperativeKitchen,getKitchenOccupiedFurnitureIds,KITCHEN_STATIONS} from './cooperative-kitchen.mjs';
import {getInteriorSurfaceSlots} from './interior-decorations.mjs';
import {createWorldCameraGestures} from './world-camera-gestures.mjs';
import {mountKitchenControls} from './cooperative-kitchen-controls.mjs';
import {mountInteriorControls} from './interior-controls.mjs';
import {mountIndoorPotControls} from './indoor-pot-controls.mjs';
import {INDOOR_POT_SEED_CATALOG,validateIndoorPotLedger} from './indoor-pot-host.mjs';
import {currentCropData} from './ported/farming/current-crop-adapter.mjs';
import {cropLifecycleProgress} from './ported/farming/crop-lifecycle.mjs';
import {cropPresentation} from './crop-presentation.mjs';

export const INTERIOR_SCENE_KEY='cottage-interior';
const CELL={width:64,height:48},ORIGIN={x:96,y:210},ATLAS='cottage-interior-furniture';
const FRAMES={bench:[0,0],chair:[1,0],table:[2,0],bed:[3,0],planter:[0,1],lantern:[1,1],rug:[2,1]};
const activeWorlds=new WeakMap();
const isKitchenFurniture=item=>Boolean(item&&(item.kind==='table'||item.kind.startsWith('kitchen_')));
const isInteractiveFurniture=item=>isKitchenFurniture(item)||item?.kind==='planter'||item?.kind==='fish_tank'||isInteriorSeat(item);
const footprint=item=>{const spec=INTERIOR_CATALOG[item.kind],turned=item.rotation%180!==0;return {x:ORIGIN.x+item.x*CELL.width,y:ORIGIN.y+item.y*CELL.height,width:(turned?spec.height:spec.width)*CELL.width,height:(turned?spec.width:spec.height)*CELL.height};};

export class CottageInteriorScene extends Phaser.Scene{
 constructor(){super(INTERIOR_SCENE_KEY);}
 init(data){this.bridge=data.bridge;this.callbacks=data;this.currentView=null;this.currentCell=null;this.editing=false;this.route=[];this.pendingTap=null;this.exiting=false;this.exitArmed=false;this.collisions=[];this.furnitureSprites=[];this.previewCommand=null;this.manualVelocity={x:0,y:0};this.player=null;this.navigator=null;this.previewSprite=null;this.previewDecorSprites=[];this.gesturePointers=new Map();this.gesture=null;this.cameraEditing=null;this.freeCamera=false;this.pendingFurnitureInteraction=null;this.activeFurnitureInteraction=null;this.currentKitchenView=null;this.kitchenSprites=[];this.kitchenFeedbackSprite=null;this.currentIndoorPotView=null;this.indoorPotSprites=[];this.indoorPotControls=null;this.currentFishFacilityView=null;this.fishTankLayer=null;this.seated=null;this.seatedSprite=null;}
 preload(){if(!this.textures.exists('interior-seated-avatar'))this.load.spritesheet('interior-seated-avatar',seatedAvatarUrl,{frameWidth:627,frameHeight:627});preloadFishTankSceneAssets(this);if(!this.textures.exists(ATLAS))this.load.image(ATLAS,furnitureAtlas);if(!this.textures.exists('cottage-interior-decorations'))this.load.image(TABLETOP_ATLAS_KEY,TABLETOP_ATLAS_URL);if(!this.textures.exists(KITCHEN_ATLAS_KEY))this.load.image(KITCHEN_ATLAS_KEY,KITCHEN_ATLAS_URL);if(!this.textures.exists('kitchen-raw'))this.load.image('kitchen-raw',KITCHEN_RAW_URL);}
 create(){
  if(this.bridge.isClosed()){this.scene.stop();return;}
  this.cameras.main.setBackgroundColor('#514737');
  const texture=this.textures.get(ATLAS),source=texture.getSourceImage();
  for(const [kind,[col,row]] of Object.entries(FRAMES))if(!texture.has(kind)){const x=Math.round(col*source.width/4),y=Math.round(row*source.height/2);texture.add(kind,0,x,y,Math.round((col+1)*source.width/4)-x,Math.round((row+1)*source.height/2)-y);}
  this.registerTabletopFrames();if(this.textures.exists(KITCHEN_ATLAS_KEY)){const texture=this.textures.get(KITCHEN_ATLAS_KEY);for(const [name,frame] of Object.entries(KITCHEN_ART_FRAMES))if(!texture.has(name))texture.add(name,0,frame.x,frame.y,frame.width,frame.height);}
  this.floorGraphics=this.add.graphics().setDepth(-10);this.wallGraphics=this.add.graphics().setDepth(-8);this.lightGraphics=this.add.graphics().setDepth(-1);this.gridGraphics=this.add.graphics().setDepth(1);this.previewGraphics=this.add.graphics().setDepth(10000);
  this.fishTankLayer=createFishTankSceneLayer(this);this.indoorPet=createPhaserIndoorPet({scene:this});
  this.onFishFacilityInteract=event=>{try{this.callbacks.onFishFacilityAction?.(event)?.catch?.(error=>this.events.emit('interior-message',error.message));}catch(error){this.events.emit('interior-message',error.message);}};this.events.on('interior-fish-facility-interact',this.onFishFacilityInteract);
  this.motion=createCharacterMotion();this.keys=this.input.keyboard.addKeys('W,A,S,D,UP,DOWN,LEFT,RIGHT',false);
  this.input.on('pointerdown',p=>this.beginGesture(p));
  this.input.on('pointermove',p=>this.moveGesture(p));
  this.input.on('pointerup',p=>this.endGesture(p));
  this.input.on('pointerupoutside',p=>this.endGesture(p));
  this.cameraGestures=createWorldCameraGestures(this,{enabled:()=>!this.exiting&&Boolean(this.currentView)&&(!this.gesture?.item||!this.gesture.dragged||this.gesturePointers.size>1),threshold:12,minZoom:.65,maxZoom:1.8,onPanBegin:()=>{this.dismissFurnitureInteraction();this.route=[];this.player?.body?.setVelocity(0,0);this.cameras.main.removeBounds();this.freeCamera=true;this.events.emit('interior-camera-free',true);if(this.gesture)this.gesture.dragged=true;}});
  this.onKitchenFeedback=event=>this.playKitchenFeedback(event?.furnitureId);this.events.on('interior-kitchen-feedback',this.onKitchenFeedback);this.onPotFeedback=event=>this.playKitchenFeedback(event?.furnitureId);this.events.on('interior-pot-feedback',this.onPotFeedback);
  this.onRecenter=()=>{if(!this.player)return;this.freeCamera=false;const camera=this.cameras.main;camera.centerOn(this.player.x,this.player.y);if(!this.editing)camera.setBounds(0,0,this.worldWidth,this.worldHeight).startFollow(this.player,true,.12,.12);this.events.emit('interior-camera-free',false);};this.events.on('interior-recenter',this.onRecenter);
  this.onBlur=()=>{this.dismissFurnitureInteraction();this.stopMovement();};window.addEventListener('blur',this.onBlur);this.onVisibility=()=>{if(document.hidden){this.dismissFurnitureInteraction();this.stopMovement();}};document.addEventListener('visibilitychange',this.onVisibility);
  this.onResize=()=>this.fitCamera();this.scale.on('resize',this.onResize);
  this.events.once('shutdown',()=>{this.indoorPet?.close();this.indoorPet=null;this.events.off('interior-fish-facility-interact',this.onFishFacilityInteract);this.fishTankLayer?.destroy();this.fishTankLayer=null;this.currentFishFacilityView=null;this.controls?.close();this.controls=null;this.kitchenControls?.close();this.kitchenControls=null;this.indoorPotControls?.close();this.indoorPotControls=null;for(const sprite of this.indoorPotSprites??[])sprite.destroy();this.indoorPotSprites=[];this.currentIndoorPotView=null;this.cameraGestures?.destroy();this.events.off('interior-recenter',this.onRecenter);this.events.off('interior-kitchen-feedback',this.onKitchenFeedback);this.events.off('interior-pot-feedback',this.onPotFeedback);window.removeEventListener('blur',this.onBlur);document.removeEventListener('visibilitychange',this.onVisibility);this.scale.off('resize',this.onResize);this.bridge.fromScene();});
  this.controls=mountInteriorControls({scene:this,load:this.callbacks.load,onCommand:this.callbacks.onCommand,onCraft:this.callbacks.onCraft,onCraftDecoration:this.callbacks.onCraftDecoration,onExit:()=>this.requestExit()});
  if(typeof this.callbacks.loadKitchen==='function'&&typeof this.callbacks.onKitchenAction==='function')this.kitchenControls=mountKitchenControls({scene:this,load:this.callbacks.loadKitchen,onAction:this.callbacks.onKitchenAction});
  if(typeof this.callbacks.loadIndoorPots==='function'&&typeof this.callbacks.onIndoorPotAction==='function')this.indoorPotControls=mountIndoorPotControls({scene:this,load:this.callbacks.loadIndoorPots,onAction:this.callbacks.onIndoorPotAction});
  this.reducedMotion=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches??false;this.cameras.main.fadeIn(this.reducedMotion?0:180,44,36,28);
 }
 registerTabletopFrames(){
  if(!this.textures.exists(TABLETOP_ATLAS_KEY))return;const texture=this.textures.get(TABLETOP_ATLAS_KEY);for(const [name,frame] of Object.entries(TABLETOP_ART_FRAMES))if(!texture.has(name))texture.add(name,0,frame.x,frame.y,frame.width,frame.height);
 }
 pointForCell(x,y){return {x:ORIGIN.x+(x+.5)*CELL.width,y:ORIGIN.y+(y+.5)*CELL.height};}
 cellAt(x,y){const room=this.currentView?.room,cx=Math.floor((x-ORIGIN.x)/CELL.width),cy=Math.floor((y-ORIGIN.y)/CELL.height);return room&&cx>=0&&cy>=0&&cx<room.width&&cy<room.height?{x:cx,y:cy}:null;}
 getActors(){if(!this.player||!this.currentView)return [];const cell=this.cellAt(this.player.x,this.player.y);return cell?[{id:'local-editor',...cell}]:[];}
 setEditing(value){if(this.exiting)return;this.standFromFurniture();this.dismissFurnitureInteraction();this.editing=Boolean(value);if(this.editing)this.indoorPet?.pause();this.stopMovement();this.showPreview(null);this.drawGrid();this.fitCamera();this.events.emit('interior-mode',this.editing);}
 stopMovement(){this.pendingFurnitureInteraction=null;this.cameraGestures?.reset();this.route=[];this.pendingTap=null;this.gesturePointers?.clear();this.gesture=null;this.manualVelocity={x:0,y:0};this.player?.body?.setVelocity(0,0);if(this.keys)for(const key of Object.values(this.keys))key.reset();}
 renderRoom(view){
  if(!view||!validateInteriorLayout(view.room).ok||!view.materials)throw Error('住所档案无法读取，原存档已保留。');
  const room=view.room;this.standFromFurniture();
  if(this.player){const cell={x:Math.floor((this.player.x-ORIGIN.x)/CELL.width),y:Math.floor((this.player.y-ORIGIN.y)/CELL.height)};if(cell.x<0||cell.y<0||cell.x>=room.width||cell.y>=room.height||room.furniture.some(item=>{const f=footprint(item);return INTERIOR_CATALOG[item.kind].layer==='solid'&&this.player.x>=f.x&&this.player.x<=f.x+f.width&&this.player.y>=f.y&&this.player.y<=f.y+f.height;}))throw Error('人物所在的位置已变化，请走出住所后重新进入。');}
  this.stopMovement();this.currentView=view;this.worldWidth=ORIGIN.x*2+room.width*CELL.width;this.worldHeight=ORIGIN.y+room.height*CELL.height+94;this.paintRoom();
  for(const sprite of this.furnitureSprites)sprite.destroy();this.furnitureSprites=[];
  for(const item of room.furniture)this.drawFurniture(item);
  this.drawSurfaceItems();
  if(!this.player){const spawn=this.pointForCell(room.doorway.x,room.doorway.y);this.player=this.physics.add.sprite(spawn.x,spawn.y,'male').setOrigin(.5,.85).setDisplaySize(102,136);this.player.setCollideWorldBounds(true);this.configureBody();this.motion.reset(spawn);this.cameras.main.startFollow(this.player,true,.12,.12);}
  this.rebuildCollision();this.drawKitchen();this.drawIndoorPots();if(typeof this.callbacks.loadFishFacilities==='function'){try{this.renderFishFacilities(this.callbacks.loadFishFacilities({room}));}catch(error){this.events.emit('interior-message',error.message);this.drawFishFacilities();}}else this.drawFishFacilities();this.drawGrid();this.showPreview(null);this.fitCamera();this.events.emit('interior-render',view);
 }
 configureBody(){const body=this.player.body,scaleX=Math.abs(this.player.scaleX),scaleY=Math.abs(this.player.scaleY);body.updateBounds();body.setSize(18/scaleX,12/scaleY,false);body.setOffset(this.player.width*this.player.originX-9/scaleX,this.player.height*this.player.originY-6/scaleY);// Preserve this frame's integrated Arcade displacement until postUpdate.
 }
 paintRoom(){
  const room=this.currentView.room,g=this.floorGraphics,w=room.width*CELL.width,h=room.height*CELL.height,left=ORIGIN.x,top=ORIGIN.y;
  g.clear().fillStyle(0x3b3429,.3).fillRoundedRect(left-20,top-158,w+40,h+180,7).fillStyle(0xa17e54).fillRect(left-13,top-145,w+26,h+158);
  const floor=room.floorFinish==='maple'?[0xd6b58a,0xdcbf96,0xcdae83]:room.floorFinish==='stone'?[0xb9b7a9,0xc4c1b3,0xadad9f]:[0xbc9568,0xc5a172,0xb38d60];
  const boardHeight=room.floorFinish==='stone'?48:24;
  for(let y=0;y<h;y+=boardHeight){const row=y/boardHeight;for(let x=-(row%2)*64;x<w;x+=128){const px=Math.max(0,x),width=Math.min(w,x+128)-px;if(width<=0)continue;g.fillStyle(floor[(Math.floor(x/128)+row+90)%3]).fillRect(left+px,top+y,width,Math.min(boardHeight,h-y));g.lineStyle(1,0x755d40,.28).strokeRect(left+px,top+y,width,Math.min(boardHeight,h-y));if(room.floorFinish!=='stone'){g.lineStyle(1,0xf3d9ad,.18).lineBetween(left+px+4,top+y+2,left+px+width-4,top+y+2);g.lineStyle(1,0x85653f,.13).beginPath().moveTo(left+px+8,top+y+12).lineTo(left+px+Math.max(9,width-12),top+y+10).strokePath();}}}
  g.fillStyle(0x6d5231,.13).fillRect(left,top,w,13).fillRect(left,top,8,h).fillRect(left+w-8,top,8,h);g.fillStyle(0x8c6c47).fillRect(left-13,top+h,w+26,13).fillStyle(0xdac49f).fillRect(left-13,top+h,w+26,3);
  const wall=this.wallGraphics,paper={cream:0xebdfc5,sage:0xc0c9ae,blush:0xe3c7ba}[room.wallFinish];wall.clear().fillStyle(paper).fillRect(left,top-146,w,146);
  for(let x=left+12;x<left+w;x+=26)for(let y=top-132;y<top-35;y+=26){wall.fillStyle(0x9c9670,.18).fillEllipse(x,y,3,5);wall.fillStyle(0xbbb18b,.2).fillCircle(x+8,y+10,2);}
  wall.fillStyle(0xc5ae87).fillRect(left,top-28,w,28).fillStyle(0xe3ceaa).fillRect(left,top-31,w,5);for(let x=left+24;x<left+w;x+=48)wall.fillStyle(0xa99270,.4).fillRect(x,top-24,2,24);wall.fillStyle(0x9b7d52).fillRect(left,top-6,w,6);
  const windowXs=w>=512?[left+w*.27,left+w*.73]:[left+w*.5];for(const x of windowXs)this.paintWindow(x,top-88);
  const door=this.pointForCell(room.doorway.x,room.doorway.y),doorWidth=42;g.fillStyle(0xe3cdaa).fillRoundedRect(door.x-doorWidth/2,top+h-12,doorWidth,20,3).lineStyle(2,0x97754d,.7).strokeRoundedRect(door.x-doorWidth/2,top+h-12,doorWidth,20,3);
  this.lightGraphics.clear();for(const x of windowXs)this.lightGraphics.fillStyle(0xffefba,.095).fillPoints([{x:x-24,y:top+2},{x:x+30,y:top+2},{x:x+170,y:top+h*.65},{x:x+30,y:top+h*.8}],true);
 }
 paintWindow(x,y){
  const g=this.wallGraphics;g.fillStyle(0x715b3d,.15).fillRoundedRect(x-57,y-47,114,98,12).fillStyle(0xa4875b).fillRoundedRect(x-53,y-50,106,94,28).fillStyle(0xd0e2d1).fillRoundedRect(x-47,y-45,94,83,23).fillStyle(0xeaf1da,.65).fillTriangle(x-45,y-38,x+45,y-38,x-45,y+36).fillStyle(0xb39a70).fillRect(x-3,y-44,6,82).fillRect(x-47,y-6,94,5).fillStyle(0xe8d7b5).fillRect(x-60,y+39,120,8);
  for(const sign of [-1,1]){const xx=x+sign*54;g.fillStyle(0xeae0c9).fillPoints([{x:xx-12,y:y-48},{x:xx+12,y:y-48},{x:xx+9,y:y-8},{x:xx-2,y:y+6},{x:xx+10,y:y+38},{x:xx-12,y:y+38}],true);g.lineStyle(2,0xfff8e4,.65).lineBetween(xx-6,y-44,xx-6,y+33);g.fillStyle(0xc8b28b).fillRect(xx-12,y+3,22,4);}
 }
 drawFurniture(item,ghost=false){
  const f=footprint(item),stationArt=KITCHEN_ART_FRAMES[item.kind],rug=INTERIOR_CATALOG[item.kind].layer==='rug',width=rug?f.width:Math.max(CELL.width*.8,Math.min(f.width,128)),height=stationArt?width*stationArt.height/stationArt.width:rug?f.height:Math.max(width,item.kind==='bed'?f.height:width),x=f.x+f.width/2,y=f.y+f.height;
  if(!ghost){const shadow=this.add.ellipse(x,y-4,f.width*.82,Math.min(20,f.height*.28),0x57412a,.18).setDepth(rug?0:y-.1);this.furnitureSprites.push(shadow);}
  if(item.kind==='fish_tank'){const image=this.add.image(x,y,'interior-fish-tank').setOrigin(.5,1).setDisplaySize(f.width*.95,f.width*.95*297/896).setDepth(ghost?10001:y).setFlipX(item.rotation===180||item.rotation===270).setData('interiorId',item.id).setData('rotation',item.rotation).setData('interiorFishTankPlaceholder',true);if(!ghost)this.furnitureSprites.push(image);return image;}
  const cleanTable=item.kind==='table'&&this.textures.get('cottage-interior-decorations').has('clean_table');const image=this.add.image(x,y,stationArt?KITCHEN_ATLAS_KEY:cleanTable?'cottage-interior-decorations':ATLAS,cleanTable?'clean_table':item.kind).setOrigin(.5,1).setDisplaySize(width,height).setDepth(ghost?10001:rug?.5:y).setFlipX(item.rotation===180||item.rotation===270).setData('interiorId',item.id).setData('rotation',item.rotation);
  if(!ghost)this.furnitureSprites.push(image);return image;
 }
 drawSurfaceItems(tableOverride=null,ghost=false){
  // Art is registered by preload; absent art never becomes a misleading placeholder.
  const texture='cottage-interior-decorations';if(!this.textures.exists(texture)||!this.currentView)return;
  for(const surface of this.currentView.room.surfaceItems??[]){const table=tableOverride?(surface.furnitureId===tableOverride.id?tableOverride:null):this.currentView.room.furniture.find(item=>item.id===surface.furnitureId&&item.kind==='table');if(!table||!this.textures.get(texture).has(surface.kind))continue;
   const slot=getInteriorSurfaceSlots(table).find(slot=>slot.slot===surface.slot);if(!slot)continue;const f=footprint(table),nx=(slot.x-table.x)/2,ny=(slot.y-table.y)/2,height=Math.max(f.width,128),x=f.x+f.width/2+(nx-.5)*f.width*.65,y=f.y+f.height-height*.65+(ny-.5)*f.height*.33,depth=ghost?10002:f.y+f.height+.1+ny*.01;
   const shadow=this.add.ellipse(x,y,13,4,0x63452b,.18).setDepth(depth),size=surface.kind==='flower_vase'?34:surface.kind==='fruit_bowl'?30:23,image=this.add.image(x,y,texture,surface.kind).setOrigin(.5,1).setDisplaySize(size*this.textures.get(texture).get(surface.kind).width/this.textures.get(texture).get(surface.kind).height,size).setDepth(depth+.001).setData('surfaceKind',surface.kind).setData('surfaceSlot',surface.slot).setData('furnitureId',surface.furnitureId);
   if(ghost){shadow.setAlpha(.1);image.setAlpha(.6);this.previewDecorSprites.push(shadow,image);}else this.furnitureSprites.push(shadow,image);
  }
 }
 stopKitchenFeedback(){this.kitchenFeedbackSprite?.destroy();this.kitchenFeedbackSprite=null;if(this.player)this.player.setVisible(true);}
 playKitchenFeedback(id){
  // A brief existing hand gesture acknowledges a successful work action. It
  // neither simulates washing/cutting nor changes the persisted cooking stage.
  this.stopKitchenFeedback();if(this.reducedMotion||document.hidden||!this.canInteractWithFurniture(id)||!this.textures.exists('male-rig-interact'))return;
  const key='interior-kitchen-work';if(!this.anims.exists(key))this.anims.create({key,frames:this.anims.generateFrameNumbers('male-rig-interact',{frames:[0,1,2,3]}),frameRate:6,repeat:0});
  const sprite=this.add.sprite(this.player.x,this.player.y,'male-rig-interact').setOrigin(.5,.85).setDisplaySize(102,136).setDepth(this.player.y+1);this.kitchenFeedbackSprite=sprite;this.player.setVisible(false);sprite.once('animationcomplete',()=>{if(this.kitchenFeedbackSprite===sprite)this.stopKitchenFeedback();});sprite.play(key);
 }
 createKitchenItemSprite(item,x,y,width,depth){const raw=item.stage==='raw',key=raw?'kitchen-raw':KITCHEN_ATLAS_KEY,frame=raw?undefined:`food_${item.stage}`;if(!this.textures.exists(key)||!raw&&!this.textures.get(key).has(frame))return null;const source=this.textures.get(key).get(frame);return this.add.image(x,y,key,frame).setOrigin(.5,1).setDisplaySize(width,width*source.height/source.width).setDepth(depth);}
 positionHeldKitchenItem(){
  if(!this.heldKitchenSprite||!this.player)return;
  if(this.seated&&this.seatedSprite){const dir=this.seated.direction;this.heldKitchenSprite.setPosition(this.seatedSprite.x+(dir===1?20:dir===3?-20:8),this.seatedSprite.y-3).setDepth(this.seatedSprite.depth+(dir===0?-.1:.1));}
  else this.heldKitchenSprite.setPosition(this.player.x+16,this.player.y-29).setDepth(this.player.y+2);
 }
 renderFishFacilities(view){if(!view||!validateInteriorLayout(view.room).ok||!Array.isArray(view.ledger?.tanks)||view.room.homeId!==this.currentView?.room.homeId)throw Error('展示缸或住所状态已变化。');for(const tank of view.ledger.tanks)fishTankView(tank);this.currentFishFacilityView=view;this.drawFishFacilities();}
 getFishTankOccupiedFurnitureIds(){if(!this.currentFishFacilityView||this.currentFishFacilityView.room.homeId!==this.currentView?.room.homeId)return undefined;return occupiedFishTankFurnitureIds(this.currentFishFacilityView.ledger,this.currentView.room);}
 drawFishFacilities(){if(!this.fishTankLayer||!this.currentView)return;const room=this.currentView.room,view=this.currentFishFacilityView,placements=[];if(view?.room.homeId===room.homeId){for(const item of room.furniture.filter(f=>f.kind==='fish_tank')){const f=footprint(item),tank=view.ledger.tanks.find(t=>t.homeId===room.homeId&&t.furnitureId===item.id)??createFishTank({homeId:room.homeId,furnitureId:item.id});placements.push({tank:fishTankView(tank),x:f.x+f.width/2,y:f.y+f.height,width:f.width*.95,depth:f.y+f.height,flipX:item.rotation===180||item.rotation===270});}}this.fishTankLayer.render(placements);for(const sprite of this.furnitureSprites)if(sprite.getData('interiorFishTankPlaceholder'))sprite.setVisible(!placements.length);}
 getKitchenOccupiedFurnitureIds(){if(!this.currentKitchenView)return undefined;return getKitchenOccupiedFurnitureIds(this.currentKitchenView.kitchen??undefined);}
 renderKitchen(view){if(!view||!Object.hasOwn(view,'kitchen')||typeof view.actorId!=='string')throw Error('厨房档案无法读取，原记录已保留。');if(view.kitchen!==null)validateCooperativeKitchen(view.kitchen);this.currentKitchenView=view;this.drawKitchen();}
 drawKitchen(){
  for(const sprite of this.kitchenSprites??[])sprite.destroy();this.kitchenSprites=[];this.heldKitchenSprite=null;if(!this.currentView||!this.currentKitchenView?.kitchen)return;
  const kitchen=this.currentKitchenView.kitchen;
  for(const item of kitchen.items){const location=item.location;let x,y,depth,width=27;const furniture=location.type!=='hand'?this.currentView.room.furniture.find(f=>f.id===location.furnitureId):null;
   if(location.type==='hand'){if(location.actorId!==this.currentKitchenView.actorId||!this.player)continue;x=this.player.x+16;y=this.player.y-29;depth=this.player.y+2;width=23;}
   else if(furniture){const f=footprint(furniture);x=f.x+f.width/2;const art=KITCHEN_ART_FRAMES[furniture.kind],height=art?Math.min(f.width,128)*art.height/art.width:Math.max(f.width,64),surface={kitchen_sink:.56,kitchen_prep:.8,kitchen_stove:.7,kitchen_plating:.78,kitchen_counter:.8}[furniture.kind]??.6;y=f.y+f.height-height*surface;depth=f.y+f.height+.2;if(location.type==='table'){const slot=getInteriorSurfaceSlots(furniture).find(s=>s.slot===location.slot);if(!slot)continue;const nx=(slot.x-furniture.x)/2,ny=(slot.y-furniture.y)/2;x=f.x+f.width/2+(nx-.5)*f.width*.65;y=f.y+f.height-Math.max(f.width,128)*.65+(ny-.5)*f.height*.33;depth=f.y+f.height+.11+ny*.01;}}
   else continue;
   const image=this.createKitchenItemSprite?.(item,x,y,width,depth);if(image){image.setData('kitchenItemId',item.id).setData('kitchenStage',item.stage).setData('kitchenLocation',location.type);this.kitchenSprites.push(image);if(location.type==='hand'){this.heldKitchenSprite=image;this.positionHeldKitchenItem();}}
   const job=kitchen.jobs.find(job=>job.itemId===item.id);if(job&&furniture){const spec=KITCHEN_STATIONS[furniture.kind],duration=spec?.durationMs;if(duration){const f=footprint(furniture),bar=this.add.graphics().setDepth(f.y+f.height+.4),progress=Phaser.Math.Clamp(1-job.remainingMs/duration,0,1),bx=x-22,by=y-34;bar.fillStyle(0x5f4b35,.8).fillRoundedRect(bx,by,44,6,3).fillStyle(0xc5d49b).fillRoundedRect(bx+1,by+1,42*progress,4,2);bar.setData('kitchenJobId',job.itemId).setData('remainingMs',job.remainingMs);this.kitchenSprites.push(bar);}}
  }
 }
 renderIndoorPots(view){
  if(!view||!validateInteriorLayout(view.room).ok||!Object.hasOwn(view,'ledger'))throw Error('室内花盆档案无法读取，原记录已保留。');
  if(view.ledger!==null){validateIndoorPotLedger(view.ledger);if(view.ledger.homeId!==view.room.homeId)throw Error('花盆不属于当前住所。');}
  this.currentIndoorPotView=view;this.drawIndoorPots();
 }
 drawIndoorPots(){
  for(const sprite of this.indoorPotSprites??[])sprite.destroy();this.indoorPotSprites=[];
  if(!this.currentView||!this.currentIndoorPotView?.ledger)return;
  const view=this.currentIndoorPotView;if(view.room.homeId!==this.currentView.room.homeId)return;
  for(const [id,pot]of Object.entries(view.ledger.pots)){
   const item=this.currentView.room.furniture.find(item=>item.id===id&&item.kind==='planter'),crop=pot.soil?.crop;if(!item)continue;
   if(pot.bush){
    // Temporary existing, owned green foliage; not a final tea-bush atlas.
    const texture=this.textures.exists('seedling')?'seedling':null;if(!texture)continue;
    const f=footprint(item),age=Math.max(0,view.ledger.lastDay-pot.bush.datePlanted),size=age>=20?52:age>=10?43:33;
    const image=this.add.image(f.x+f.width/2,f.y+f.height-25,texture).setOrigin(.5,1).setDisplaySize(size,size*1.08).setDepth(f.y+f.height+.25).setData('indoorPotId',id).setData('indoorPotBush','tea').setData('temporaryTeaArt',true).setData('teaReady',pot.bush.tileSheetOffset===1);
    this.indoorPotSprites.push(image);if(!this.reducedMotion)this.tweens.add({targets:image,angle:{from:-1.5,to:1.5},duration:1700,yoyo:true,repeat:-1});continue;
   }
   if(!crop)continue;
   const spec=INDOOR_POT_SEED_CATALOG[crop.seedId];if(!spec)continue;
   const data=currentCropData(spec.cropId),appearance=cropPresentation({crop:spec.cropId,watered:cropLifecycleProgress(crop.lifecycle,data),wateredToday:pot.soil.state===1,lifecycle:crop.lifecycle});
   if(!this.textures.exists(appearance.texture))continue;
   const f=footprint(item),baseWidth=Math.max(CELL.width*.8,Math.min(f.width,128)),scale=Math.min(1,baseWidth/96);
   const image=this.add.image(f.x+f.width/2,f.y+f.height-baseWidth*.58,appearance.texture).setOrigin(.5,1).setDisplaySize(appearance.width*scale,appearance.height*scale).setDepth(f.y+f.height+.25).setData('indoorPotId',id).setData('indoorPotCropId',spec.cropId).setData('indoorPotSeedId',crop.seedId);
   this.indoorPotSprites.push(image);
  }
 }
 rebuildCollision(){
  for(const {collider,zone} of this.collisions){collider.destroy();zone.destroy();}this.collisions=[];
  const room=this.currentView.room,w=room.width*CELL.width,h=room.height*CELL.height;this.physics.world.setBounds(ORIGIN.x,ORIGIN.y,w,h);
  const solids=room.furniture.filter(item=>INTERIOR_CATALOG[item.kind].layer==='solid').map(footprint);
  for(const f of solids){const zone=this.add.zone(f.x+f.width/2,f.y+f.height/2,f.width,f.height);this.physics.add.existing(zone,true);this.collisions.push({zone,collider:this.physics.add.collider(this.player,zone)});}
  const bounds=[{x:0,y:0,width:this.worldWidth,height:ORIGIN.y},{x:0,y:ORIGIN.y,width:ORIGIN.x,height:h},{x:ORIGIN.x+w,y:ORIGIN.y,width:ORIGIN.x,height:h},{x:0,y:ORIGIN.y+h,width:this.worldWidth,height:94}];
  this.navigator=createNavigator({width:this.worldWidth,height:this.worldHeight,cellSize:16,radius:10,obstacles:[...bounds,...solids]});
  this.indoorPet?.setGeometry({room,navigator:this.navigator,pointForCell:(x,y)=>this.pointForCell(x,y),footprintForItem:footprint,cellSize:CELL,navigationRadius:10});
 }
 drawGrid(){const g=this.gridGraphics;g.clear();if(!this.editing||!this.currentView)return;const room=this.currentView.room;g.lineStyle(1,0xfff7dd,.22);for(let x=0;x<=room.width;x++)g.lineBetween(ORIGIN.x+x*CELL.width,ORIGIN.y,ORIGIN.x+x*CELL.width,ORIGIN.y+room.height*CELL.height);for(let y=0;y<=room.height;y++)g.lineBetween(ORIGIN.x,ORIGIN.y+y*CELL.height,ORIGIN.x+room.width*CELL.width,ORIGIN.y+y*CELL.height);}
 showPreview(command,result){
  this.previewCommand=command||null;this.previewGraphics?.clear();this.previewSprite?.destroy();this.previewSprite=null;for(const sprite of this.previewDecorSprites??[])sprite.destroy();this.previewDecorSprites=[];if(!command||!this.currentView)return;
  let item=command.type==='place'?{...command,id:'preview'}:this.currentView.room.furniture.find(f=>f.id===command.id);if(!item)return;item={...item,...command};if(!INTERIOR_CATALOG[item.kind]||!Number.isFinite(item.x)||!Number.isFinite(item.y))return;const f=footprint(item),color=result?.ok?0x94b878:0xd48972;
  this.previewGraphics.fillStyle(color,.25).fillRect(f.x,f.y,f.width,f.height).lineStyle(2,color,.9).strokeRect(f.x,f.y,f.width,f.height);this.previewSprite=this.drawFurniture(item,true).setAlpha(.6).setTint(result?.ok?0xffffff:0xe6b5a5);if(item.kind==='table'&&item.id!=='preview')this.drawSurfaceItems(item,true);
 }
 fitCamera(){if(!this.currentView)return;const camera=this.cameras.main,w=this.scale.width,h=this.scale.height;camera.setViewport(0,0,w,h);
  if(this.editing){if(this.cameraEditing!==true){camera.stopFollow().removeBounds().setZoom(w<700?.85:1.05).centerOn(this.player.x,this.player.y-80);}this.cameraEditing=true;}
  else{if(!this.freeCamera){camera.setBounds(0,0,this.worldWidth,this.worldHeight).setZoom(Phaser.Math.Clamp(Math.min(w/this.worldWidth,h/this.worldHeight),w<700?1.05:.95,1.4));if(this.player)camera.startFollow(this.player,true,.12,.12);}this.cameraEditing=false;}
 }
 beginGesture(p){if(p.event?.target!==this.game.canvas||this.exiting||!this.currentView)return;this.gesturePointers.set(p.id,{x:p.x,y:p.y});const camera=this.cameras.main;
  if(this.gesturePointers.size>1){this.gesture={pinch:true};this.pendingTap=null;return;}
  const world=camera.getWorldPoint(p.x,p.y),cell=this.cellAt(world.x,world.y),item=this.editing&&cell?[...this.currentView.room.furniture].reverse().find(item=>{const f=footprint(item);return world.x>=f.x&&world.x<f.x+f.width&&world.y>=f.y&&world.y<f.y+f.height;}):null;
  this.gesture={id:p.id,startX:p.x,startY:p.y,lastX:p.x,lastY:p.y,dragged:false,item,cell};
 }
 moveGesture(p){if(!this.gesturePointers.has(p.id)||!p.isDown||!this.gesture)return;this.gesturePointers.set(p.id,{x:p.x,y:p.y});const camera=this.cameras.main,g=this.gesture;
  if(this.gesturePointers.size>1)return;
  if(g.pinch||g.id!==p.id||!g.item||!this.editing)return;if(!g.dragged&&Math.hypot(p.x-g.startX,p.y-g.startY)<12)return;
  g.dragged=true;this.route=[];this.player?.body?.setVelocity(0,0);camera.stopFollow().removeBounds();
  if(g.item&&this.editing){const world=camera.getWorldPoint(p.x,p.y),cell={x:Math.floor((world.x-ORIGIN.x)/CELL.width),y:Math.floor((world.y-ORIGIN.y)/CELL.height)};if(g.cell){this.currentCell=cell;this.events.emit('interior-drag-cell',{id:g.item.id,x:g.item.x+cell.x-g.cell.x,y:g.item.y+cell.y-g.cell.y});}}

  g.lastX=p.x;g.lastY=p.y;
 }
 endGesture(p){const g=this.gesture;this.gesturePointers.delete(p.id);if(this.gesturePointers.size)return;this.gesture=null;if(!g||g.pinch||g.dragged||this.cameraGestures?.wasGesture(p.id)||g.id!==p.id||['pointercancel','touchcancel'].includes(p.event?.type))return;const world=this.cameras.main.getWorldPoint(p.x,p.y);this.handleCellTap(world.x,world.y);}
 handleCellTap(x,y){if(!this.currentView||this.exiting)return;const cell=this.cellAt(x,y);if(!cell)return;const wasSeated=this.seated?.furnitureId;this.standFromFurniture();this.currentCell=cell;const item=[...this.currentView.room.furniture].reverse().find(item=>{const f=footprint(item);return x>=f.x&&x<f.x+f.width&&y>=f.y&&y<f.y+f.height;});if(wasSeated&&item?.id===wasSeated)return;if(this.editing){if(item)this.events.emit('interior-select',item.id);else this.events.emit('interior-cell',cell);return;}if(isInteractiveFurniture(item)){this.requestFurnitureInteraction(item.id);return;}this.dismissFurnitureInteraction();if(item&&INTERIOR_CATALOG[item.kind].layer==='solid'){this.events.emit('interior-message','这里摆着家具，点旁边的空地走过去。');return;}this.navigateToCell(cell.x,cell.y);}
 navigateToCell(x,y){
  if(!this.player||this.editing||this.exiting)return false;this.dismissFurnitureInteraction();const goal=this.pointForCell(x,y),start={x:this.player.x,y:this.player.y};let path=this.navigator.findPath(start,goal);if(!path){const exit=this.navigator.findClearanceExit(start);if(exit){const rest=this.navigator.findPath(exit,goal);if(rest)path=[exit,...rest];}}
  if(!path){this.events.emit('interior-message','这边暂时走不过去，换一处空地试试。');return false;}this.route=path;return true;
 }
 dismissFurnitureInteraction(){this.pendingFurnitureInteraction=null;if(this.activeFurnitureInteraction){this.activeFurnitureInteraction=null;this.events.emit('interior-furniture-dismiss');this.events.emit('interior-kitchen-dismiss');}this.events.emit('interior-pot-dismiss');this.events.emit('interior-fish-facility-dismiss');}
 emitFurnitureInteraction(item){if(!item)return;if(isInteriorSeat(item)){this.sitOnFurniture(item);return;}if(item.kind==='table')this.events.emit('interior-furniture-interact',{item:{...item}});if(isKitchenFurniture(item))this.events.emit('interior-kitchen-interact',{item:{...item}});if(item.kind==='planter')this.events.emit('interior-pot-interact',{item:{...item}});if(item.kind==='fish_tank')this.events.emit('interior-fish-facility-interact',{item:{...item}});}
 canInteractWithFurniture(id){
  if(!this.player||!this.currentView||this.editing||this.exiting)return false;const item=this.currentView.room.furniture.find(item=>item.id===id&&isInteractiveFurniture(item));if(!item)return false;
  const f=footprint(item),cell=this.cellAt(this.player.x,this.player.y),x=item.x,y=item.y,w=f.width/CELL.width,h=f.height/CELL.height;if(!cell)return false;
  const adjacent=((cell.x===x-1||cell.x===x+w)&&cell.y>=y&&cell.y<y+h)||((cell.y===y-1||cell.y===y+h)&&cell.x>=x&&cell.x<x+w);
  const dx=Math.max(f.x-this.player.x,0,this.player.x-(f.x+f.width)),dy=Math.max(f.y-this.player.y,0,this.player.y-(f.y+f.height));return adjacent&&Math.hypot(dx,dy)<=40;
 }
 requestFurnitureInteraction(id){
  if(!this.player||!this.navigator||this.editing||this.exiting)return false;this.dismissFurnitureInteraction();const item=this.currentView.room.furniture.find(item=>item.id===id&&isInteractiveFurniture(item));if(!item)return false;
  if(this.canInteractWithFurniture(id)){this.route=[];this.player.body.setVelocity(0,0);this.activeFurnitureInteraction=id;this.emitFurnitureInteraction(item);return true;}
  const f=footprint(item),w=f.width/CELL.width,h=f.height/CELL.height,candidates=[];for(let x=item.x;x<item.x+w;x++)candidates.push({x,y:item.y-1},{x,y:item.y+h});for(let y=item.y;y<item.y+h;y++)candidates.push({x:item.x-1,y},{x:item.x+w,y});
  const start={x:this.player.x,y:this.player.y};let best=null;for(const cell of candidates){if(cell.x<0||cell.y<0||cell.x>=this.currentView.room.width||cell.y>=this.currentView.room.height)continue;const goal=this.pointForCell(cell.x,cell.y);let path=this.navigator.findPath(start,goal);if(!path){const exit=this.navigator.findClearanceExit(start);if(exit){const rest=this.navigator.findPath(exit,goal);if(rest)path=[exit,...rest];}}if(!path)continue;let cost=0,previous=start;for(const point of path){cost+=Math.hypot(point.x-previous.x,point.y-previous.y);previous=point;}if(!best||cost<best.cost)best={path,cost,goal};}
  if(!best){this.events.emit('interior-message','这里没有可以走到的位置，先在旁边留出一条通路。');return false;}this.route=best.path;this.pendingFurnitureInteraction={id,goal:best.goal};return true;
 }
 sitOnFurniture(item){
  if(this.seated||!this.canInteractWithFurniture(item.id)||!this.textures.exists('interior-seated-avatar'))return false;
  try{
   const plan=planInteriorSeat({room:this.currentView.room,furnitureId:item.id,actorId:'local-editor',actorPosition:{x:(this.player.x-ORIGIN.x)/CELL.width,y:(this.player.y-ORIGIN.y)/CELL.height}});
   this.route=[];this.manualVelocity={x:0,y:0};this.player.body.setVelocity(0,0);this.stopKitchenFeedback();
   const f=footprint(item),width=Math.max(CELL.width*.8,Math.min(f.width,128));
   const x=ORIGIN.x+plan.position.x*CELL.width,y=ORIGIN.y+(plan.position.y+.5)*CELL.height-width*.38;
   this.seated={...plan,returnPoint:{x:this.player.x,y:this.player.y},anchorY:y};
   this.player.setVisible(false);this.seatedSprite=this.add.image(x,y-(this.reducedMotion?0:4),'interior-seated-avatar',({2:0,1:1,0:2,3:3})[plan.direction]).setOrigin(.5,.64).setDisplaySize(110,110).setDepth(f.y+f.height+.2).setData('seatedFurnitureId',item.id);
   if(!this.reducedMotion)this.tweens.add({targets:this.seatedSprite,y,duration:160,ease:'Sine.Out'});
   this.positionHeldKitchenItem();this.events.emit('interior-message','坐好啦。点空地或按方向键起身，点椅子也可以起身。');return true;
  }catch(error){this.events.emit('interior-message',error.message);return false;}
 }
 standFromFurniture(){
  if(!this.seated)return false;const point=this.seated.returnPoint;this.seated=null;
  if(this.seatedSprite){this.tweens.killTweensOf(this.seatedSprite);this.seatedSprite.destroy();this.seatedSprite=null;}
  this.player.setPosition(point.x,point.y).setVisible(true);this.player.body.reset(point.x,point.y);this.motion.reset(point,{preserveDirection:true});this.activeFurnitureInteraction=null;this.positionHeldKitchenItem();return true;
 }
 requestExit(){if(this.exiting)return;this.standFromFurniture();this.dismissFurnitureInteraction();this.exiting=true;this.indoorPet?.pause();this.stopMovement();this.controls?.close();this.controls=null;this.indoorPotControls?.close();this.indoorPotControls=null;this.cameras.main.once('camerafadeoutcomplete',()=>this.bridge.close());this.cameras.main.fadeOut(this.reducedMotion?1:180,44,36,28);}
 update(time,delta){this.fishTankLayer?.update(delta,{active:!this.exiting&&!this.editing});
  this.indoorPet?.update({owner:this.player,time,delta,visiting:Boolean(this.player&&this.navigator&&!this.editing&&!this.exiting&&!document.hidden&&document.hasFocus()),reducedMotion:this.reducedMotion});
  if(!this.player||!this.navigator||this.exiting)return;if(!this.editing&&!document.hidden&&document.hasFocus()&&this.sys.isActive()&&typeof this.callbacks.onKitchenTick==='function'){try{this.callbacks.onKitchenTick(delta)?.catch?.(()=>{});}catch{/* Adapter retains persistence and reports transaction errors. */}}if(this.seated){const inputField=document.activeElement?.closest?.('input,textarea,select,[contenteditable=true]');const moving=!inputField&&Object.values(this.keys).some(key=>key.isDown);if(moving)this.standFromFurniture();else{this.player.body.setVelocity(0,0);if(this.seatedSprite&&!this.tweens.isTweening(this.seatedSprite))this.seatedSprite.y=this.seated.anchorY+(this.reducedMotion?0:Math.sin(time/1100)*.18);this.positionHeldKitchenItem();return;}}let velocity={x:0,y:0};const editingField=Boolean(document.activeElement?.closest?.('input,textarea,select,[contenteditable=true]'));
  if(!this.editing&&!editingField){const x=(this.keys.D.isDown||this.keys.RIGHT.isDown?1:0)-(this.keys.A.isDown||this.keys.LEFT.isDown?1:0),y=(this.keys.S.isDown||this.keys.DOWN.isDown?1:0)-(this.keys.W.isDown||this.keys.UP.isDown?1:0);if(x||y){this.dismissFurnitureInteraction();this.route=[];velocity=steerManualVelocity(this.manualVelocity,{x,y},delta,155);this.manualVelocity=velocity;}else{this.manualVelocity={x:0,y:0};while(this.route.length&&Math.hypot(this.route[0].x-this.player.x,this.route[0].y-this.player.y)<2)this.route.shift();if(this.route.length){const p=this.route[0],dx=p.x-this.player.x,dy=p.y-this.player.y,d=Math.hypot(dx,dy),speed=navigationApproachSpeed(d,155);velocity={x:dx/d*speed,y:dy/d*speed};}}}
  if(this.pendingFurnitureInteraction&&this.route.length===0){const pending=this.pendingFurnitureInteraction;this.pendingFurnitureInteraction=null;if(this.canInteractWithFurniture(pending.id)){this.activeFurnitureInteraction=pending.id;const item=this.currentView.room.furniture.find(item=>item.id===pending.id);this.emitFurnitureInteraction(item);}}
  if(this.activeFurnitureInteraction&&!this.canInteractWithFurniture(this.activeFurnitureInteraction))this.dismissFurnitureInteraction();
  if(this.kitchenFeedbackSprite){if(Math.hypot(velocity.x,velocity.y)>1)this.stopKitchenFeedback();else this.kitchenFeedbackSprite.setPosition(this.player.x,this.player.y).setDepth(this.player.y+1);}
  this.player.body.setVelocity(velocity.x,velocity.y);this.player.setDepth(this.player.y+1);this.positionHeldKitchenItem();
  const pose=this.motion.update({position:{x:this.player.x,y:this.player.y},movingIntent:Math.hypot(velocity.x,velocity.y)>1,delta});
  const key=pose.walking?({back:'walk-male-back',front:'walk-male-front',side:'walk-male'})[pose.direction]:({back:'male-idle-back',front:'male',side:'male-idle-side'})[pose.direction];
  if(pose.walking){if(this.player.anims.currentAnim?.key!==key||!this.player.anims.isPlaying)this.player.play(key);this.player.anims.timeScale=strideTimeScale(pose.speed,155);}else{this.player.anims.stop();if(this.player.texture.key!==key)this.player.setTexture(key);}
  this.player.setFlipX(pose.direction==='side'&&pose.facingLeft).setDisplaySize(102,136*(1+(!pose.walking&&!this.reducedMotion?Math.sin(time/850)*.0025:0)));this.configureBody();
  const door=this.pointForCell(this.currentView.room.doorway.x,this.currentView.room.doorway.y),distance=Math.hypot(this.player.x-door.x,this.player.y-door.y);const cell=this.cellAt(this.player.x,this.player.y),entry=this.currentView.room.doorway;if(cell&&(cell.x!==entry.x||cell.y!==entry.y))this.exitArmed=true;if(this.exitArmed&&!this.editing&&distance<15)this.requestExit();
 }
}

/** Opens a real scene on the existing game canvas. The adapter retains storage
 * locks, optimistic revision checks and member authorization. */
export function openInteriorWorld({game,farmScene,load,onCommand,onCraft,onCraftDecoration,loadKitchen,onKitchenAction,onKitchenTick,loadIndoorPots,onIndoorPotAction,loadFishFacilities,onFishFacilityAction,onClose}={}){
 if(!game?.scene||!farmScene?.scene||typeof load!=='function')throw new TypeError('Interior world requires a game, farm and loader');if(activeWorlds.has(game))throw Error('住所已经打开。');
 let closed=false,interior=null;const previousScene=document.body.dataset.gameScene;
 function finish(fromScene=false){if(closed)return;closed=true;activeWorlds.delete(game);try{if(!fromScene)game.scene.stop(INTERIOR_SCENE_KEY);}finally{if(previousScene===undefined)delete document.body.dataset.gameScene;else document.body.dataset.gameScene=previousScene;farmScene.scene.wake();onClose?.();}}
 const bridge={close:()=>finish(),fromScene:()=>finish(true),isClosed:()=>closed};
 const liveScene=()=>game.scene.getScene(INTERIOR_SCENE_KEY)??interior;const controller=Object.freeze({close:bridge.close,getActors:()=>liveScene()?.getActors()??[],renderKitchen:view=>liveScene()?.renderKitchen(view),renderIndoorPots:view=>liveScene()?.renderIndoorPots(view),renderFishFacilities:view=>liveScene()?.renderFishFacilities(view),canInteractWithFurniture:id=>liveScene()?.canInteractWithFurniture(id)??false,isClosing:()=>closed||Boolean(liveScene()?.exiting)});activeWorlds.set(game,controller);
 try{try{interior=game.scene.getScene(INTERIOR_SCENE_KEY);}catch{/* First entry registers the scene. */}if(!interior)interior=game.scene.add(INTERIOR_SCENE_KEY,CottageInteriorScene,false);farmScene.scene.sleep();document.body.dataset.gameScene='interior';game.scene.run(INTERIOR_SCENE_KEY,{bridge,load,onCommand,onCraft,onCraftDecoration,loadKitchen,onKitchenAction,onKitchenTick,loadIndoorPots,onIndoorPotAction,loadFishFacilities,onFishFacilityAction});game.scene.bringToTop(INTERIOR_SCENE_KEY);return controller;}catch(error){finish();throw error;}
}
