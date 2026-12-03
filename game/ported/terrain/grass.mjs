/** Grass.cs portable rules. No storage/animal mutation or invented hay capacity.
 * Source reduceBy's early true is preserved, despite its surprising semantics.
 */
import {seasonName} from '../farming/season.mjs';
export const GRASS_TYPES=Object.freeze({spring:1,cave:2,frost:3,lava:4,cave2:5,cobweb:6,blue:7});
export class GrassError extends Error{constructor(code,message=code){super(message);this.name='GrassError';this.code=code;}}
const fail=c=>{throw new GrassError(c);},copy=x=>JSON.parse(JSON.stringify(x)),int=Number.isSafeInteger,finite=Number.isFinite,record=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
function roll(rng){if(typeof rng!=='function')fail('GRASS_RANDOM_REQUIRED');const n=rng();if(!finite(n)||n<0||n>=1)fail('INVALID_GRASS_RANDOM');return n;}
const randomInt=(rng,a,b)=>a+Math.floor(roll(rng)*(b-a));
export function validateGrass(s){if(!record(s)||typeof s.id!=='string'||!s.id||!record(s.tile)||!int(s.tile.x)||!int(s.tile.y)||!int(s.grassType)||s.grassType<1||s.grassType>7||!int(s.numberOfWeeds)||s.numberOfWeeds>4||!int(s.grassBladeHealth)||!int(s.grassSourceOffset)||!['shakeRotation','maxShake','shakeRate'].every(k=>finite(s[k]))||s.maxShake<0||typeof s.shakeLeft!=='boolean'||typeof s.needsUpdate!=='boolean'||typeof s.destroyed!=='boolean'||!Array.isArray(s.blades)||s.blades.length!==4||s.blades.some(b=>!record(b)||!['whichWeed','offset1','offset2','offset3','offset4','shakeRandom'].every(k=>finite(b[k]))||typeof b.flip!=='boolean'))fail('INVALID_GRASS_STATE');return s;}
export function grassSourceOffset(type,season,{isOutdoors=true}={}){season=seasonName(season);if(type===1)return({spring:0,summer:20,autumn:40,winter:isOutdoors?80:0})[season];if(type===7)return({spring:160,summer:180,autumn:200,winter:isOutdoors?220:160})[season];return({2:60,3:80,4:100})[type]??(type+1)*20;}
export function createGrass({id,tile,grassType=1,numberOfWeeds=1},{season='spring',isOutdoors=true}={}){if(!int(numberOfWeeds)||numberOfWeeds<1||numberOfWeeds>4)fail('INVALID_GRASS_DENSITY');return validateGrass({id,tile:copy(tile??{}),grassType,numberOfWeeds,grassSourceOffset:grassSourceOffset(grassType,season,{isOutdoors}),grassBladeHealth:1,shakeLeft:false,shakeRotation:0,maxShake:0,shakeRate:0,needsUpdate:true,destroyed:false,blades:Array.from({length:4},()=>({whichWeed:0,offset1:0,offset2:0,offset3:0,offset4:0,flip:false,shakeRandom:0}))});}
export function grassBoundingBox(s,{tileSize=64}={}){validateGrass(s);if(!finite(tileSize)||tileSize<=0)fail('INVALID_GRASS_TILE_SIZE');return{x:s.tile.x*tileSize,y:s.tile.y*tileSize,width:tileSize,height:tileSize};}
export function grassRenderBounds(s,{tileSize=64}={}){const b=grassBoundingBox(s,{tileSize});return{x:b.x-tileSize/2,y:b.y-tileSize/2,width:tileSize*2,height:tileSize*1.75};}
export const grassIsPassable=()=>true;
export function grassDestroyColor(type,season){season=seasonName(season);if(type===1)return({spring:[60,180,58,1],summer:[110,190,24,1],autumn:[219,102,58,1],winter:[63,167,156,1]})[season];return({2:[148,146,71,1],3:[216,240,255,1],4:[165,93,58,1],6:[255,255,255,.6],7:season==='autumn'?[129,80,148,1]:season==='winter'?[40,125,178,1]:[0,178,174,1]})[type]??[0,128,0,1];}
export function grassDrawPlan(s){validateGrass(s);return{textureRole:'grass-blade-atlas',type:s.grassType,sourceOffset:s.grassSourceOffset,passable:true,visible:!s.destroyed,blades:s.blades.slice(0,Math.max(0,s.numberOfWeeds)).map((b,i)=>{const x=s.tile.x*64+i%2*32+b.offset3*4-4+30,y=s.tile.y*64+Math.floor(i/2)*32+b.offset4*4+40;return{x,y,variant:b.whichWeed,flip:b.flip,rotation:s.shakeRotation/(b.shakeRandom+1),depth:(y-4)/10000+x/10000000};})};}
function randomize(s,rng,{hasLocation=true}={}){s.blades=Array.from({length:4},()=>({whichWeed:randomInt(rng,0,3),offset1:randomInt(rng,-2,3),offset2:randomInt(rng,-2,3)+(hasLocation?-7:0),offset3:randomInt(rng,-2,3),offset4:randomInt(rng,-2,3)+(hasLocation?-7:0),flip:roll(rng)<.5,shakeRandom:roll(rng)}));}
function shake(s,amplitude,rate,left){s.maxShake=amplitude;s.shakeRate=rate;s.shakeRotation=0;s.shakeLeft=left;s.needsUpdate=true;}
function result(s){return{state:copy(s),removed:false,hayRequested:0,drops:[],effects:[],speedBuff:null,sourceRemoveRequest:false};}
function effect(o,type,values={}){o.effects.push({type,...values});}
function destroySprites(o,c){effect(o,'grass-cut-particles',{color:grassDestroyColor(o.state.grassType,c.season),sourceOffset:o.state.grassSourceOffset});}
function cutDrops(o,c,tool,{addAnimation=true}={}){
 const s=o.state;if(s.numberOfWeeds>0)return;
 const rng=c.seededRng??c.rng;
 if(![1,7].includes(s.grassType)){
  if(roll(rng)<.005)o.drops.push({itemId:'(O)114',count:1});
  else if(roll(rng)<.01)o.drops.push({debrisType:4,count:randomInt(rng,1,2)});
  else if(roll(rng)<.02)o.drops.push({itemId:'(O)92',count:randomInt(rng,2,4)});
 }else if(tool?.isScythe){let chance=tool.itemId==='66'?1:tool.itemId==='53'?.75:.5;if(c.playerInWinter)chance*=.33;if(roll(rng)<chance){o.hayRequested=s.grassType===7?2:1;effect(o,'hay-store-request',{count:o.hayRequested,addAnimation});}}
 o.removed=true;o.sourceRemoveRequest=true;
}
function toolAction(o,c,tool,explosion=0){if(!int(explosion))fail('INVALID_GRASS_EXPLOSION');if(!(tool?.kind==='melee'&&tool.weaponType!==2||explosion>0))return;
 if(tool?.kind==='melee'&&tool.weaponType!==1)effect(o,'sound',{key:'daggerswipe',delay:50});else effect(o,'sound',{key:'swordswipe'});
 shake(o.state,Math.PI*3/32,Math.PI/40,roll(c.rng)<.5);let amount=explosion<=0?1:Math.max(1,explosion+2-randomInt(c.multiplayerRng??c.rng,0,2));
 if(tool?.kind==='melee'&&tool.itemId==='53')amount=2;else if(tool?.kind==='melee'&&tool.itemId==='66')amount=4;
 if(o.state.grassType===6&&roll(c.rng)<.5)amount=0;o.state.numberOfWeeds-=amount;destroySprites(o,c);cutDrops(o,c,tool);
}
const overlaps=(a,b)=>a.x<b.x+b.width&&a.x+a.width>b.x&&a.y<b.y+b.height&&a.y+a.height>b.y;
export function applyGrassCommand(input,command,{season='spring',isOutdoors=true,isCurrentLocation=true,hasLocation=true,allowGrowInWinter=false,allowSurviveInWinter=null,rng,seededRng,multiplayerRng,visualRng,playerInWinter,grassSoundPlaying=false}={}){
 validateGrass(input);if(!record(command))fail('INVALID_GRASS_COMMAND');const o=result(input),s=o.state,c={season:seasonName(season),isOutdoors,isCurrentLocation,hasLocation,allowGrowInWinter,allowSurviveInWinter,rng,seededRng,multiplayerRng,playerInWinter:playerInWinter??seasonName(season)==='winter'};if(s.destroyed){o.removed=true;return o;}
 switch(command.type){
 case'load':case'added':s.grassSourceOffset=grassSourceOffset(s.grassType,c.season,{isOutdoors});break;
 case'entry':case'randomize':if(command.type==='randomize'||s.blades[0].shakeRandom===0)randomize(s,visualRng??rng,{hasLocation});break;
 case'day':if(s.grassType===1&&(c.season!=='winter'||allowGrowInWinter)&&s.numberOfWeeds<4)s.numberOfWeeds=Math.max(0,Math.min(4,s.numberOfWeeds+randomInt(rng,1,4)));randomize(s,visualRng??rng,{hasLocation});s.grassBladeHealth=s.grassType===7?2:1;break;
 case'season':if([1,7].includes(s.grassType)){if(isOutdoors&&c.season==='winter'&&allowSurviveInWinter!==null&&String(allowSurviveInWinter).toLowerCase().startsWith('f')&&!command.onLoad)o.removed=true;else s.grassSourceOffset=grassSourceOffset(s.grassType,c.season,{isOutdoors});}break;
 case'reduce':{
  if(!int(command.amount)||command.amount<1)fail('INVALID_GRASS_REDUCTION');s.grassBladeHealth-=command.amount;
  if(s.grassBladeHealth>0){o.sourceRemoveRequest=true;o.removed=true;break;}
  let depleted;if(s.grassType===7){depleted=1+Math.trunc(s.grassBladeHealth/-2);s.grassBladeHealth=2-s.grassBladeHealth%2;}else{depleted=command.amount;s.grassBladeHealth=1;}s.numberOfWeeds-=depleted;
  if(command.showDebris){effect(o,'grazing-grass-debris',{bursts:3});destroySprites(o,c);}o.sourceRemoveRequest=s.numberOfWeeds<=0;o.removed=o.sourceRemoveRequest;break;
 }
 case'tool':toolAction(o,c,command.tool??null,command.explosion??0);break;
 case'burn':toolAction(o,c,null,command.explosion??50);effect(o,'grass-burn',{origin:'host-explosion-adapter'});break;
 case'tryDrops':cutDrops(o,c,command.tool??null,{addAnimation:command.addAnimation!==false});break;
 case'collision':{
  if(!isCurrentLocation)break;const b=command.collider;if(!record(b)||!['x','y','width','height'].every(k=>finite(b[k]))||!finite(command.speed))fail('INVALID_GRASS_COLLISION');
  if(command.speed>0&&s.maxShake===0&&overlaps(b,grassBoundingBox(s))){if(command.characterType!=='animal'&&command.onScreen&&!grassSoundPlaying)effect(o,'sound',{key:'grassyStep',sharedCue:true});const factor=Math.min(1,5/command.speed);shake(s,Math.PI/8/factor,Math.PI/80/factor,b.x+b.width/2>s.tile.x*64+32);}
  if(command.characterType==='farmer'&&command.tool?.kind==='melee'&&command.tool.weaponType===0&&command.tool.isOnSpecial&&Math.abs(s.shakeRotation)<.001)toolAction(o,c,command.tool,-1);
  if(command.characterType==='farmer')o.speedBuff=s.grassType===6?-3:command.hasGrassBook?-.33:-1;break;
 }
 case'shake':if(!finite(command.amplitude)||command.amplitude<0||!finite(command.rate)||command.rate<0||typeof command.left!=='boolean')fail('INVALID_GRASS_SHAKE');shake(s,command.amplitude,command.rate,command.left);break;
 case'tick':if(s.blades[0].shakeRandom===0)randomize(s,visualRng??rng,{hasLocation});if(s.maxShake>0){if(s.shakeLeft){s.shakeRotation-=s.shakeRate;if(Math.abs(s.shakeRotation)>=s.maxShake)s.shakeLeft=false;}else{s.shakeRotation+=s.shakeRate;if(s.shakeRotation>=s.maxShake){s.shakeLeft=true;s.shakeRotation-=s.shakeRate;}}s.maxShake=Math.max(0,s.maxShake-Math.PI/350);}else{s.shakeRotation/=2;if(s.shakeRotation<=.01){s.needsUpdate=false;s.shakeRotation=0;}}break;
 default:fail('INVALID_GRASS_COMMAND');
 }
 if(o.removed)s.destroyed=true;validateGrass(s);return o;
}
/** GameLocation.growWeedGrass, not Grass.dayUpdate. Occupancy is a required
 * authoritative callback and includes previous spawns from this same plan. */
