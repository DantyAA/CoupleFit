/** MiniJukebox.cs. Pure world/music plans: no songs, fake audio source or storage. */
import {cloneItemInstance,assertItemInstance} from '../items/item.mjs';
const f=Math.fround,fail=code=>{const e=new TypeError(code);e.code=code;throw e;},fn=(p,k)=>typeof p[k]==='function'?p[k]:fail('MINI_JUKEBOX_PROVIDER_REQUIRED:'+k);
function stateCopy(state){assertItemInstance(state);if(typeof state.showNote!=='boolean')fail('MINI_JUKEBOX_NOTE_STATE_REQUIRED');return cloneItemInstance(state);}
function pos(v){if(!v||!Number.isFinite(v.x)||!Number.isFinite(v.y))fail('MINI_JUKEBOX_POSITION_REQUIRED');return{x:f(v.x),y:f(v.y)};}
function boolean(v,key){if(typeof v!=='boolean')fail('MINI_JUKEBOX_LOCATION_BOOLEAN_REQUIRED:'+key);return v;}
function location(state,p){const value=fn(p,'getLocation')(state);if(value===null)return null;if(!value||typeof value!=='object')fail('MINI_JUKEBOX_REAL_LOCATION_REQUIRED');return value;}
function identity(place,p){const id=typeof p.getLocationIdentity==='function'?p.getLocationIdentity(place):place.id;if(typeof id!=='string'||!id)fail('MINI_JUKEBOX_LOCATION_IDENTITY_REQUIRED');return id;}
function track(place){if(typeof place.miniJukeboxTrack!=='string')fail('MINI_JUKEBOX_LOCATION_TRACK_REQUIRED');return place.miniJukeboxTrack;}
function random(p,min,max){const n=fn(p,'randomNext')(min,max);if(!Number.isInteger(n)||n<min||n>=max)fail('MINI_JUKEBOX_RANDOM_RANGE_REQUIRED');return n;}
export const miniJukeboxTypeDefinitionId=()=>'(BC)';
export function createMiniJukebox(position=null,p={}){const base=position===null?fn(p,'createDefaultObject')():fn(p,'createBaseObject')(pos(position),'209');assertItemInstance(base);const next={...cloneItemInstance(base),runtimeType:'MiniJukebox',typeDefinitionId:'(BC)',showNote:false};if(position!==null)Object.assign(next,{internalName:'Mini-Jukebox',type:'Crafting',bigCraftable:true,canBeSetDown:true});return next;}
export function checkMiniJukeboxForAction(state,{who=null,justCheckingForActivity=false}={},p={}){
 const next=stateCopy(state);if(typeof justCheckingForActivity!=='boolean')fail('MINI_JUKEBOX_PROBE_BOOLEAN_REQUIRED');if(justCheckingForActivity)return{state:next,handled:true,intents:[]};const place=location(next,p);if(place===null)fail('MINI_JUKEBOX_ACTION_LOCATION_REQUIRED');let intents;
 const allowed=boolean(place.isFarm,'isFarm')||boolean(place.isGreenhouse,'isGreenhouse')||boolean(fn(p,'isLocationType')(place,'Cellar'),'Cellar')||boolean(fn(p,'isLocationType')(place,'IslandWest'),'IslandWest');
 if(!allowed)intents=[{type:'showRedMessage',localizationKey:'Strings\\UI:Mini_JukeBox_NotFarmPlay'}];
 else if(boolean(place.isOutdoors,'isOutdoors')&&boolean(fn(p,'isRainingHere')(place),'isRainingHere'))intents=[{type:'showRedMessage',localizationKey:'Strings\\UI:Mini_JukeBox_OutdoorRainy'}];
 else{
  // Source ignores `who`: available songs come from the real local player and their current location.
  const local=fn(p,'getLocalPlayer')();if(!local||typeof local!=='object')fail('MINI_JUKEBOX_LOCAL_PLAYER_REQUIRED');const songs=fn(p,'getJukeboxTracks')(local,local.currentLocation);if(!Array.isArray(songs)||songs.some(v=>typeof v!=='string'))fail('MINI_JUKEBOX_REAL_TRACK_LIST_REQUIRED');
  intents=[{type:'openChooseFromListMenu',tracks:['turn_off',...songs,'random'],isJukebox:true,defaultSelection:track(place),callback:'onMiniJukeboxSongChosen',locationId:identity(place,p)}];
 }
 return{state:next,handled:true,intents};
}
export function registerMiniJukeboxToLocation(state,p={}){const next=stateCopy(state),place=location(next,p);return{state:next,intents:place===null?[]:[{type:'onMiniJukeboxAdded',locationId:identity(place,p)}]};}
export function removeMiniJukebox(state,p={}){const next=stateCopy(state),place=location(next,p);return{state:next,intents:[...(place===null?[]:[{type:'onMiniJukeboxRemoved',locationId:identity(place,p)}]),{type:'baseObjectPerformRemoveAction',requiresObjectHost:true}]};}
export function updateMiniJukebox(state,time,p={}){
 const next=stateCopy(state),place=location(next,p),intents=[];
 if(place!==null&&boolean(fn(p,'isMiniJukeboxPlaying')(place),'isMiniJukeboxPlaying')){
  next.showNextIndex=true;
  if(next.showNote){next.showNote=false;const tile=pos(next.tileLocation),id=identity(place,p);
   for(let i=0;i<4;i++)intents.push({type:'addLocationTemporarySprite',locationId:id,sprite:{textureDependency:'LooseSprites\\Cursors',sourceRect:{x:516,y:1916,width:7,height:10},animationInterval:9999,animationLength:1,numberOfLoops:1,position:{x:f(f(tile.x*64)+random(p,0,48)),y:f(f(tile.y*64)-80)},flicker:false,flipped:false,layerDepth:f(f(f(tile.y+1)*64)/f(10000)),alphaFade:f(.01),color:[255,255,255,255],scale:4,scaleChange:0,rotation:0,rotationChange:0,xPeriodic:true,xPeriodicLoopTime:1200,xPeriodicRange:8,motion:{x:f(random(p,-10,10)/f(100)),y:-1},delayBeforeAnimationStart:1200+300*i,requiresTemporarySpriteRenderer:true}});
  }
 }else next.showNextIndex=false;
 intents.push({type:'baseObjectUpdateWhenCurrentLocation',time:structuredClone(time),requiresObjectHost:true});return{state:next,intents};
}
export function onMiniJukeboxSongChosen(state,selection,p={}){
 const next=stateCopy(state);if(typeof selection!=='string')fail('MINI_JUKEBOX_SELECTION_REQUIRED');const place=location(next,p);if(place===null)return{state:next,intents:[]};const locationId=identity(place,p);
 if(selection==='turn_off')return{state:next,intents:[{type:'setLocationMiniJukeboxTrack',locationId,track:''}]};
 if(selection!==track(place)){next.showNote=true;next.shakeTimer=1000;}
 return{state:next,intents:[{type:'setLocationMiniJukeboxTrack',locationId,track:selection},...(selection==='random'?[{type:'selectRandomMiniJukeboxTrack',locationId,requiresRealMusicQueue:true}]:[])]};
}
