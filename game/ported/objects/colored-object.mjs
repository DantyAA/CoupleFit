/** ColoredObject.cs executable subtype and render VM. No source art or persistence. */
import {assertItemInstance,cloneItemInstance,qualifiedItemId,unqualifiedItemId,sourceItemGetOne,sourceItemRuntimeClass} from '../items/item.mjs';
const f=Math.fround,copy=structuredClone;
const fail=code=>{const e=new TypeError(code);e.code=code;throw e;};
const fn=(p,key)=>typeof p[key]==='function'?p[key]:fail('COLORED_OBJECT_PROVIDER_REQUIRED:'+key);
const color=value=>{if(!Array.isArray(value)||value.length!==4||value.some(v=>!Number.isInteger(v)||v<0||v>255))fail('COLORED_OBJECT_RGBA_REQUIRED');return [...value];};
const vector=value=>{if(!value||!Number.isFinite(value.x)||!Number.isFinite(value.y))fail('COLORED_OBJECT_VECTOR_REQUIRED');return{x:f(value.x),y:f(value.y)};};
const add=(a,b)=>({x:f(a.x+b.x),y:f(a.y+b.y)}),mul=(v,s)=>({x:f(v.x*s),y:f(v.y*s)});
const white=[255,255,255,255];
// Preserve sequential Color multiplication (byte rounding occurs after each factor in the renderer).
const tint=(rgba,multiplier=1)=>{const factors=(Array.isArray(multiplier)?multiplier:[multiplier]).map(f);return{rgba:color(rgba),factors,multiplier:f(factors.reduce((a,b)=>f(a*b),1))};};
const sourceInt=value=>{if(!Number.isInteger(value)||value< -2147483648||value>2147483647)fail('COLORED_OBJECT_INT32_REQUIRED');return value;};
const typeCheck=state=>{assertItemInstance(state);color(state.color);if(typeof state.colorSameIndexAsParentSheetIndex!=='boolean')fail('COLORED_OBJECT_COLOR_INDEX_BOOLEAN_REQUIRED');return state;};
export const getColoredObjectNetFields=()=>({base:'Object',fields:['color','colorSameIndexAsParentSheetIndex'],isNetworked:false});
export function createColoredObject(options=null,p={}){
 const base=options===null?fn(p,'createDefaultObject')():fn(p,'createBaseObject')(options.itemId,options.stack);
 assertItemInstance(base);return typeCheck({...cloneItemInstance(base),runtimeType:'ColoredObject',color:options===null?[0,0,0,0]:color(options.color),colorSameIndexAsParentSheetIndex:false});
}
export const getColoredObjectColorSameIndex=state=>typeCheck(state).colorSameIndexAsParentSheetIndex;
export function setColoredObjectColorSameIndex(state,value){typeCheck(state);if(typeof value!=='boolean')fail('COLORED_OBJECT_COLOR_INDEX_BOOLEAN_REQUIRED');return{...cloneItemInstance(state),colorSameIndexAsParentSheetIndex:value};}
/** Project field setter; source exposes NetColor.Value, not a dye-cost recipe. */
export function setColoredObjectColor(state,value){typeCheck(state);return{...cloneItemInstance(state),color:color(value)};}
export function getOneColoredObjectNew(state,p={}){typeCheck(state);return createColoredObject({itemId:unqualifiedItemId(state),stack:1,color:state.color},p);}
export function copyColoredObjectFrom(destination,source,p={}){
 typeCheck(destination);assertItemInstance(source);let next=fn(p,'baseObjectGetOneCopyFrom')(cloneItemInstance(destination),cloneItemInstance(source));typeCheck(next);
 if(sourceItemRuntimeClass(source)==='ColoredObject'){
  for(const key of ['preserve','preservedParentSheetIndex']){if(!Object.hasOwn(source,key))fail('COLORED_OBJECT_SOURCE_FIELD_REQUIRED:'+key);next[key]=copy(source[key]);}
  // Name is source Object's internal name; the host maps it explicitly to project internalName.
  next.internalName=source.internalName??source.name??fn(p,'getObjectName')(source);
  next.colorSameIndexAsParentSheetIndex=source.colorSameIndexAsParentSheetIndex;
 }
 return typeCheck(next);
}
export function getOneColoredObject(state,p={}){return sourceItemGetOne(state,{getOneNew:item=>getOneColoredObjectNew(item,p),getOneCopyFrom:(item,fresh)=>copyColoredObjectFrom(fresh,item,p)});}
function parsed(state,id,p){const data=fn(p,'getDataOrErrorItem')(id);if(!data||typeof data.getTexture!=='function'||typeof data.getSourceRect!=='function')fail('COLORED_OBJECT_PARSED_ITEM_DATA_REQUIRED');return data;}
const sprite=(texture,sourceRect,position,origin,scale,tintValue,depth,extra={})=>({type:'sprite',texture,sourceRect,position,origin,scale,tint:tintValue,rotation:0,effects:'None',layerDepth:f(depth),...extra});
function parentIndex(state){return sourceInt(state.parentSheetIndex??-1);}
/** Returns draw operations. Texture handles/rects are existing ParsedItemData results, not guessed assets. */
export function coloredObjectMenuDrawPlan(state,{location,scaleSize=1,transparency=1,layerDepth=1,drawStackNumber='Draw',colorOverride=white,drawShadow=true}={},p={}){
 typeCheck(state);location=vector(location);colorOverride=color(colorOverride);scaleSize=f(scaleSize);transparency=f(transparency);layerDepth=f(layerDepth);
 if(state.isRecipe){transparency=f(.5);scaleSize=f(scaleSize*.75);}
 const data=parsed(state,unqualifiedItemId(state),p),texture=data.getTexture(),big=state.bigCraftable===true,origin=mul(big?{x:32,y:64}:{x:8,y:8},scaleSize),scale=big?(scaleSize<.2?scaleSize:f(scaleSize/2)):f(4*scaleSize),position=add(location,mul({x:32,y:32},scaleSize));let ops=[];
 if(unqualifiedItemId(state)==='SmokedFish')ops=smokedFishDrawPlan(state,{location,scaleSize,layerDepth,transparency:transparency===1&&colorOverride[3]<255?f(colorOverride[3]/255):transparency},p);
 else if(!state.colorSameIndexAsParentSheetIndex){transparency=transparency===1&&colorOverride[3]<255?f(colorOverride[3]/255):transparency;ops.push(sprite(texture,data.getSourceRect(0,parentIndex(state)),position,origin,scale,tint(white,transparency),layerDepth),sprite(texture,data.getSourceRect(1,parentIndex(state)),position,origin,scale,tint(state.color,transparency),Math.min(1,f(layerDepth+f(.00002)))));}
 else ops.push(sprite(texture,data.getSourceRect(0,parentIndex(state)),position,origin,scale,tint(state.color,transparency),Math.min(1,f(layerDepth+f(.00002)))));
 ops.push({type:'baseItemMenuIcons',item:cloneItemInstance(state),location,scaleSize,transparency,layerDepth:f(layerDepth+f(.00003)),drawStackNumber,colorOverride,requiresItemIconRenderer:true});
 return ops;
}
export function smokedFishDrawPlan(state,{location,scaleSize=1,layerDepth=1,transparency=1}={},p={}){
 typeCheck(state);location=vector(location);scaleSize=f(scaleSize);layerDepth=f(layerDepth);transparency=f(transparency);
 const data=fn(p,'getData')(state.preservedParentSheetIndex);if(!data)fail('COLORED_OBJECT_PRESERVED_FISH_DATA_REQUIRED');
 const textureName=data.textureName??data.TextureName,index=data.spriteIndex??data.SpriteIndex,texture=fn(p,'loadTexture')(textureName),rect=fn(p,'standardTileSourceRect')(texture,sourceInt(index),16,16),origin=mul({x:8,y:8},scaleSize),scale=f(4*scaleSize),position=add(location,mul({x:32,y:32},scaleSize));
 const ops=[sprite(texture,rect,position,origin,scale,tint(white,transparency),Math.min(1,f(layerDepth+f(.00001)))),sprite(texture,rect,position,origin,scale,tint([80,30,10,255],[.6,transparency]),Math.min(1,f(layerDepth+f(.000015))))];
 const time=p.timeMilliseconds;if(!Number.isFinite(time)||time<0)fail('COLORED_OBJECT_GAME_TIME_REQUIRED');
 const price=sourceInt(state.price),interval=700+Math.imul((price+17)|0,7777)%200;
 const smokeTexture=fn(p,'getSmokeTexture')();
 for(const [n,offset]of [[0,{x:32,y:32}],[1,{x:24,y:40}],[2,{x:48,y:21}]]){
  const t=time+interval*n,negative=f((-t)%2000),pos=add(add(location,mul(offset,scaleSize)),{x:0,y:f(negative*f(.03))}),fade=f(1-f(f(t%2000)/f(2000)));
  ops.push(sprite(smokeTexture,{x:372,y:1956,width:10,height:10},pos,origin,f(scale/2),tint([80,80,80,255],[transparency,.53,fade]),Math.min(1,f(layerDepth+f(.00002))),{rotation:f(negative*f(.001)),sourceAtlasDependency:'mouseCursors.smoke'}));
 }
 return ops;
}
export function coloredObjectHeldDrawPlan(state,{objectPosition,farmerDrawLayer,standingPixelY}={},p={}){
 typeCheck(state);objectPosition=vector(objectPosition);const data=parsed(state,qualifiedItemId(state),p);
 if(unqualifiedItemId(state)==='SmokedFish')return smokedFishDrawPlan(state,{location:objectPosition,scaleSize:1,layerDepth:f(f(farmerDrawLayer)+f(.00001))},p);
 if(!Number.isFinite(standingPixelY))fail('COLORED_OBJECT_FARMER_STANDING_Y_REQUIRED');
 const ops=state.colorSameIndexAsParentSheetIndex?[]:[{type:'baseObjectDrawWhenHeld',item:cloneItemInstance(state),objectPosition,requiresObjectHeldRenderer:true}];
 ops.push(sprite(data.getTexture(),data.getSourceRect(state.colorSameIndexAsParentSheetIndex?0:1,parentIndex(state)),objectPosition,{x:0,y:0},4,tint(state.color),Math.max(0,f(f(standingPixelY+4)/f(10000)))));return ops;
}
/** Source world rendering deliberately ignores alpha; ordinary-object tint shakes, base sprite does not. */
export function coloredObjectWorldDrawPlan(state,{x,y,alpha=1,eventUp=false,locationIsFarm=false}={},p={}){
 typeCheck(state);sourceInt(x);sourceInt(y);const globalToLocal=point=>vector(fn(p,'globalToLocal')(point)),ops=[];
 if(state.bigCraftable===true){
  const scale=vector(fn(p,'getScale')(state)),position=globalToLocal({x:(x*64)|0,y:(y*64-64)|0}),destination={x:Math.trunc(f(position.x-f(scale.x/2))),y:Math.trunc(f(position.y-f(scale.y/2))),width:Math.trunc(f(64+scale.x)),height:Math.trunc(f(128+f(scale.y/2)))},offset=state.showNextIndex?1:0,data=parsed(state,qualifiedItemId(state),p),texture=data.getTexture(),depth=Math.max(0,f(f((((y+1)*64-1)|0))/f(10000)));
  if(!state.colorSameIndexAsParentSheetIndex)ops.push(sprite(texture,data.getSourceRect(offset,parentIndex(state)),null,{x:0,y:0},null,tint(white),depth,{destination}));
  ops.push(sprite(texture,data.getSourceRect(state.colorSameIndexAsParentSheetIndex?0:offset+1,parentIndex(state)),null,{x:0,y:0},null,tint(state.color),depth,{destination}));
  if(qualifiedItemId(state)==='(BC)17'&&state.minutesUntilReady>0){const texture=fn(p,'getObjectSpriteSheet')(),local=vector(fn(p,'getLocalPosition')(state)),scaleField=vector(state.scale);ops.push(sprite(texture,fn(p,'standardTileSourceRect')(texture,435,16,16),add(local,{x:32,y:0}),{x:32,y:32},1,tint(white),depth,{rotation:scaleField.x,sourceAtlasDependency:'objectSpriteSheet.435'}));}
 }else if(!eventUp||locationIsFarm){
  if(qualifiedItemId(state)!=='(O)590'){const shadow=fn(p,'getShadowTexture')(),bounds=shadow.bounds??shadow.Bounds;if(!bounds)fail('COLORED_OBJECT_SHADOW_BOUNDS_REQUIRED');ops.push(sprite(shadow,bounds,add(vector(fn(p,'getLocalPosition')(state)),{x:32,y:53}),{x:Math.trunc(bounds.width/2),y:Math.trunc(bounds.height/2)},4,tint(white),.0000001));}
  const data=parsed(state,qualifiedItemId(state),p),texture=data.getTexture(),bounds=fn(p,'getBoundingBoxAt')(state,x,y),bottom=bounds.bottom??bounds.y+bounds.height;if(!Number.isFinite(bottom))fail('COLORED_OBJECT_BOUNDS_REQUIRED');
  const depth=f(bottom/10000),scaleField=vector(state.scale),drawScale=()=>scaleField.y>1?vector(fn(p,'getScale')(state)).y:4,extra={effects:state.flipped?'FlipHorizontally':'None'};
  if(!state.colorSameIndexAsParentSheetIndex)ops.push(sprite(texture,data.getSourceRect(0,parentIndex(state)),globalToLocal({x:(x*64+32)|0,y:(y*64+32)|0}),{x:8,y:8},drawScale(),tint(white),depth,extra));
  const random=()=>{if(!(state.shakeTimer>0))return 0;const n=fn(p,'randomNext')(-1,2);if(!Number.isInteger(n)||n< -1||n>=2)fail('COLORED_OBJECT_RANDOM_RANGE_REQUIRED');return n;};
  const pos=globalToLocal({x:(x*64+32+random())|0,y:(y*64+32+random())|0});ops.push(sprite(texture,data.getSourceRect(state.colorSameIndexAsParentSheetIndex?0:1,parentIndex(state)),pos,{x:8,y:8},drawScale(),tint(state.color),depth,extra));
 }
 return ops;
}
