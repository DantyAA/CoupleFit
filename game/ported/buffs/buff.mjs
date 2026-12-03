/** Buff.cs: local milliseconds/effects and ordered visual intents. No player/stat/save writes. */
import {normalizeBuffData} from '../data/buffs/buff-data.mjs';
import {createBuffEffects,addBuffEffects,buffEffectsHasAnyValue} from '../data/buffs/buff-effects.mjs';
const copy=v=>structuredClone(v),fail=code=>{const e=new Error(code);e.code=code;throw e;};
const fn=(p,k)=>typeof p[k]==='function'?p[k]:(()=>fail('BUFF_PROVIDER_REQUIRED:'+k));
const int=n=>{if(!Number.isInteger(n)||n<-2147483648||n>2147483647)fail('BUFF_INT32_REQUIRED');return n;};
export const BUFF_ENDLESS=-2;
export const BUFF_CONSTANTS=Object.freeze({glowRate:Math.fround(.05),ENDLESS:-2,farming:0,fishing:1,mining:2,luck:4,foraging:5,maxStamina:7,magneticRadius:8,speed:9,defense:10,attack:11,goblinsCurse:'12',slimed:'13',evilEye:'14',tipsy:'17',fear:'18',frozen:'19',warriorEnergy:'20',yobaBlessing:'21',adrenalineRush:'22',avoidMonsters:'23',full:'6',quenched:'7',spawnMonsters:'24',nauseous:'25',darkness:'26',weakness:'27',squidInkRavioli:'28',fullnessLength:180000,quenchedLength:60000});
function color(value){if(!Array.isArray(value)||value.length!==4||value.some(c=>!Number.isInteger(c)||c<0||c>255))fail('BUFF_RGBA_REQUIRED');return [...value];}
function next(p,min,max){const value=fn(p,'nextInt')(min,max);if(!Number.isInteger(value)||value<min||value>=max)fail('BUFF_RANDOM_RANGE');return value;}
/** Missing catalog requires explicit provider; null ID intentionally skips lookup like source. */
export function createBuff({id,source=null,displaySource=null,duration=-1,iconTexture=null,iconSheetIndex=-1,effects=null,isDebuff=false,displayName=null,description=null}={},p={}){
 if(id!==null&&typeof id!=='string')fail('BUFF_ID_REQUIRED');int(duration);int(iconSheetIndex);
 const s={id,source,displaySource,displayName:null,description:null,glow:[0,0,0,0],millisecondsDuration:0,totalMillisecondsDuration:0,effects:createBuffEffects(),iconTexture:null,iconSheetIndex:0,displayAlphaTimer:0,alreadyUpdatedIconAlpha:false,actionsOnApply:null,visible:true};
 let defaultIsDebuff=false;
 const raw=id===null?null:fn(p,'getBuffData')(id);
 if(raw!==null&&raw!==undefined){const data=normalizeBuffData(raw);s.displayName=fn(p,'parseTokenText')(data.DisplayName);s.description=fn(p,'parseTokenText')(data.Description);const parsed=data.GlowColor===null?null:fn(p,'stringToColor')(data.GlowColor);if(parsed!==null)s.glow=color(parsed);
  s.millisecondsDuration=data.MaxDuration>0&&data.MaxDuration>data.Duration?next(p,data.Duration,int(data.MaxDuration+1)):data.Duration;
  s.iconTexture=data.IconTexture==='TileSheets\\BuffsIcons'?fn(p,'getBuffsIconTexture')():fn(p,'loadTexture')(data.IconTexture);s.iconSheetIndex=data.IconSpriteIndex;s.effects=createBuffEffects(data.Effects);s.actionsOnApply=data.ActionsOnApply===null?null:[...data.ActionsOnApply];defaultIsDebuff=data.IsDebuff;
 }
 if(duration!==-1)s.millisecondsDuration=duration;if(iconTexture!==null)s.iconTexture=copy(iconTexture);if(iconSheetIndex!==-1)s.iconSheetIndex=iconSheetIndex;if(displayName!==null)s.displayName=displayName;if(description!==null)s.description=description;
 if(isDebuff===null)isDebuff=defaultIsDebuff;if(typeof isDebuff!=='boolean')fail('BUFF_DEBUFF_FLAG_REQUIRED');
 // Source checks ring even for ENDLESS when isDebuff is true, but never halves ENDLESS.
 if(isDebuff&&fn(p,'isWearingRing')('525')&&s.millisecondsDuration!==BUFF_ENDLESS)s.millisecondsDuration=Math.trunc(s.millisecondsDuration/2);
 s.totalMillisecondsDuration=s.millisecondsDuration;if(effects!==null)s.effects=addBuffEffects(s.effects,effects);return s;
}
export const buffHasAnyEffects=state=>buffEffectsHasAnyValue(state.effects);
export function buffTimeLeft(state,p={}){const ms=int(state.millisecondsDuration);return fn(p,'loadString')('Strings\\StringsFromCSFiles:Buff.cs.476')+Math.trunc(ms/60000)+':'+Math.trunc(ms%60000/10000)+Math.trunc(ms%60000%10000/1000);}
/** elapsedMilliseconds may be a whole frame duration; source reads the integer Milliseconds COMPONENT, not TotalMilliseconds. */
export function updateBuff(state,{elapsedMilliseconds},p={}){
 const s=copy(state),intents=[];if(s.millisecondsDuration===BUFF_ENDLESS)return{state:s,expired:false,intents};
 const shouldPass=typeof p.shouldTimePass==='function'?p.shouldTimePass():p.shouldTimePass;if(typeof shouldPass!=='boolean')fail('BUFF_TIME_CONTEXT_REQUIRED');if(!shouldPass)return{state:s,expired:false,intents};
 if(!Number.isFinite(elapsedMilliseconds)||elapsedMilliseconds<0)fail('BUFF_ELAPSED_TIME_REQUIRED');const delta=Math.trunc(elapsedMilliseconds)%1000,old=int(s.millisecondsDuration);s.millisecondsDuration=int(old-delta);
 if(s.id==='13'&&old%500<s.millisecondsDuration%500&&old<3000){const x=-40+next(p,-8,12),y=next(p,-32,-16),flipped=fn(p,'nextBool')();if(typeof flipped!=='boolean')fail('BUFF_RANDOM_BOOL_REQUIRED');intents.push({type:'broadcastTemporarySprite',locationSource:'player.currentLocation',spriteIndex:44,positionAnchor:'playerStandingPosition',offset:{x,y},color:[0,128,0,255],colorMultiplier:.5,length:8,flipped,interval:70,scale:1});}
 return{state:s,expired:s.millisecondsDuration<=0,intents};
}
export function onBuffAdded(state){const s=copy(state),intents=[];if(s.id==='19')intents.push({type:'addLocationTemporarySprite',locationSource:'player.currentLocation',textureDependency:'LooseSprites\\Cursors2',sourceRect:{x:118,y:227,width:16,height:13},positionAnchor:'playerStandingPosition',offset:{x:-32,y:-21},flipped:false,rotation:0,color:[255,255,255,255],layerDepthFromStandingPixelY:{offset:1,divisor:10000},animationLength:1,interval:2000,scale:4});return{state:s,intents};}
export const onBuffRemoved=state=>({state:copy(state),intents:[]});
/** Pure field view only. Rich per-stat description formatting belongs to BuffAttributeDisplay, not Buff.cs. */
export const getBuffDescriptions=state=>({displayName:state.displayName,description:state.description,displaySource:state.displaySource});
export const buffView=state=>copy(state);
