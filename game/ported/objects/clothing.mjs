/** Clothing.cs item/state and draw plans. No outfit catalog, dye price or
 * renderer is invented; all source directories/colors/text come from host. */
import {cloneItemInstance,qualifiedItemId,validateUnqualifiedItemId,sourceItemBaseCopy,sourceItemGetOne,itemMenuPlan,itemDescriptionWidth} from '../items/item.mjs';
export const CLOTHES_TYPE=Object.freeze({SHIRT:0,PANTS:1});
export const SHIRT_SHEET_WIDTH=128;
export const DEFAULT_SHIRT_SHEET_NAME='Characters\\Farmer\\shirts';
export const DEFAULT_PANTS_SHEET_NAME='Characters\\Farmer\\pants';
export const MIN_SHIRT_ID=1000;
export const CLOTHING_NET_FIELDS=Object.freeze(['price','indexInTileSheet','clothesType','dyeable','clothesColor','isPrismatic']);
const copy=v=>structuredClone(v),f=Math.fround,white=()=>[255,255,255,255];
function fail(code){const e=new Error(code);e.code=code;throw e;}
const fn=(p,key)=>typeof p[key]==='function'?p[key]:fail('CLOTHING_PROVIDER_REQUIRED:'+key);
function int(value){if(!Number.isInteger(value)||value< -2147483648||value>2147483647)fail('CLOTHING_INT32_REQUIRED');return value;}
function bool(value){if(typeof value!=='boolean')fail('CLOTHING_BOOLEAN_REQUIRED');return value;}
function rgba(value){if(!Array.isArray(value)||value.length!==4||value.some(v=>!Number.isInteger(v)||v<0||v>255))fail('CLOTHING_RGBA_REQUIRED');return [...value];}
function lookup(data,id){if(data instanceof Map)return data.get(id)??null;if(!data||typeof data!=='object'||Array.isArray(data))fail('CLOTHING_DATA_DIRECTORY_REQUIRED');return Object.hasOwn(data,id)?data[id]:null;}
export const clothingTypeDefinitionId=state=>state.clothesType===CLOTHES_TYPE.PANTS?'(P)':'(S)';
export const clothingPrice=state=>state.price;
export function setClothingPrice(state,value){return{...copy(state),price:int(value)};}
export function createClothing(itemId=null,p={}){
 const base=p.createItemBase?fn(p,'createItemBase')():{};
 let s={...copy(base),runtimeType:'Clothing',itemId:base.itemId??null,count:base.count??1,quality:base.quality??0,category:-100,objectType:false,maxStack:1,typeDefinitionId:'(S)',price:0,indexInTileSheet:0,obsolete_indexInTileSheetFemale:null,description:null,displayName:null,clothesType:0,dyeable:false,clothesColor:white(),isPrismatic:false,_loadedData:false};
 if(itemId!==null){const parsed=validateUnqualifiedItemId(itemId,clothingTypeDefinitionId(s));for(const warning of parsed.warnings)p.logWarning?.(warning);s.name='Clothing';s.itemId=parsed.id;s=loadClothingData(s,{applyColor:true},p);}return s;
}
export function initClothingNetFields(state,p={}){const base=p.baseInitNetFields?fn(p,'baseInitNetFields')(copy(state)):{state:copy(state),intents:[{type:'baseInitNetFields',className:'Item'}]};if(!base?.state||!Array.isArray(base.intents))fail('CLOTHING_BASE_NET_RESULT_REQUIRED');return{state:base.state,intents:[...base.intents,{type:'registerNetFields',fields:[...CLOTHING_NET_FIELDS]}]};}
export function loadClothingData(state,{applyColor=false,forceReload=false}={},p={}){
 bool(applyColor);bool(forceReload);const s=copy(state);if(s._loadedData&&!forceReload)return s;s.category=-100;
 const pants=lookup(fn(p,'getPantsData')(),s.itemId);let data=pants,type=CLOTHES_TYPE.PANTS;
 if(data===null){data=lookup(fn(p,'getShirtData')(),s.itemId);type=CLOTHES_TYPE.SHIRT;}
 if(data!==null){
  s.name=data.Name;s.price=int(data.Price);s.indexInTileSheet=int(data.SpriteIndex);s.dyeable=bool(data.CanBeDyed);
  if(applyColor){const color=fn(p,'parseColor')(data.DefaultColor);s.clothesColor=color===null?white():rgba(color);}else if(forceReload)s.clothesColor=white();
  s.displayName=fn(p,'parseTokenText')(data.DisplayName);s.description=fn(p,'parseTokenText')(data.Description);s.clothesType=type;s.typeDefinitionId=clothingTypeDefinitionId(s);s.isPrismatic=bool(data.IsPrismatic);
 }else{
  const parsed=fn(p,'getDataOrErrorItem')(qualifiedItemId(s));if(!parsed)fail('CLOTHING_PARSED_ITEM_REQUIRED');s.displayName=parsed.displayName;s.description=parsed.description;
 }
 if(s.dyeable)s.description=(s.description??'')+(p.newLine??'\n')+(p.newLine??'\n')+fn(p,'loadString')('Strings\\UI:Clothes_Dyeable');s._loadedData=true;return s;
}
export function getClothingDisplayName(state,p={}){const s=state._loadedData?copy(state):loadClothingData(state,{},p);return{state:s,value:s.displayName};}
export const getClothingCategoryName=(state,p={})=>fn(p,'getCategoryDisplayName')(-100);
export const clothingSalePrice=state=>state.price;
/** Source Utility.MoveTowards four normalized channels. Color's byte packing
 * is supplied by the actual engine rather than guessing a rounding policy. */
