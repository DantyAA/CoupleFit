/** Hat.cs runtime. Data/Hats and art are real caller providers, never bundled source assets. */
import {assertItemInstance,cloneItemInstance,qualifiedItemId,unqualifiedItemId,validateUnqualifiedItemId,sourceItemGetOne,sourceItemBaseCopy} from '../items/item.mjs';
import {hatItemSourceRect} from '../items/hat-data-definition.mjs';
const f=Math.fround,copy=structuredClone,fail=code=>{const e=new TypeError(code);e.code=code;throw e;},fn=(p,k)=>typeof p[k]==='function'?p[k]:fail('HAT_PROVIDER_REQUIRED:'+k);
export const HairDrawType=Object.freeze({DrawFullHair:0,DrawObscuredHair:1,HideHair:2});
export const HAT_DATA_INDICES=Object.freeze({internalName:0,description:1,showFullHair:2,ignoreHairOffset:3,tags:4,displayName:5,texture:7});
export const HAT_TILE_SIZE=Object.freeze({width:20,height:20});
export const hatTypeDefinitionId=()=>'(H)';
export const getHatNetFields=()=>({base:'Item',fields:['ignoreHairstyleOffset','hairDrawType','isPrismatic'],itemIdVisibleChange:'loadHat',isNetworked:false});
function table(p){const value=typeof p.getHatData==='function'?p.getHatData():p.hatDefinition?.getDataSheet();if(value instanceof Map)return value;if(value&&typeof value==='object'&&!Array.isArray(value))return new Map(Object.entries(value));fail('HAT_REAL_DATA_PROVIDER_REQUIRED');}
function parseData(data){if(typeof data!=='string')fail('HAT_SLASH_DATA_REQUIRED');return data.split('/');}
function bool(value){if(typeof value!=='string'||!['true','false'].includes(value.trim().toLowerCase()))fail('HAT_BOOLEAN_FORMAT_INVALID');return value.trim().toLowerCase()==='true';}
function fields(base){if(!base||typeof base!=='object'||Array.isArray(base))fail('HAT_BASE_ITEM_REQUIRED');return{...copy(base),runtimeType:'Hat',typeDefinitionId:'(H)',maxStack:1,obsolete_which:null,skipHairDraw:false,ignoreHairstyleOffset:false,hairDrawType:0,isPrismatic:false,_isMask:-1,enchantments:[],previousEnchantments:[],displayName:null,description:null};}
function valid(state){assertItemInstance(state);if(qualifiedItemId(state).slice(0,3)!=='(H)')fail('HAT_ITEM_TYPE_REQUIRED');if(typeof state.ignoreHairstyleOffset!=='boolean'||typeof state.isPrismatic!=='boolean'||typeof state.skipHairDraw!=='boolean'||!Number.isInteger(state.hairDrawType)||![-1,0,1].includes(state._isMask)||!Array.isArray(state.enchantments)||!Array.isArray(state.previousEnchantments))fail('HAT_FIELDS_INVALID');return state;}
/** null is the source parameterless constructor; base Item may still await legacy ID migration. */
export function createHat(options=null,p={}){
 const base=fields(fn(p,'createBaseItem')());if(options===null)return base;
 const id=typeof options==='string'?options:options.itemId,result=validateUnqualifiedItemId(id,'(H)');base.itemId=result.id;delete base.qualifiedItemId;
 const loaded=loadHat(base,result.id,p);return valid(loaded);
}
export function migrateLegacyHatItemId(state){const next=copy(state);if(next.obsolete_which!==null&&next.obsolete_which!==undefined&&(!Number.isInteger(next.obsolete_which)||next.obsolete_which< -2147483648||next.obsolete_which>2147483647))fail('HAT_LEGACY_ID_INVALID');next.itemId=String(next.obsolete_which??0);next.obsolete_which=null;delete next.qualifiedItemId;return next;}
/** The source ItemId event reloads fields; caller performs the actual ItemId assignment. */
export function hatItemIdChanged(state,id,p={}){const next=copy(state);next.itemId=id;delete next.qualifiedItemId;return loadHat(next,id,p);}
export function loadHat(state,id,p={}){
 const next=copy(state),entries=table(p);if(!entries.has(id))id='0';if(!entries.has(id))fail('HAT_FALLBACK_ZERO_DATA_REQUIRED');const split=parseData(entries.get(id));
 next.internalName=split[0]?.trim()?split[0]:fn(p,'getDataOrErrorItem')('(H)'+id).internalName;
 if(split[2]==='hide')next.hairDrawType=2;else next.hairDrawType=bool(split[2])?0:1;
 if(next.skipHairDraw){next.skipHairDraw=false;next.hairDrawType=0;}
 for(const tag of (split[4]??'').split(' ').filter(Boolean))if(tag==='Prismatic')next.isPrismatic=true;
 next.ignoreHairstyleOffset=bool(split[3]);next.category=-95;return next;
}
export function getHatIsMask(state){const next=copy(valid(state));if(next._isMask===-1){if(typeof next.internalName!=='string')fail('HAT_INTERNAL_NAME_REQUIRED');next._isMask=next.internalName.includes('Mask')?1:0;if(next.hairDrawType===2)next._isMask=0;}return{state:next,value:next._isMask===1};}
function parsed(state,p){const data=fn(p,'getDataOrErrorItem')(qualifiedItemId(state));if(!data||typeof data.getTexture!=='function'||typeof data.getSourceRect!=='function')fail('HAT_PARSED_ITEM_DATA_REQUIRED');return data;}
export function loadHatDisplayFields(state,p={}){
 const next=copy(valid(state));let data=parsed(next,p);
 if(next.internalName!==null&&next.internalName!==undefined&&data.isErrorItem){for(const [id,raw]of table(p)){if(parseData(raw)[0]===next.internalName){data=fn(p,'getDataOrErrorItem')('(H)'+id);break;}}}
 next.displayName=data.displayName;next.description=data.description;return{state:next,value:true};
}
export function getHatDisplayName(state,p={}){const next=state.displayName===null||state.displayName===undefined?loadHatDisplayFields(state,p).state:copy(valid(state));return{state:next,value:next.displayName};}
export function getHatDescription(state,p={}){const next=state.description===null||state.description===undefined?loadHatDisplayFields(state,p).state:copy(valid(state));return{state:next,value:fn(p,'parseText')(next.description,{font:'smallFont',width:fn(p,'getDescriptionWidth')(next)})};}
export const hatMaximumStackSize=()=>1;
export const hatIsPlaceable=()=>false;
export const getOneHatNew=(state,p={})=>createHat({itemId:unqualifiedItemId(valid(state))},p);
export const getOneHat=(state,p={})=>sourceItemGetOne(valid(state),{getOneNew:item=>getOneHatNew(item,p),getOneCopyFrom:p.baseItemGetOneCopyFrom??sourceItemBaseCopy});
function rgba(color){if(!Array.isArray(color)||color.length!==4||color.some(x=>!Number.isInteger(x)||x<0||x>255))fail('HAT_RGBA_REQUIRED');return[...color];}
function point(v){if(!v||!Number.isFinite(v.x)||!Number.isFinite(v.y))fail('HAT_POSITION_REQUIRED');return{x:f(v.x),y:f(v.y)};}
function sourceRect(data,texture,direction=0){if(data.isErrorItem)return data.getSourceRect();const rect=hatItemSourceRect(data,texture,data.spriteIndex);return{...rect,y:(rect.y+direction*20)|0};}
export function hatMenuDrawPlan(state,{location,scaleSize=1,transparency=1,layerDepth=1,drawStackNumber='Draw',color=[255,255,255,255],drawShadow=true}={},p={}){
 valid(state);location=point(location);color=rgba(color);scaleSize=f(scaleSize);transparency=f(transparency);if(state.isRecipe){transparency=f(.5);scaleSize=f(scaleSize*.75);}scaleSize=f(scaleSize*.75);
 const data=parsed(state,p),texture=data.getTexture(),drawColor=state.isPrismatic?rgba(fn(p,'getPrismaticColor')()):color;
 return[{type:'sprite',texture,sourceRect:sourceRect(data,texture),position:{x:f(location.x+32),y:f(location.y+32)},tint:{rgba:drawColor,multiplier:transparency},rotation:0,origin:{x:10,y:10},scale:f(4*scaleSize),effects:'None',layerDepth:f(layerDepth)}, {type:'baseItemMenuIcons',item:cloneItemInstance(state),location,scaleSize,transparency,layerDepth:f(layerDepth),drawStackNumber,color,requiresItemIconRenderer:true}];
}
export function hatDrawPlan(state,{location,scaleSize=1,transparency=1,layerDepth=1,direction,useAnimalTexture=false}={},p={}){
 valid(state);location=point(location);if(!Number.isInteger(direction)||direction< -2147483648||direction>2147483647)fail('HAT_DIRECTION_INT32_REQUIRED');const data=parsed(state,p);let texture;
 if(useAnimalTexture){let name=data.getTextureName();if(fn(p,'assetExists')(name+'_animals'))name+='_animals';texture=fn(p,'loadTexture')(name);}else texture=data.getTexture();
 direction=({0:3,2:0,3:2})[direction]??direction;
 return[{type:'sprite',texture,sourceRect:sourceRect(data,texture,direction),position:{x:f(location.x+10),y:f(location.y+10)},tint:{rgba:state.isPrismatic?rgba(fn(p,'getPrismaticColor')()):[255,255,255,255],multiplier:f(transparency)},rotation:0,origin:{x:3,y:3},scale:f(3*f(scaleSize)),effects:'None',layerDepth:f(layerDepth)}];
}
