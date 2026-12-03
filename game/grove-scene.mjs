import Phaser from 'phaser';
import {createNavigator} from './pathfinding.mjs';
import {createCompanionFollow} from './companion-follow.mjs';
import {createCharacterMotion, playWalkDirection, strideTimeScale} from './character-motion.mjs';

/**
 * Optional woodland scene. Register after the farm has loaded its shared
 * textures. The host must pause its farm HUD/input and provide onReturn; this
 * scene does not change progression, farm saves or health data.
 *
 * scene.start('grove', {season: 'spring', onReturn: () => { ... }});
 */
const WIDTH = 1600, HEIGHT = 1280;
const THEMES = Object.freeze({
  spring: {grass:'grass', tree:'cherry'}, summer: {grass:'grass-summer', tree:'tree-summer'},
  autumn: {grass:'grass-autumn', tree:'tree-autumn'}, winter: {grass:'grass-winter', tree:'tree-winter'}
});
const TREES = Object.freeze([
  [100,250,250],[300,220,220],[520,190,240],[760,185,250],[1010,205,230],[1270,200,245],[1500,240,250],
  [110,500,245],[335,460,210],[1320,480,230],[1510,515,250],
  [125,770,250],[340,730,215],[1290,735,220],[1515,810,245],
  [100,1110,245],[320,1080,220],[1270,1085,225],[1500,1090,250]
]);