export function dyeClothing(state,color,strength=.5,p={}){const s=copy(state);if(!s.dyeable)return s;color=rgba(color);const current=rgba(s.clothesColor);if(!Number.isFinite(strength))fail('CLOTHING_DYE_STRENGTH_REQUIRED');strength=f(strength);const normalized=current.map((channel,index)=>{const from=f(channel/255),to=f(color[index]/255),difference=f(to-from);return Math.abs(difference)<=strength?to:f(from+f(Math.sign(difference)*strength));});s.clothesColor=rgba(fn(p,'colorFromNormalized')(normalized));return s;}
export function clothingMenuDrawPlan(state,{location={x:0,y:0},scaleSize=1,transparency=1,layerDepth=.9,drawStackNumber='Draw',color=white(),drawShadow=true}={},p={}){
 for(const n of [location.x,location.y,scaleSize,transparency,layerDepth])if(!Number.isFinite(n))fail('CLOTHING_DRAW_ARGUMENT_REQUIRED');color=rgba(color);const adjusted=itemMenuPlan(state,{scale:scaleSize,transparency,layerDepth,drawStackNumber});scaleSize=adjusted.scale;transparency=adjusted.transparency;
 const data=fn(p,'getDataOrErrorItem')(qualifiedItemId(state));if(!data||typeof data.getTexture!=='function'||typeof data.getSourceRect!=='function')fail('CLOTHING_PARSED_ITEM_REQUIRED');const texture=data.getTexture(),sourceRect=data.getSourceRect();if(!texture||!Number.isInteger(texture.width)||!sourceRect)fail('CLOTHING_TEXTURE_REQUIRED');
 let clothesColor=rgba(state.clothesColor),mask={x:0,y:0,width:0,height:0};
 if(!data.isErrorItem){if(state.clothesType===0)mask={...sourceRect,x:sourceRect.x+Math.trunc(texture.width/2)};if(state.isPrismatic)clothesColor=rgba(fn(p,'getPrismaticColor')());}
 const tinted=()=>({rgba:rgba(fn(p,'multiplyColor')(clothesColor,color)),multiplier:transparency}),plain={rgba:color,multiplier:transparency},draws=[],position={x:location.x+32,y:location.y+32};
 if(state.clothesType===0){const offset=f(1e-7);if(layerDepth>=f(1-offset))layerDepth=f(1-offset);const origin=data.isErrorItem?{x:Math.trunc(sourceRect.width/2),y:Math.trunc(sourceRect.height/2)}:{x:4,y:4};draws.push({texture,position,sourceRect:copy(sourceRect),color:plain,origin,scale:f(scaleSize*4),depth:layerDepth,effects:'None',rotation:0},{texture,position,sourceRect:mask,color:tinted(),origin,scale:f(scaleSize*4),depth:f(layerDepth+offset),effects:'None',rotation:0});}
 else if(state.clothesType===1)draws.push({texture,position,sourceRect:copy(sourceRect),color:tinted(),origin:{x:8,y:8},scale:f(scaleSize*4),depth:layerDepth,effects:'None',rotation:0});
 return{state:copy(state),draws,intents:[{type:'drawMenuIcons',item:cloneItemInstance(state),location:copy(location),scaleSize,transparency,layerDepth,drawStackNumber,color}]};
}
export const clothingMaximumStackSize=()=>1;
export function getClothingDescription(state,p={}){const named=getClothingDisplayName(state,p),s=named.state,width=p.getDescriptionWidth?fn(p,'getDescriptionWidth')(s):itemDescriptionWidth(s,{language:p.language??'en',measureText:fn(p,'measureText')});return{state:s,value:fn(p,'parseDescriptionText')(s.description,{font:'smallFont',width})};}
export const clothingIsPlaceable=()=>false;
export const createClothingOneNew=(state,p={})=>createClothing(state.itemId,p);
export function copyClothingFrom(destination,source,p={}){const s=p.baseGetOneCopyFrom?fn(p,'baseGetOneCopyFrom')(copy(destination),cloneItemInstance(source)):sourceItemBaseCopy(source,destination);if(source.runtimeType==='Clothing')s.clothesColor=rgba(source.clothesColor);return s;}
export function getOneClothing(state,p={}){return sourceItemGetOne(state,{getOneNew:()=>createClothingOneNew(state,p),getOneCopyFrom:(source,destination)=>copyClothingFrom(destination,source,p)});}
