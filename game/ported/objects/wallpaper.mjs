/** Wallpaper.cs pure item/world adapter. No original atlas or ownership grant. */
import {cloneItemInstance,sourceItemGetOne,itemMenuPlan} from '../items/item.mjs';
import {itemDefinitionIdentifier} from '../items/parsed-item-data.mjs';
const copy=v=>structuredClone(v),i32=v=>v|0;
const rect=(x,y,width,height)=>({x:i32(x),y:i32(y),width,height});
export const WALLPAPER_CONTAINER_RECT=Object.freeze(rect(39,31,16,16));
export const FLOORING_CONTAINER_RECT=Object.freeze(rect(55,31,16,16));
export const WALLPAPER_NET_FIELDS=Object.freeze(['sourceRect','isFloor','setId']);
function fail(code){const e=new Error(code);e.code=code;throw e;}
const fn=(p,key)=>typeof p[key]==='function'?p[key]:fail('WALLPAPER_PROVIDER_REQUIRED:'+key);
function integer(value){if(!Number.isInteger(value)||value< -2147483648||value>2147483647)fail('WALLPAPER_INT32_REQUIRED');return value;}
function bool(value){if(typeof value!=='boolean')fail('WALLPAPER_BOOLEAN_REQUIRED');return value;}
function sourceRect(which,floor){return floor?rect(which%8*32,336+Math.trunc(which/8)*32,28,26):rect(which%16*16,Math.trunc(which/16)*48+8,16,28);}
export const wallpaperTypeDefinitionId=state=>state.isFloor?'(FL)':'(WP)';
export const wallpaperName=state=>state.name;
/** Source empty constructor, incomplete until configured: never put this in an owned bank. */
export function createWallpaper(options={},p={}){const base=options.baseState??(p.createObjectBase?fn(p,'createObjectBase')():{});return{...copy(base),runtimeType:'Wallpaper',itemId:base.itemId??null,count:base.count??1,quality:base.quality??0,objectType:false,typeDefinitionId:'(WP)',maxStack:1,parentSheetIndex:base.parentSheetIndex??-1,name:base.name??null,price:base.price??0,sourceRect:rect(0,0,0,0),isFloor:false,setId:null,setData:null};}
export function createLegacyWallpaper(which,isFloor=false,p={}){integer(which);bool(isFloor);const s=createWallpaper({},p);Object.assign(s,{itemId:String(which),parentSheetIndex:which,isFloor,typeDefinitionId:isFloor?'(FL)':'(WP)',name:isFloor?'Flooring':'Wallpaper',price:100,sourceRect:sourceRect(which,isFloor)});return s;}
export function getWallpaperSetData(state,p={}){const s=copy(state);if(s.setId===null)return{state:s,value:null};if(s.setData!==null)return{state:s,value:copy(s.setData)};const list=fn(p,'getAdditionalWallpaperFlooring')();if(!Array.isArray(list))fail('WALLPAPER_SET_LIST_REQUIRED');for(const entry of list){if(entry?.Id===s.setId){s.setData=copy(entry);return{state:s,value:copy(entry)};}}return{state:s,value:null};}
export function createSetWallpaper(setId,which,p={}){if(typeof setId!=='string')fail('WALLPAPER_SET_ID_REQUIRED');integer(which);let s=createWallpaper({},p);s.itemId=setId+':'+which;s.setId=setId;s.parentSheetIndex=which;const data=getWallpaperSetData(s,p);s=data.state;if(data.value===null)s.setId=null;const floor=data.value===null?false:bool(data.value.IsFlooring);s.isFloor=floor;s.typeDefinitionId=floor?'(FL)':'(WP)';s.sourceRect=sourceRect(which,floor);if(data.value!==null&&floor)s.sourceRect.y=i32(Math.trunc(which/8)*32);s.name=floor?'Flooring':'Wallpaper';s.price=100;return s;}
/** Feed actual ParsedItemData from the existing WP/FL definition. This never
 * assumes the legacy atlas/catalog exists merely because an ID is numeric. */
export function createWallpaperFromParsedData(data,p={}){if(!data||!['(WP)','(FL)'].includes(itemDefinitionIdentifier(data.itemType)))fail('WALLPAPER_PARSED_DATA_REQUIRED');const raw=data.itemId,colon=raw.indexOf(':');let result;if(colon>=0){const index=Number(raw.slice(colon+1));integer(index);result=createSetWallpaper(raw.slice(0,colon),index,p);}else{if(p.legacyCatalogAvailable!==true)fail('WALLPAPER_LEGACY_CATALOG_UNAVAILABLE');const which=Number(raw);integer(which);result=createLegacyWallpaper(which,itemDefinitionIdentifier(data.itemType)==='(FL)',p);}if(wallpaperTypeDefinitionId(result)!==itemDefinitionIdentifier(data.itemType))fail('WALLPAPER_PARSED_TYPE_MISMATCH');return result;}
export function initWallpaperNetFields(state,p={}){const s=copy(state),base=p.baseInitNetFields?fn(p,'baseInitNetFields')(s):{state:s,intents:[{type:'baseInitNetFields',className:'Object'}]};if(!base?.state||!Array.isArray(base.intents))fail('WALLPAPER_BASE_NET_RESULT_REQUIRED');return{state:base.state,intents:[...base.intents,{type:'registerNetFields',fields:[...WALLPAPER_NET_FIELDS]}]};}
export function loadWallpaperDisplayName(state,p={}){return fn(p,'loadString')(state.isFloor?'Strings\\StringsFromCSFiles:Wallpaper.cs.13203':'Strings\\StringsFromCSFiles:Wallpaper.cs.13204');}
export function getWallpaperDescription(state,p={}){return fn(p,'loadString')(state.isFloor?'Strings\\StringsFromCSFiles:Wallpaper.cs.13205':'Strings\\StringsFromCSFiles:Wallpaper.cs.13206');}
export const performWallpaperDropDownAction=()=>true;
export const performWallpaperObjectDropInAction=()=>false;
export function canPlaceWallpaperHere(state,{location,tile},p={}){if(!Number.isFinite(tile?.x)||!Number.isFinite(tile?.y))fail('WALLPAPER_TILE_REQUIRED');const center={x:Math.trunc(Math.fround(Math.fround(tile.x*64)+32)),y:Math.trunc(Math.fround(Math.fround(tile.y*64)+32))};const furniture=fn(p,'getFurniture')(location);if(!Array.isArray(furniture))fail('WALLPAPER_FURNITURE_REQUIRED');for(const f of furniture){if(integer(fn(p,'getFurnitureType')(f))===12)continue;const b=fn(p,'getFurnitureBoundingBox')(f);if(!b||!['x','y','width','height'].every(k=>Number.isInteger(b[k])))fail('WALLPAPER_FURNITURE_RECT_REQUIRED');if(center.x>=b.x&&center.x<b.x+b.width&&center.y>=b.y&&center.y<b.y+b.height)return false;}return true;}
/** Actual successful surface mutation is mandatory. Provider returns an updated
 * location snapshot and explicit applied=true only after its real validation. */
