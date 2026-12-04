/** SpecialItem.cs: source wallet/capability tokens, not ordinary inventory rewards. */
import {cloneItemInstance} from '../items/item.mjs';
const f=Math.fround,fail=code=>{const e=new TypeError(code);e.code=code;throw e;},fn=(p,k)=>typeof p[k]==='function'?p[k]:fail('SPECIAL_ITEM_PROVIDER_REQUIRED:'+k);
export const SpecialItemKind=Object.freeze({skullKey:4,clubCard:2,specialCharm:3,backpack:99,magnifyingGlass:5,darkTalisman:6,magicInk:7});
const strings='Strings\\StringsFromCSFiles:',objects='Strings\\Objects:';
const displayKeys={4:strings+'SpecialItem.cs.13088',2:strings+'SpecialItem.cs.13089',3:objects+'SpecialCharm',6:objects+'DarkTalisman',7:objects+'MagicInk',5:objects+'MagnifyingGlass'};
const messageKeys={2:strings+'SpecialItem.cs.13090',4:strings+'SpecialItem.cs.13092',6:objects+'DarkTalismanDescription',7:objects+'MagicInkDescription',5:objects+'MagnifyingGlassDescription',3:objects+'SpecialCharmDescription'};
const i32=value=>{if(!Number.isInteger(value)||value< -2147483648||value>2147483647)fail('SPECIAL_ITEM_INT32_REQUIRED');return value;};
function clone(state){if(!state||typeof state!=='object'||Array.isArray(state))fail('SPECIAL_ITEM_STATE_REQUIRED');i32(state.which);if(![null,undefined].includes(state._displayName)&&typeof state._displayName!=='string')fail('SPECIAL_ITEM_DISPLAY_NAME_REQUIRED');if(state.netName!==null&&typeof state.netName!=='string')fail('SPECIAL_ITEM_NET_NAME_REQUIRED');return state.itemId===null||state.itemId===undefined?structuredClone(state):cloneItemInstance(state);}
const empty=value=>value===null||value===undefined||value==='';
const load=(p,key,...args)=>{const value=fn(p,'loadString')(key,...args);if(typeof value!=='string')fail('SPECIAL_ITEM_LOCALIZED_STRING_REQUIRED');return value;};
function maxItems(p){const value=fn(p,'getLocalPlayerMaxItems')();if(!Number.isInteger(value)||value<0)fail('SPECIAL_ITEM_LOCAL_PLAYER_CAPACITY_REQUIRED');return value;}
function displayKey(which,p){return which===99?strings+(maxItems(p)===36?'GameLocation.cs.8709':'GameLocation.cs.8708'):displayKeys[which]??null;}
export const specialItemTypeDefinitionId=()=>'(O)';
export const getSpecialItemNetFields=()=>({base:'Item',fields:['which'],isNetworked:false});
export function getSpecialItemDisplayName(state,p={}){const next=clone(state);if(empty(next._displayName)){const key=displayKey(next.which,p);if(key!==null)next._displayName=load(p,key);}return{state:next,value:next._displayName};}
/** Source private setter reloads nonempty cache when caller assigns empty; not conventional invalidation. */
export function setSpecialItemDisplayName(state,value,p={}){if(value!==null&&value!==undefined&&typeof value!=='string')fail('SPECIAL_ITEM_DISPLAY_NAME_REQUIRED');const next=clone(state);if(empty(value)&&!empty(next._displayName)){const key=displayKey(next.which,p);if(key!==null)next._displayName=load(p,key);}else next._displayName=value??null;return next;}
export function getSpecialItemName(state,p={}){const next=clone(state);if(next.netName===null)fail('SPECIAL_ITEM_SOURCE_NULL_NET_NAME');if(next.netName.length<1){if(next.which===4)return'Skull Key';if(next.which===2)return'Club Card';const key=displayKeys[next.which];if(key)return load(p,key);}return next.netName;}
export function setSpecialItemName(state,name){if(name!==null&&typeof name!=='string')fail('SPECIAL_ITEM_NET_NAME_REQUIRED');return{...clone(state),netName:name};}
/** Base factory is mandatory; source constructors never assign ItemId from which. */
export function createSpecialItem(options=null,p={}){
 const base=fn(p,'createBaseItem')();if(!base||typeof base!=='object'||Array.isArray(base))fail('SPECIAL_ITEM_BASE_ITEM_REQUIRED');let state={...structuredClone(base),runtimeType:'SpecialItem',typeDefinitionId:'(O)',maxStack:1,which:0,_displayName:null,netName:Object.hasOwn(base,'netName')?base.netName:''};
 // which.Value = which in the parameterless source is a self-assignment (zero), not an argument.
 if(state.netName===null||getSpecialItemName(state,p).length<1){const key=displayKeys[state.which];if(key)state=setSpecialItemDisplayName(state,load(p,key),p);}
 if(options===null)return state;
 const which=i32(typeof options==='number'?options:options.which),name=typeof options==='number'?'':options.name??'';if(typeof name!=='string')fail('SPECIAL_ITEM_CONSTRUCTOR_NAME_REQUIRED');state.which=which;state=setSpecialItemName(state,name);
 if(name.length<1){if(which===4)state=setSpecialItemName(state,'Skull Key');else if(which===2)state=setSpecialItemName(state,'Club Card');else if(displayKeys[which])state=setSpecialItemName(state,load(p,displayKeys[which]));}return state;
}
/** Read a real receiver for authority; return only source effects, never grant project abilities silently. */
export function planSpecialItemReceived(state,who,p={}){
 const item=clone(state),receiver=fn(p,'getPlayerSpecialItemState')(who);if(!receiver||typeof receiver!=='object'||Array.isArray(receiver))fail('SPECIAL_ITEM_REAL_RECEIVER_REQUIRED');const flags={4:'hasSkullKey',6:'hasDarkTalisman',7:'hasMagicInk',5:'hasMagnifyingGlass',3:'hasSpecialCharm'},flag=flags[item.which],intents=[];
 if(flag){if(typeof receiver[flag]!=='boolean')fail('SPECIAL_ITEM_RECEIVER_FLAG_REQUIRED:'+flag);intents.push({type:'setPlayerSpecialItemFlag',who,flag,value:true});if(item.which===4)intents.push({type:'addQuest',who,questId:'19',requiresQuestProvider:true});}
 return{state:item,receiverBefore:structuredClone(receiver),intents,requiresAtomicPlayerHost:intents.length>0};
}
export function specialItemHoldingUpSpritePlan(state,position,p={}){const item=clone(state);if(!position||!Number.isFinite(position.x)||!Number.isFinite(position.y))fail('SPECIAL_ITEM_POSITION_REQUIRED');let rect,at={x:f(position.x),y:f(position.y)},scale;
 if(item.which===99){const large=maxItems(p)===36;rect={x:large?268:257,y:1436,width:large?11:9,height:13};at.x=f(at.x+16);scale=4;}else rect={x:(129+Math.imul(16,item.which))|0,y:320,width:16,height:16};
 return{type:'temporaryAnimatedSprite',textureDependency:'LooseSprites\\Cursors',sourceRect:rect,position:at,flipped:false,alphaFade:0,color:[255,255,255,255],...(scale===undefined?{scaleFromTemporarySpriteConstructor:true}:{scale}),layerDepth:1,requiresTemporarySpriteRenderer:true};
}
export function checkSpecialItemHoldUpMessage(state,p={}){const cached=getSpecialItemDisplayName(state,p);const item=cached.state,key=messageKeys[item.which];if(key)return{state:item,value:load(p,key,cached.value)};if(item.which===99)return{state:item,value:load(p,strings+'SpecialItem.cs.13094',cached.value,maxItems(p))};return{state:item,value:fn(p,'baseCheckForSpecialItemHoldUpMessage')(item)};}
export const specialItemMenuDrawPlan=()=>[];
export const specialItemMaximumStackSize=()=>1;
export const specialItemDescription=()=>null;
export const specialItemIsPlaceable=()=>false;
export function getOneSpecialItemNew(){const error=new Error('SpecialItem.GetOneNew is not implemented in source');error.name='NotImplementedException';error.code='SPECIAL_ITEM_GET_ONE_NOT_IMPLEMENTED';throw error;}
