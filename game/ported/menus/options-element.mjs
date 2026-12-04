/** OptionsElement.cs state/VM. No settings catalog or original font is bundled. */
import {createClickableComponent,clickableContainsPoint} from '../inventory/clickable-components.mjs';
export const OPTIONS_STYLE=Object.freeze({Default:0,OptionLabel:1});
export const OPTIONS_ELEMENT_DEFAULTS=Object.freeze({defaultX:8,defaultY:4,defaultPixelWidth:9});
export const cloneOptionState=state=>structuredClone(state);
export function optionsProvider(p,key){if(typeof p[key]!=='function')throw Object.assign(new Error('OPTIONS_PROVIDER_REQUIRED:'+key),{code:'OPTIONS_PROVIDER_REQUIRED:'+key});return p[key];}
export function optionsInt(value){if(!Number.isInteger(value)||value< -2147483648||value>2147483647)throw new TypeError('OPTIONS_INT32_REQUIRED');return value;}
export function createOptionsElement(label,geometry){if(typeof label!=='string')throw new TypeError('OPTIONS_LABEL_REQUIRED');let bounds,whichOption=-1;if(geometry===undefined)bounds={x:32,y:16,width:36,height:36};else if(geometry.bounds){bounds=geometry.bounds;whichOption=optionsInt(geometry.whichOption);}else{const {x,y,width,height}=geometry;bounds={x:x===-1?32:optionsInt(x),y:y===-1?16:optionsInt(y),width:optionsInt(width),height:optionsInt(height)};whichOption=optionsInt(geometry.whichOption??-1);}const component=createClickableComponent({bounds,label});return{bounds:component.bounds,label,whichOption,greyedOut:false,labelOffset:{x:0,y:0},style:0};}
/** Rectangle.Contains source semantics reused without the unrelated clickable
 * freeCursorDrag intent, which OptionsButton does not emit. */
export function optionsContains(state,x,y){return clickableContainsPoint(createClickableComponent({bounds:state.bounds}),x,y).contains;}
export const optionsElementReceiveLeftClick=(state,x,y)=>({state:cloneOptionState(state),intents:[]});
export const optionsElementLeftClickHeld=(state,x,y)=>({state:cloneOptionState(state),intents:[]});
export const optionsElementLeftClickReleased=(state,x,y)=>({state:cloneOptionState(state),intents:[]});
export const optionsElementReceiveKeyPress=(state,key)=>({state:cloneOptionState(state),intents:[]});
export function drawOptionsElement(state,{slotX,slotY,context=null},p={}){optionsInt(slotX);optionsInt(slotY);const s=cloneOptionState(state),bounds=s.bounds,dx=Math.trunc(s.labelOffset.x),dy=Math.trunc(s.labelOffset.y),tint=()=>({color:optionsProvider(p,'getTextColor')(),multiplier:s.greyedOut?.33:1});if(s.style===1)return{state:s,draws:[{type:'drawTextWithShadow',text:s.label,font:'actualDialogueFont',position:{x:slotX+bounds.x+dx,y:slotY+bounds.y+dy+12},color:tint(),scale:1,depth:.1}],intents:[]};if(s.whichOption===-1)return{state:s,draws:[{type:'drawSpriteText',text:s.label,position:{x:slotX+bounds.x+dx,y:slotY+bounds.y+dy+56-optionsProvider(p,'getSpriteTextHeight')(s.label)},characterPosition:999,width:-1,height:999,alpha:1,depth:.1}],intents:[]};
 let x=slotX+bounds.x+bounds.width+8+dx,y=slotY+bounds.y+dy,text=s.label,font='dialogue';if(context!==null){const maxWidth=context.width-64,menuX=context.xPositionOnScreen;if(optionsProvider(p,'measureFont')(font,s.label).x+x>maxWidth+menuX){font='small';text=optionsProvider(p,'parseText')(s.label,font,maxWidth+menuX-x);y-=Math.trunc((optionsProvider(p,'measureFont')(font,text).y-optionsProvider(p,'measureFont')(font,'T').y)/2);}}
 return{state:s,draws:[{type:'drawTextWithShadow',text,font:font==='small'?'actualSmallFont':'actualDialogueFont',position:{x,y},color:tint(),scale:1,depth:.1}],intents:[]};}
