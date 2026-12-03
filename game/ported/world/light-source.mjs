/** LightSource.cs pure local state and draw intent. Texture handles are supplied by the project. */
import {sourceInteger,sourceFloat,enumValue} from '../data/wild-trees/schema-utils.mjs';
const copy=value=>structuredClone(value),f=Math.fround;
const fail=code=>{const error=new TypeError(code);error.code=code;throw error;};
const provider=(c,key)=>typeof c[key]==='function'?c[key]:fail('LIGHT_PROVIDER_REQUIRED:'+key);
export const LightContext=Object.freeze({None:0,MapLight:1,WindowLight:2});
export const LIGHT_CONSTANTS=Object.freeze({lantern:1,windowLight:2,sconceLight:4,cauldronLight:5,indoorWindowLight:6,projectorLight:7,fishTankLight:8,townWinterTreeLight:9,pinpointLight:10,playerLantern:-85736});
export const LIGHT_NET_FIELDS=Object.freeze(['textureIndex','position','color','radius','identifier','lightContext','playerID','fadeOut']);
const textureNames=Object.freeze({1:['lantern','game'],2:['windowLight','game'],4:['sconceLight','game'],5:['cauldronLight','game'],6:['indoorWindowLight','game'],7:['LooseSprites\\Lighting\\projectorLight','temporaryContent'],8:['LooseSprites\\Lighting\\fishTankLight','content'],9:['LooseSprites\\Lighting\\treeLights','content'],10:['LooseSprites\\Lighting\\pinpointLight','content']});
export function normalizeLightContext(value=0){return enumValue(value,LightContext,'lightContext');}
/** JSON-safe Int64; unsafe JS number IDs are rejected rather than silently rounded. */
export function normalizeLightPlayerID(value=0){if(typeof value==='number'&&!Number.isSafeInteger(value)||!['number','string','bigint'].includes(typeof value)||typeof value==='string'&&!/^[+-]?\d+$/.test(value))fail('LIGHT_INT64_REQUIRED');let n;try{n=BigInt(value);}catch{fail('LIGHT_INT64_REQUIRED');}if(n< -9223372036854775808n||n>9223372036854775807n)fail('LIGHT_INT64_OUT_OF_RANGE');return n.toString();}
function scalar(value,key){sourceFloat(value,key);const result=f(value);if(!Number.isFinite(result))fail('LIGHT_FLOAT32_OUT_OF_RANGE:'+key);return result;}
function vector(value){if(!value||typeof value!=='object'||Object.keys(value).sort().join(',')!=='x,y')fail('LIGHT_VECTOR2_REQUIRED');return{x:scalar(value.x,'position.x'),y:scalar(value.y,'position.y')};}
function rgba(value){if(!Array.isArray(value)||value.length!==4||value.some(v=>!Number.isInteger(v)||v<0||v>255))fail('LIGHT_RGBA_REQUIRED');return[...value];}
function validate(state){sourceInteger(state.textureIndex,'textureIndex');vector(state.position);rgba(state.color);scalar(state.radius,'radius');sourceInteger(state.identifier,'identifier');normalizeLightContext(state.lightContext);normalizeLightPlayerID(state.playerID);sourceInteger(state.fadeOut,'fadeOut');return state;}
export function getLightSourceNetFields(){return{owner:'LightSource',isNetworked:false,fields:[...LIGHT_NET_FIELDS],interpolation:{textureIndex:{interpolate:false,wait:false},position:{interpolate:true,wait:true},playerID:{interpolate:false,wait:false}}};}
/** Private source loadTextureFromConstantValue: index 3 and all unknown constants keep the old texture. */
export function loadLightTextureFromConstantValue(state,value,c={}){sourceInteger(value,'textureIndex');const next=copy(validate(state)),entry=textureNames[value];if(entry){const texture=provider(c,'getTexture')(entry[0],{scope:entry[1],textureIndex:value});if(texture===undefined||texture===null)fail('LIGHT_TEXTURE_UNAVAILABLE:'+value);next.lightTexture=copy(texture);}return next;}
/** Reproduces textureIndex fieldChangeEvent; assigning same index does not reload. */
export function setLightSourceTexture(state,index,c={}){sourceInteger(index,'textureIndex');const next=copy(validate(state));if(index===next.textureIndex)return next;next.textureIndex=index;return loadLightTextureFromConstantValue(next,index,c);}
/** null = default constructor; options selects colored/identified or no-color Black overload. */
export function createLightSource(options=null,c={}){let state={textureIndex:0,lightTexture:null,position:{x:0,y:0},color:[0,0,0,0],radius:0,identifier:0,lightContext:0,playerID:'0',fadeOut:-1};if(options===null)return state;if(!options||typeof options!=='object'||Array.isArray(options)||Object.keys(options).some(k=>!['textureIndex','position','radius','color','identifier','lightContext','playerID'].includes(k)))fail('LIGHT_CONSTRUCTOR_FIELDS_REQUIRED');if(Object.hasOwn(options,'identifier')&&!Object.hasOwn(options,'color'))fail('LIGHT_IDENTIFIER_OVERLOAD_REQUIRES_COLOR');state=setLightSourceTexture(state,options.textureIndex,c);state.position=vector(options.position);state.radius=scalar(options.radius,'radius');state.color=Object.hasOwn(options,'color')?rgba(options.color):[0,0,0,255];state.identifier=sourceInteger(options.identifier??0,'identifier');state.lightContext=normalizeLightContext(options.lightContext??0);state.playerID=normalizeLightPlayerID(options.playerID??0);return state;}
export const getLightSourceIdentifier=state=>validate(state).identifier;
export function setLightSourceIdentifier(state,value){const next=copy(validate(state));next.identifier=sourceInteger(value,'identifier');return next;}
export const getLightSourcePlayerID=state=>normalizeLightPlayerID(validate(state).playerID);
export function setLightSourcePlayerID(state,value){const next=copy(validate(state));next.playerID=normalizeLightPlayerID(value);return next;}
/** Source Clone reconstructs from seven constructor fields: fadeOut resets and texture is re-resolved. */
export function cloneLightSource(state,c={}){validate(state);return createLightSource({textureIndex:state.textureIndex,position:state.position,radius:state.radius,color:state.color,identifier:state.identifier,lightContext:state.lightContext,playerID:state.playerID},c);}
function bool(value,key){if(typeof value!=='boolean')fail('LIGHT_BOOLEAN_REQUIRED:'+key);return value;}
/** Source Draw performs fade writes even for hidden/offscreen lamps. No gameplay timer is advanced here. */
export function drawLightSource(state,{location,lightMultiplier=1}={},c={}){
  const next=copy(validate(state)),draws=[];lightMultiplier=scalar(lightMultiplier,'lightMultiplier');
  const done=reason=>({state:next,draws,intents:[],reason});
  if(next.fadeOut>0){if(next.color[3]<=0)return done('fully-faded');next.color=[...next.color.slice(0,3),Math.max(0,next.color[3]-next.fadeOut)];}
  if(next.lightContext===LightContext.WindowLight&&(bool(provider(c,'isRainingHere')(),'isRainingHere')||bool(provider(c,'isTimeToTurnOffLighting')(location),'isTimeToTurnOffLighting')))next.fadeOut=4;
  if(normalizeLightPlayerID(next.playerID)!=='0'&&normalizeLightPlayerID(next.playerID)!==normalizeLightPlayerID(c.localPlayerID??fail('LIGHT_LOCAL_PLAYER_ID_REQUIRED'))){const farmer=provider(c,'getFarmerMaybeOffline')(next.playerID);if(farmer===null||farmer===undefined)return done('player-unavailable');if(bool(farmer.hidden,'farmer.hidden'))return done('player-hidden');if(farmer.currentLocation!==null&&farmer.currentLocation!==undefined){if(typeof c.currentLocationName!=='string'||typeof farmer.currentLocation.name!=='string')fail('LIGHT_LOCATION_NAME_REQUIRED');if(farmer.currentLocation.name!==c.currentLocationName)return done('player-other-location');}}
  const margin=Math.trunc(f(f(next.radius*64)*4));sourceInteger(margin,'onScreenMargin');if(!bool(provider(c,'isOnScreen')(copy(next.position),margin),'isOnScreen'))return done('offscreen');
  if(next.lightTexture===null||next.lightTexture===undefined)fail('LIGHT_TEXTURE_UNAVAILABLE:'+next.textureIndex);
  sourceInteger(c.lightingQuality,'lightingQuality');const divisor=Math.trunc(c.lightingQuality/2);if(divisor===0)fail('LIGHT_QUALITY_DIVISOR_ZERO');
  const bounds=provider(c,'getTextureBounds')(copy(next.lightTexture));if(!bounds||!Number.isInteger(bounds.width)||bounds.width<=0||!Number.isInteger(bounds.height)||bounds.height<=0)fail('LIGHT_TEXTURE_BOUNDS_REQUIRED');
  const local=vector(provider(c,'globalToLocal')(copy(next.position)));
  draws.push({type:'drawLightSprite',texture:copy(next.lightTexture),position:{x:f(local.x/divisor),y:f(local.y/divisor)},sourceRect:{x:0,y:0,width:bounds.width,height:bounds.height},tint:{color:[...next.color],multiplier:lightMultiplier},rotation:0,origin:{x:Math.trunc(bounds.width/2),y:Math.trunc(bounds.height/2)},scale:f(next.radius/divisor),spriteEffects:'None',layerDepth:f(.9)});
  return done('drawn');
}