export function spreadGrass(input,{iterations=1,rng,canSpreadTo,season='spring',enabled=true,allowGrowInWinter=false}={}){
 if(!Array.isArray(input)||input.some(s=>{validateGrass(s);return s.destroyed;})||!int(iterations)||iterations<0||iterations>40||typeof canSpreadTo!=='function')fail('INVALID_GRASS_SPREAD');const grass=copy(input),spawns=[];
 if(!enabled||seasonName(season)==='winter'&&!allowGrowInWinter)return{grass,spawns};
 for(let i=0;i<iterations;i++)for(const s of [...grass]){
  if(roll(rng)>=.65)continue;if(s.numberOfWeeds<4)s.numberOfWeeds=Math.max(0,Math.min(4,s.numberOfWeeds+randomInt(rng,0,3)));
  else for(const [dx,dy]of [[-1,0],[1,0],[0,1],[0,-1]]){const tile={x:s.tile.x+dx,y:s.tile.y+dy};if(grass.some(g=>g.tile.x===tile.x&&g.tile.y===tile.y)||canSpreadTo(tile,s)!==true||roll(rng)>=.25)continue;const spawned=createGrass({id:`spread:${s.id}:${i}:${tile.x}:${tile.y}`,tile,grassType:s.grassType,numberOfWeeds:randomInt(rng,1,3)},{season});grass.push(spawned);spawns.push(copy(spawned));}
 }
 return{grass,spawns};
}