export class GroveScene extends Phaser.Scene {
  constructor() { super('grove'); }
  init(data = {}) {
    this.options = data;
    this.destination = null;
    this.route = [];
    this.returning = false;
    this.lastFacing = 'front';
  }
  create() {
    const theme = THEMES[this.options.season] || THEMES.spring;
    const required = [theme.grass, theme.tree, 'cobble', 'male', 'female', 'cat-blink',
      'male-walk','male-walk-back','male-walk-front','male-idle-side','male-idle-back',
      'female-walk','female-walk-back','female-walk-front','female-idle-side','female-idle-back'];
    const missing = required.filter(key => !this.textures.exists(key));
    if (missing.length) throw new Error(`Grove requires farm textures: ${missing.join(', ')}`);
    this.physics.world.setBounds(0, 0, WIDTH, HEIGHT);
    this.cameras.main.setBounds(0, 0, WIDTH, HEIGHT);
    this.add.tileSprite(0,0,WIDTH,HEIGHT,theme.grass).setOrigin(0).setTileScale(.35).setDepth(-10);
    // A continuous winding path uses the farm's stone surface, with rounded
    // edges; mask graphics are explicitly released on scene shutdown.
    this.pathMaskSource = this.make.graphics({x:0,y:0,add:false});
    const path = this.pathMaskSource;
    path.lineStyle(158,0xffffff).beginPath().moveTo(800,HEIGHT).lineTo(800,990)
      .lineTo(940,785).lineTo(875,590).lineTo(660,405).lineTo(675,170).strokePath();
    path.fillStyle(0xffffff);
    for (const [x,y] of [[800,HEIGHT],[800,990],[940,785],[875,590],[660,405],[675,170]]) path.fillCircle(x,y,79);
    this.pathMask = path.createGeometryMask();
    this.add.tileSprite(0,0,WIDTH,HEIGHT,'cobble').setOrigin(0).setTileScale(.32).setDepth(-9).setMask(this.pathMask);
    // Use the same foot anchoring and depth convention as the farm. The tree
    // crowns may overlap the actor; only the small trunk area is solid.
    for (const [x,y,size] of TREES) {
      this.add.image(x,y,theme.tree).setOrigin(.5,.9).setDisplaySize(size,size*1.04).setDepth(y);
      const trunk = this.add.zone(x,y-8,Math.max(32,size*.19),24);
      this.physics.add.existing(trunk,true);
      (this.trunks ||= []).push(trunk);
    }
    this.player = this.physics.add.sprite(800,1090,'male').setOrigin(.5,.85).setDisplaySize(105,140).setDepth(1090);
    this.player.body.setSize(240,150).setOffset(420,1050);
    this.player.setCollideWorldBounds(true);
    for (const trunk of this.trunks) this.physics.add.collider(this.player,trunk);
    this.navigator = createNavigator({width:WIDTH,height:HEIGHT,cellSize:24,radius:20,
      obstacles:TREES.map(([x,y,size])=>({x:x-Math.max(32,size*.19)/2,y:y-20,width:Math.max(32,size*.19),height:24}))});
    this.partner = this.add.sprite(745,1120,'female').setOrigin(.5,.83).setDisplaySize(105,140).setDepth(1120);
    this.partnerFollow = createCompanionFollow();
    this.catFollow = createCompanionFollow({speed:130,stopDistance:60,resumeDistance:90,autonomous:true});
    this.partnerMotion = createCharacterMotion();
    this.partnerMotion.reset({x:this.partner.x,y:this.partner.y});
    this.catNextBlink = 0;
    this.cat = this.add.sprite(845,1120,'cat-blink',0).setDisplaySize(54,50).setDepth(1120);
    for (const [key, texture] of [['grove-walk-side','male-walk'],['grove-walk-back','male-walk-back'],['grove-walk-front','male-walk-front']]) {
      if (!this.anims.exists(key)) this.anims.create({key,frames:this.anims.generateFrameNumbers(texture,{start:0,end:3}),frameRate:6,repeat:-1});
    }
    for (const [key, texture] of [['walk-grove-female','female-walk'],['walk-grove-female-back','female-walk-back'],['walk-grove-female-front','female-walk-front']]) {
      if (!this.anims.exists(key)) this.anims.create({key,frames:this.anims.generateFrameNumbers(texture,{start:0,end:3}),frameRate:6,repeat:-1});
    }
    if (!this.anims.exists('grove-cat-blink')) this.anims.create({key:'grove-cat-blink',frames:this.anims.generateFrameNumbers('cat-blink',{frames:[0,1,2,3,0]}),frameRate:10,repeat:0});
    this.cameras.main.startFollow(this.player,true,.08,.08,0,-120);
    this.keys = this.input.keyboard?.addKeys('W,A,S,D,UP,DOWN,LEFT,RIGHT',false);
    this.mapTap = pointer => {
      if (pointer.event?.target?.tagName !== 'CANVAS') return;
      const body=this.player.body, offset={x:body.center.x-this.player.x,y:body.center.y-this.player.y};
      const start={x:body.center.x,y:body.center.y};
      const end={x:pointer.worldX+offset.x,y:pointer.worldY+offset.y};
      let path=this.navigator.findPath(start,end);
      if (!path && !this.navigator.isWalkable(start)) {
        const exit=this.navigator.findClearanceExit(start), onward=exit&&this.navigator.findPath(exit,end);
        if (onward) path=[exit,...onward];
      }
      this.route=path ? path.map(point=>({x:point.x-offset.x,y:point.y-offset.y})) : [];
      this.destination=this.route.shift() || null;
    };
    this.input.on('pointerdown',this.mapTap);
    this.stopMovement=()=>{this.destination=null;this.route=[];this.player?.setVelocity(0,0);for(const key of Object.values(this.keys||{})) key.reset()};
    this.visibilityChange=()=>{if(document.hidden)this.stopMovement()};
    window.addEventListener('blur',this.stopMovement);
    document.addEventListener('visibilitychange',this.visibilityChange);
    this.add.text(800,1225,'向下走 · 返回农场',{fontFamily:'sans-serif',fontSize:'17px',color:'#60452f',backgroundColor:'#f7ead5',padding:{x:12,y:6}}).setOrigin(.5).setDepth(1230);
    this.events.once('shutdown',this.cleanup,this);
  }
  update(time, delta) {
    if (!this.player || this.returning) return;
    const k = this.keys || {};
    let x = (k.D?.isDown || k.RIGHT?.isDown ? 1 : 0) - (k.A?.isDown || k.LEFT?.isDown ? 1 : 0);
    let y = (k.S?.isDown || k.DOWN?.isDown ? 1 : 0) - (k.W?.isDown || k.UP?.isDown ? 1 : 0);
    if (x || y) { this.destination = null; this.route=[]; }
    else if (this.destination) {
      x=this.destination.x-this.player.x; y=this.destination.y-this.player.y;
      if (Math.hypot(x,y)<8) { this.destination=this.route.shift() || null; x=0; y=0; }
    }
    const direction = new Phaser.Math.Vector2(x,y);
    if (direction.length()) direction.normalize().scale(155);
    this.player.setVelocity(direction.x,direction.y);
    if (direction.length()) {
      const vertical = Math.abs(direction.y)>Math.abs(direction.x);
      const anim = vertical ? (direction.y<0?'grove-walk-back':'grove-walk-front') : 'grove-walk-side';
      this.player.play(anim,true).setFlipX(!vertical && direction.x<0);
      this.lastFacing = vertical ? (direction.y<0?'back':'front') : (direction.x<0?'left':'right');
    } else {
      this.player.anims.stop();
      const facing=this.lastFacing || 'front';
      this.player.setTexture(facing==='back'?'male-idle-back':facing==='front'?'male':'male-idle-side');
      this.player.setFlipX(facing==='left');
    }
    this.player.setDisplaySize(105,140).setDepth(this.player.y);
    // Both followers use the same obstacle-aware navigator as the player.
    // These positions are local scene state and do not imply multiplayer.
    const leader={x:this.player.body.center.x,y:this.player.body.center.y};
    const follow=this.partnerFollow.update({position:{x:this.partner.x,y:this.partner.y+20},leader,now:time,delta,navigator:this.navigator});
    this.partner.setPosition(follow.position.x,follow.position.y-20);
    const pose=this.partnerMotion.update({position:{x:this.partner.x,y:this.partner.y},movingIntent:follow.moving,delta});
    if (pose.walking) {
      const key=({back:'walk-grove-female-back',front:'walk-grove-female-front'})[pose.direction] || 'walk-grove-female';
      playWalkDirection(this.partner,key);
      this.partner.anims.timeScale=strideTimeScale(pose.speed,105);
    } else {
      this.partner.anims.stop();
      const idle=({back:'female-idle-back',side:'female-idle-side'})[pose.direction] || 'female';
      if (this.partner.texture.key!==idle) this.partner.setTexture(idle);
    }
    this.partner.setFlipX(pose.direction==='side' && pose.facingLeft).setDisplaySize(105,140).setDepth(this.partner.y);
    const cat=this.catFollow.update({position:{x:this.cat.x,y:this.cat.y},leader,now:time,delta,navigator:this.navigator});
    const catDx=cat.position.x-this.cat.x;
    this.cat.setPosition(cat.position.x,cat.position.y).setDepth(cat.position.y);
    if (Math.abs(catDx)>.05) this.cat.setFlipX(catDx<0);
    if (!cat.moving && time>=this.catNextBlink) {
      this.cat.play('grove-cat-blink',true);
      this.catNextBlink=time+3500+Math.random()*3000;
    }
    if (this.player.y>HEIGHT-95 && Math.abs(this.player.x-800)<100 && typeof this.options.onReturn==='function') {
      this.returning=true; this.player.setVelocity(0,0); this.options.onReturn();
    }
  }
  cleanup() {
    this.input.off('pointerdown',this.mapTap);
    window.removeEventListener('blur',this.stopMovement);
    document.removeEventListener('visibilitychange',this.visibilityChange);
    this.pathMask?.destroy();
    this.pathMaskSource?.destroy();
    this.pathMask=null; this.pathMaskSource=null; this.trunks=[]; this.player=null;
    this.partnerFollow=null; this.catFollow=null; this.partnerMotion=null; this.partner=null; this.cat=null;
  }
}
