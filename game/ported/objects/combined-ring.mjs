/** CombinedRing.cs. Ordered child dispatch + Ring base behavior; no forge
 * inventory/payment/world executor is created by this object adapter. */
import {sourceItemBaseCopy,sourceItemGetOne,qualifiedItemId,itemMenuPlan,cloneItemInstance} from '../items/item.mjs';
import {createRing,initRingNetFields,loadRingDisplayFields,ringGetsEffect,ringEffectMultiplier,ringEquipPlan,ringUnequipPlan,addRingEquipmentEffects,ringLeaveLocationPlan,ringMonsterSlayPlan,ringNewLocationPlan,ringMenuDrawPlan,updateRingPlan,getRingDescription,getRingDisplayName,ringTooltipPlan,ringTooltipSpace,getOneRing,combineRings,ringProvider} from './ring.mjs';
const copy=v=>structuredClone(v);
function fail(code){throw Object.assign(new Error(code),{code});}
export function createCombinedRing(p={}){return{...createRing('880',p),runtimeType:'CombinedRing',combinedRings:[],description:''};}
export function initCombinedRingNetFields(state,p={}){const base=initRingNetFields(state,p);return{state:base.state,intents:[...base.intents,{type:'registerNetFields',fields:['combinedRings']},{type:'bindListEvents',field:'combinedRings',events:['OnElementChanged','OnArrayReplaced'],handler:'OnCombinedRingsChanged'}]};}
export const onCombinedRingsChanged=state=>({...copy(state),description:null});
export function setCombinedRings(state,rings){if(!Array.isArray(rings))fail('COMBINED_RING_LIST_REQUIRED');return onCombinedRingsChanged({...copy(state),combinedRings:rings.map(cloneItemInstance)});}
const virtual=p=>({...p,loadDisplayFields:loadCombinedRingDisplayFields,getsEffect:combinedRingGetsEffect,effectMultiplier:combinedRingEffectMultiplier});
export function loadCombinedRingDisplayFields(state,p={}){let s=loadRingDisplayFields(state,p).state;let description='';for(let index=0;index<s.combinedRings.length;index++){const child=s.combinedRings[index],r=child.runtimeType==='CombinedRing'?getCombinedRingDescription(child,p):getRingDescription(child,p);s.combinedRings[index]=r.state;description+=(r.state.description??'')+'\n\n';}s.description=description.trim();return{state:s,value:true};}
export function combinedRingGetsEffect(state,id){return state.combinedRings.some(child=>child.runtimeType==='CombinedRing'?combinedRingGetsEffect(child,id):ringGetsEffect(child,id))||ringGetsEffect(state,id);}
export function combinedRingEffectMultiplier(state,id){return state.combinedRings.reduce((count,child)=>count+(child.runtimeType==='CombinedRing'?combinedRingEffectMultiplier(child,id):ringEffectMultiplier(child,id)),0);}
export const createCombinedRingOneNew=(state,p={})=>createCombinedRing(p);
export function copyCombinedRingFrom(destination,source,p={}){const s=p.baseGetOneCopyFrom?p.baseGetOneCopyFrom(source,destination):sourceItemBaseCopy(source,destination);if(source.runtimeType!=='CombinedRing')return s;return setCombinedRings(s,source.combinedRings.map(child=>getOneAnyRing(child,p)));}
export function getOneCombinedRing(state,p={}){return sourceItemGetOne(state,{getOneNew:()=>createCombinedRing(p),getOneCopyFrom:(source,destination)=>copyCombinedRingFrom(destination,source,p)});}
export const getOneAnyRing=(state,p={})=>state.runtimeType==='CombinedRing'?getOneCombinedRing(state,p):getOneRing(state,p);
export const combineAnyRings=(state,other,p={})=>combineRings(state,other,{...p,createCombinedRing:()=>createCombinedRing(p),getOneRing:getOneAnyRing});
const baseMethods={equip:ringEquipPlan,unequip:ringUnequipPlan,leave:ringLeaveLocationPlan,monster:ringMonsterSlayPlan,newLocation:ringNewLocationPlan,update:updateRingPlan};
/** Track planned light changes between children so identical base IDs see the
 * same ordered collisions as executing the source children synchronously. */
function worldPlan(state,method,args,p){const s=copy(state),intents=[],lights=new Map();const tracked={...p,getSharedLightIds:location=>{const key=JSON.stringify(location);if(!lights.has(key))lights.set(key,new Set(ringProvider(p,'getSharedLightIds')(location)));return[...lights.get(key)];}};
 const append=r=>{for(const intent of r.intents){if(['removeSharedLight','createSharedLight'].includes(intent.type)){const ids=new Set(tracked.getSharedLightIds(intent.location));if(intent.type==='removeSharedLight')ids.delete(intent.id);else ids.add(intent.key);lights.set(JSON.stringify(intent.location),ids);}}intents.push(...r.intents);};
 for(let index=0;index<s.combinedRings.length;index++){const child=s.combinedRings[index],r=child.runtimeType==='CombinedRing'?worldPlan(child,method,args,tracked):baseMethods[method](child,...args,tracked);s.combinedRings[index]=r.state;append(r);}
 const base=baseMethods[method](s,...args,tracked);append(base);return{state:base.state,intents};}
