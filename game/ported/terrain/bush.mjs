/** Bush lifecycle and reward plans. No renderer, storage, network, or copyrighted
 * textures. A host commits state/products/unique claims in one transaction. */
import {totalDays} from '../world-date.mjs';
const copy=x=>JSON.parse(JSON.stringify(x)),num=Number.isFinite,int=x=>Number.isSafeInteger(x)&&x>=0;
const seasons=['spring','summer','fall','winter'];
export const BUSH_TYPES=Object.freeze({small:0,medium:1,large:2,tea:3,walnut:4});
export const BUSH_ITEMS=Object.freeze({teaLeaf:'teaLeaf',teaSapling:'teaSapling',springBerry:'springBerry',fallBerry:'fallBerry',walnut:'goldenWalnut',keepsake:'forestKeepsake'});
export class BushError extends Error{constructor(code,message=code){super(message);this.code=code;this.name='BushError';}}
const fail=code=>{throw new BushError(code);};
function date(c){if(!c.calendar||!seasons.includes(c.calendar.season)||!int(c.calendar.day)||c.calendar.day<1||c.calendar.day>28)fail('INVALID_BUSH_DATE');return int(c.daysPlayed)?c.daysPlayed:totalDays(c.calendar);}
function random(c,b,label){if(c.rng){const n=c.rng(label);if(!num(n)||n<0||n>=1)fail('INVALID_RANDOM');return n;}let h=2166136261;for(const ch of `${c.worldSeed??0}:${date(c)}:${b.tile.x}:${b.tile.y*777}:${label}`){h^=ch.charCodeAt(0);h=Math.imul(h,16777619);}return(h>>>0)/4294967296;}
export function validateBush(b){if(!b||b.schemaVersion!==1||![0,1,2,3,4].includes(b.size)||typeof b.locationId!=='string'||!b.locationId||!int(b.tile?.x)||!int(b.tile?.y)||!int(b.datePlanted)||![0,1].includes(b.tileSheetOffset)||![b.health,b.shakeRotation,b.maxShake,b.shakeTimer,b.yDrawOffset].every(num)||b.maxShake<0||!['flipped','townBush','inPot','drawShadow','shakeLeft','needsUpdate','destroyed'].every(k=>typeof b[k]==='boolean'))fail('INVALID_BUSH');return b;}
export function bushAge(b,c){return date(c)-b.datePlanted;}
export function bushSheltered(b,c){return c.seedsIgnoreSeasons===true||(b.inPot&&!c.isOutdoors);}
export function bushInBloom(b,c){validateBush(b);date(c);if(b.size===4)return b.tileSheetOffset===1;if(b.size===3)return bushAge(b,c)>=20&&c.calendar.day>=22&&(c.calendar.season!=='winter'||bushSheltered(b,c));return c.calendar.season==='spring'?c.calendar.day>14&&c.calendar.day<19:c.calendar.season==='fall'&&c.calendar.day>7&&c.calendar.day<12;}
export function bushEffectiveSize(b){return b.size===3?0:b.size===4?1:b.size;}
export function bushBoundingBox(b,{cellSize=64}={}){validateBush(b);return{x:b.tile.x*cellSize,y:b.tile.y*cellSize,width:(bushEffectiveSize(b)+1)*cellSize,height:cellSize};}
export function bushRenderBounds(b,{cellSize=64}={}){const e=bushEffectiveSize(b);return{x:b.tile.x*cellSize,y:(b.tile.y-(e?2:1))*cellSize,width:(e+1)*cellSize,height:(e?4:2.5)*cellSize};}
export const bushIsActionable=()=>true;
export const bushIsPassable=(b,actor)=>!b.destroyed&&actor?.kind==='harvestHelper';
export function bushSourceRect(b,c){let s=seasons.indexOf(bushSheltered(b,c)?'spring':c.calendar.season),o=b.tileSheetOffset;if(b.size===0)return{x:s*32+o*16,y:224,width:16,height:32};if(b.size===1){if(b.townBush)return{x:s*32,y:96,width:32,height:32};const x=s*64+o*32,w=c.sourceTextureWidth??256;return{x:x%w,y:Math.floor(x/w)*48,width:32,height:48};}if(b.size===2)return{x:b.townBush&&s<2?48:s===2?48:0,y:b.townBush&&s<2?176:s===3?176:128,width:48,height:48};if(b.size===3)return{x:(s%2)*64+Math.min(2,Math.trunc(bushAge(b,c)/10))*16+o*16,y:s<2?256:288,width:16,height:32};return{x:o*32,y:320,width:32,height:32};}
function refresh(b,c){if(b.size!==4){const extra=random(c,b,'extraChoice')<.5?0:Math.floor(random(c,b,'extra')*6)/100;if(b.size===1&&b.tileSheetOffset===0&&random(c,b,'fruit')<.2+extra&&bushInBloom(b,c))b.tileSheetOffset=1;else if(c.calendar.season!=='summer'&&!bushInBloom(b,c))b.tileSheetOffset=0;if(b.size===3)b.tileSheetOffset=bushInBloom(b,c)?1:0;}return b;}
export function createBush({tile,size,location,inPot=false,datePlanted},c={}){const b={schemaVersion:1,size,locationId:location.id,tile:copy(tile),datePlanted:datePlanted??date(c),tileSheetOffset:size===4?1:0,health:0,flipped:false,townBush:location.isTown===true&&size<3&&tile.x%5!==0,inPot,drawShadow:!location.frontTileOccupied&&size!==3,shakeLeft:false,shakeRotation:0,maxShake:0,shakeTimer:0,yDrawOffset:0,needsUpdate:true,destroyed:false};refresh(b,{...c,isOutdoors:location.isOutdoors});b.flipped=random(c,b,'flipped')<.5;return validateBush(b);}
export function bushShakeOffItem(b,c){const i=c.items??BUSH_ITEMS;return b.size===3?i.teaLeaf:b.size===4?i.walnut:c.calendar.season==='spring'?i.springBerry:c.calendar.season==='fall'?i.fallBerry:null;}
export function bushIsDestroyable(b,c){if(b.size===3)return true;if(typeof c.isDestroyable==='function')return c.isDestroyable(copy(b))===true;if(!c.isFarm)return false;const{x,y}=b.tile,inside=(a,z,w,h)=>x>=a&&x<a+w&&y>=z&&y<z+h;return c.farmType===2?(x===13&&y===35||x===37&&y===9||inside(43,11,34,50)):c.farmType===1?inside(32,11,11,25):c.farmType===3?inside(24,56,10,8):c.farmType===6&&inside(20,44,36,44);}
export function applyBushCommand(input,command,c={}){
 const b=copy(validateBush(input)),out={bush:b,handled:false,remove:false,produced:[],effects:[],claims:[],experience:0};date(c);if(b.destroyed)return out;
 const sound=(key,delay=0)=>out.effects.push({type:'sound',key,delay});
 function shake(force=false){if(b.maxShake!==0&&!force)return;b.shakeLeft=(c.actorTile?.x??b.tile.x)>b.tile.x||((c.actorTile?.x??b.tile.x)===b.tile.x&&random(c,b,'shakeLeft')<.5);b.maxShake=Math.PI/128;b.needsUpdate=true;
  if(!b.townBush&&b.tileSheetOffset===1&&bushInBloom(b,c)){const itemId=bushShakeOffItem(b,c);if(!itemId)return;b.tileSheetOffset=0;
   if(b.size===4){const claim=`Bush_${b.locationId}_${b.tile.x}_${b.tile.y}`;if(!Array.isArray(c.collectedUnique))fail('UNIQUE_CLAIM_CONTEXT_REQUIRED');if(!c.collectedUnique.includes(claim)){out.claims.push(claim);out.produced.push({itemId,quantity:1,quality:0});}}
   else if(b.size===3)out.produced.push({itemId,quantity:1,quality:0});
   else{const quantity=1+Math.trunc((c.foragingLevel??0)/4);out.produced.push({itemId,quantity,quality:c.botanist===true?4:0});out.experience+=quantity;}
   if(b.size!==3)sound('leafrustle',100);
  }else if(c.enableSourceSecrets===true){const{x,y}=b.tile,mail=c.mailReceived??[],events=c.eventsSeen??[],notes=c.secretNotesSeen??[];
   if(x===20&&y===8&&c.calendar.day===28&&c.timeOfDay===1200&&!mail.includes('junimoPlush'))out.effects.push({type:'offerKeepsake',itemId:(c.items??BUSH_ITEMS).keepsake,receipt:'junimoPlush'});
   else if(c.isTown&&x===28&&y===14&&events.includes('520702')&&!c.hasMagnifyingGlass)out.effects.push({type:'hiddenEvent',id:'magnifyingGlass'});
   else if(c.isTown&&x===47&&y===100&&notes.includes(21)&&c.timeOfDay===2440&&!mail.includes('secretNote21_done'))out.effects.push({type:'hiddenEvent',id:'secretNote21',receipt:'secretNote21_done'});
  }
 }
 switch(command.type){
  case 'loadSprite':refresh(b,c);out.handled=true;break;
  case 'dayUpdate':b.needsUpdate=true;if(b.size!==4){refresh(b,c);if(!(b.tile.x===6&&b.tile.y===7&&c.locationName==='Sunroom'))b.health=0;}out.handled=true;break;
  case 'seasonUpdate':if(b.size!==4&&c.isAuthority!==false){b.tileSheetOffset=b.size===1&&c.calendar.season==='summer'&&random(c,b,'summer')<.5?1:0;refresh(b,c);}break;
  case 'use':b.needsUpdate=true;if(command.rightClick)b.shakeTimer=0;if(b.shakeTimer<=0){if(b.maxShake===0&&(b.size!==3||c.calendar.season!=='winter'||bushSheltered(b,c)))sound('leafrustle');shake(false);b.shakeTimer=500;}out.handled=true;break;
  case 'shake':shake(command.force===true);out.handled=true;break;
  case 'tick':if(!num(command.elapsedMs)||command.elapsedMs<0)fail('INVALID_ELAPSED');if(b.shakeTimer>0)b.shakeTimer-=command.elapsedMs;if(b.size===4)out.effects.push({type:'uniqueMutexTick'});if(b.maxShake>0){b.shakeRotation+=(b.shakeLeft?-1:1)*Math.PI/200;if(b.shakeLeft&&b.shakeRotation<=-b.maxShake)b.shakeLeft=false;else if(!b.shakeLeft&&b.shakeRotation>=b.maxShake)b.shakeLeft=true;b.maxShake=Math.max(0,b.maxShake-.0030679617);}if(b.shakeTimer<=0&&b.size!==4&&b.maxShake<=0)b.needsUpdate=false;break;
  case 'tool':{b.needsUpdate=true;if(b.size===4)break;if((command.explosion??0)>0){shake(true);break;}const t=command.tool;if(b.size===3&&t?.kind==='melee'&&t.itemId==='66'){shake(true);break;}if(t?.kind!=='axe'||!bushIsDestroyable(b,c))break;if(!int(t.upgradeLevel))fail('INVALID_TOOL_LEVEL');sound('leafrustle');shake(true);if(t.upgradeLevel>=1||b.size===3){b.health-=b.size===3?.5:t.upgradeLevel/5;if(b.health<=-1){sound('treethud');sound('leafrustle',100);out.effects.push({type:'bushDestroyed',leafCount:12*(bushEffectiveSize(b)+1),season:bushSheltered(b,c)?'spring':c.calendar.season,sunroomReaction:c.locationName==='Sunroom'});if(b.size===3)out.produced.push({itemId:(c.items??BUSH_ITEMS).teaSapling,quantity:1,quality:0});b.destroyed=true;out.remove=true;}else sound('axchop');}break;}
  case 'playerEntry':out.effects.push({type:'basePlayerEntry'});if(c.calendar.season!=='winter'&&!c.raining&&c.dark&&random(c,b,'ambient')<(c.calendar.season==='summer'?.08:.04))out.effects.push({type:'ambientSound',soundType:3,tile:copy(b.tile)});break;
  case 'keepsakeReceipt':if(command.itemId===(c.items??BUSH_ITEMS).keepsake)out.effects.push({type:'mailReceipt',id:'junimoPlush'});break;
  default:fail('INVALID_BUSH_COMMAND');
 }
 if(b.size===3&&c.isFarm&&bushInBloom(b,c))out.effects.push({type:'dialogueEvent',id:'cropMatured_815',audience:'allFarmers'});
 validateBush(b);return out;
}
export function bushRenderPlan(b,c={}){validateBush(b);const cellSize=c.cellSize??64,e=bushEffectiveSize(b),box=bushBoundingBox(b,{cellSize});return{kind:'bush',type:b.size,stage:b.size===3?Math.min(2,Math.trunc(bushAge(b,c)/10)):null,fruit:b.tileSheetOffset===1,sourceRect:bushSourceRect(b,c),sourceTexture:'host-owned-bush-atlas',x:b.tile.x*cellSize+(e+1)*cellSize/2,y:(b.tile.y+1)*cellSize-(e>0&&(!b.townBush||e!==1)&&b.size!==4?cellSize:0)+b.yDrawOffset,rotation:b.shakeRotation,flipped:b.flipped,origin:{x:(e+1)*8,y:32},scale:cellSize/16,depth:(box.y+box.height/2+48)/10000-b.tile.x/1000000,shadow:b.drawShadow?{kind:e?'large':'small',depth:.000001}:null,collision:box,bounds:bushRenderBounds(b,{cellSize}),menu:{sourceRect:{x:32,y:96,width:16,height:32},flipped:b.flipped},destroyed:b.destroyed};}