export function placeWallpaper(state,{location,x,y,who=null},p={}){integer(x);integer(y);let s=copy(state);if(who===null)who=fn(p,'getLocalPlayer')();if(!bool(fn(p,'isDecoratable')(location)))return{state:s,location,value:false,intents:[]};const tile={x:Math.trunc(x/64),y:Math.trunc(y/64)},floor=s.isFloor,id=fn(p,floor?'getFloorId':'getWallpaperId')(location,tile.x,tile.y);if(id===null)return{state:s,location,value:false,intents:[]};if(typeof id!=='string')fail('WALLPAPER_SURFACE_ID_REQUIRED');const data=getWallpaperSetData(s,p);s=data.state;const designId=data.value!==null?data.value.Id+':'+s.parentSheetIndex:String(s.parentSheetIndex);const applied=fn(p,floor?'applyFloor':'applyWallpaper')(location,{areaId:id,designId,who});if(!applied||applied.applied!==true||!Object.hasOwn(applied,'location'))fail('WALLPAPER_APPLICATION_NOT_CONFIRMED');return{state:s,location:applied.location,value:true,intents:[...(applied.intents??[]),{type:'playLocationSound',cue:'coin'}]};}
export const wallpaperIsPlaceable=()=>true;
export const wallpaperSalePrice=state=>state.price;
export const wallpaperMaximumStackSize=()=>1;
export function wallpaperMenuDrawPlan(state,{location={x:0,y:0},scaleSize=1,transparency=1,layerDepth=.9,drawStackNumber='Draw',color=[255,255,255,255],drawShadow=true}={},p={}){
 for(const value of [location.x,location.y,scaleSize,transparency,layerDepth])if(!Number.isFinite(value))fail('WALLPAPER_DRAW_ARGUMENT_REQUIRED');
 const adjust=itemMenuPlan(state,{scale:scaleSize,transparency,layerDepth,drawStackNumber});scaleSize=adjust.scale;transparency=adjust.transparency;
 const loaded=getWallpaperSetData(state,p),s=loaded.state,load=fn(p,'loadTexture');let texture;
 if(loaded.value!==null){try{texture=load(loaded.value.Texture);}catch{texture=load('Maps\\walls_and_floors');}}else texture=load('Maps\\walls_and_floors');
 if(texture===null||texture===undefined)fail('WALLPAPER_TEXTURE_REQUIRED');const container=fn(p,'getContainerTexture')();if(container===null||container===undefined)fail('WALLPAPER_CONTAINER_TEXTURE_REQUIRED');
 const tint={color:copy(color),multiplier:transparency},floor=s.isFloor;
 const draws=[{texture:container,position:{x:location.x+32,y:location.y+32},sourceRect:copy(floor?FLOORING_CONTAINER_RECT:WALLPAPER_CONTAINER_RECT),color:tint,rotation:0,origin:{x:8,y:8},scale:4*scaleSize,effects:'None',depth:layerDepth},{texture,position:{x:location.x+32,y:location.y+(floor?30:32)},sourceRect:copy(s.sourceRect),color:tint,rotation:0,origin:floor?{x:14,y:13}:{x:8,y:14},scale:2*scaleSize,effects:'None',depth:layerDepth+.001}];
 return{state:s,draws,intents:[{type:'drawMenuIcons',item:cloneItemInstance(s),location:copy(location),scaleSize,transparency,layerDepth,drawStackNumber,color:copy(color)}]};
}
export function wallpaperHeldDrawPlan(state,objectPosition,p={}){return wallpaperMenuDrawPlan(state,{location:objectPosition,scaleSize:1},p);}
export function createWallpaperOneNew(state,p={}){const data=getWallpaperSetData(state,p),s=data.state;return{state:s,value:data.value===null?createLegacyWallpaper(s.parentSheetIndex,s.isFloor,p):createSetWallpaper(data.value.Id,s.parentSheetIndex,p)};}
/** Item.GetOne wrapper is separate from Wallpaper.GetOneNew, preserving source
 * base-copy semantics without inventing instance-bank ownership. */
export function getOneWallpaper(state,p={}){const one=createWallpaperOneNew(state,p);return{state:one.state,value:sourceItemGetOne(state,{getOneNew:()=>one.value,...(p.getOneCopyFrom?{getOneCopyFrom:p.getOneCopyFrom}:{})})};}