export const combinedRingEquipPlan=(s,who,p={})=>worldPlan(s,'equip',[who],p);
export const combinedRingUnequipPlan=(s,who,p={})=>worldPlan(s,'unequip',[who],p);
export const combinedRingLeaveLocationPlan=(s,who,environment,p={})=>worldPlan(s,'leave',[who,environment],p);
export const combinedRingMonsterSlayPlan=(s,monster,location,who,p={})=>worldPlan(s,'monster',[monster,location,who],p);
export const combinedRingNewLocationPlan=(s,who,environment,p={})=>worldPlan(s,'newLocation',[who,environment],p);
export const updateCombinedRingPlan=(s,time,environment,who,p={})=>worldPlan(s,'update',[time,environment,who],p);
export function addCombinedRingEquipmentEffects(state,effects){let result=addRingEquipmentEffects(state,effects);for(const child of state.combinedRings)result=child.runtimeType==='CombinedRing'?addCombinedRingEquipmentEffects(child,result):addRingEquipmentEffects(child,result);return result;}
export const getCombinedRingDescription=(state,p={})=>getRingDescription(state,virtual(p));
export const getCombinedRingDisplayName=(state,p={})=>getRingDisplayName(state,virtual(p));
export const combinedRingTooltipPlan=(state,args,p={})=>ringTooltipPlan(state,args,virtual(p));
export const combinedRingTooltipSpace=(state,args,p={})=>ringTooltipSpace(state,args,virtual(p));
export function combinedRingMenuDrawPlan(state,args={},p={}){if(state.combinedRings.length<2)return ringMenuDrawPlan(state,args,p);const {location:original={x:0,y:0},scaleSize:originalScale=1,transparency:originalAlpha=1,layerDepth=.9,drawStackNumber='Draw',color=[255,255,255,255],drawShadow=true}=args,adjust=itemMenuPlan(state,{scale:originalScale,transparency:originalAlpha,drawStackNumber}),location={x:original.x,y:original.y-(adjust.scale-1)*32},alpha=adjust.transparency,draws=[],intents=[];
 function parsed(child){const data=ringProvider(p,'getDataOrErrorItem')(qualifiedItemId(child)),texture=data?.getTexture?.(),rect=data?.getSourceRect?.();if(!texture||!rect)fail('COMBINED_RING_TEXTURE_REQUIRED');return{texture,rect};}
 const add=(texture,sourceRect,x,y,tint=color,origin={x:6,y:8},rotation=0)=>draws.push({texture,sourceRect,position:{x:location.x+x,y:location.y+y},color:{rgba:copy(tint),multiplier:alpha},origin,rotation,scale:4,depth:layerDepth,effects:'None'});
 const a=parsed(state.combinedRings[0]),b=parsed(state.combinedRings[1]);add(a.texture,{x:a.rect.x+5,y:a.rect.y+7,width:4,height:6},39,59);add(a.texture,{x:a.rect.x+6,y:a.rect.y+11,width:3,height:1},43,55);add(b.texture,{x:b.rect.x+9,y:b.rect.y+7,width:4,height:6},55,59);add(b.texture,{x:b.rect.x+9,y:b.rect.y+11,width:3,height:1},55,55);
 const c1=ringProvider(p,'getDyeColor')(state.combinedRings[0])??[255,0,0,255],c2=ringProvider(p,'getDyeColor')(state.combinedRings[1])??[0,0,255,255],phase=(...parameters)=>ringProvider(p,'get2PhaseColor')(c1,c2,...parameters),base=ringMenuDrawPlan(state,{location:{x:location.x-5,y:location.y-1},scaleSize:1,transparency:alpha,layerDepth,drawStackNumber,color:phase(),drawShadow},p);draws.push(...base.draws);intents.push(...base.intents);
 const atlas=ringProvider(p,'getObjectSpriteSheet')();if(!atlas)fail('COMBINED_RING_OBJECT_ATLAS_REQUIRED');for(const [x,y,rotation,time]of [[13,35,-Math.PI/2,1125],[49,35,Math.PI/2,375],[31,53,Math.PI,750]])add(atlas,{x:263,y:579,width:4,height:2},x,y,phase(0,1,time),{x:2,y:1.5},rotation);
 intents.push({type:'drawMenuIcons',item:cloneItemInstance(state),location,scaleSize:1,transparency:alpha,layerDepth,drawStackNumber,color:copy(color)});return{state:copy(state),draws,intents};}
