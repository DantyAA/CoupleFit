import {createOptionsElement,cloneOptionState,optionsProvider,drawOptionsElement} from './options-element.mjs';
export const OPTIONS_CHECKBOX_PIXELS_WIDE=9;
export const OPTIONS_CHECKBOX_UNCHECKED=Object.freeze({x:227,y:425,width:9,height:9});
export const OPTIONS_CHECKBOX_CHECKED=Object.freeze({x:236,y:425,width:9,height:9});
let selected=null;
/** Source static selected exists only during a native settings change callback. */
export const getSelectedOptionsCheckbox=()=>selected;
export function createOptionsCheckbox({label,whichOption,x=-1,y=-1},p={}){const base={...createOptionsElement(label,{x,y,width:36,height:36,whichOption}),isChecked:false};const state=optionsProvider(p,'setCheckBoxToProperValue')(base);if(!state||typeof state.isChecked!=='boolean'||typeof state.greyedOut!=='boolean')throw Error('OPTIONS_CHECKBOX_PROVIDER_RESULT_REQUIRED');return cloneOptionState(state);}
export function receiveOptionsCheckboxLeftClick(state,x,y,p={}){const s=cloneOptionState(state);if(s.greyedOut)return{state:s,intents:[]};optionsProvider(p,'playSound')('drumkit6');selected=s;s.isChecked=!s.isChecked;optionsProvider(p,'changeCheckBoxOption')(s.whichOption,s.isChecked);selected=null;return{state:s,intents:[]};}
export function drawOptionsCheckbox(state,args,p={}){const texture=optionsProvider(p,'getCursorTexture')();if(!texture)throw Error('OPTIONS_CHECKBOX_TEXTURE_REQUIRED');const base=drawOptionsElement(state,args,p);return{...base,draws:[{type:'drawSprite',texture,position:{x:args.slotX+state.bounds.x,y:args.slotY+state.bounds.y},sourceRect:{...(state.isChecked?OPTIONS_CHECKBOX_CHECKED:OPTIONS_CHECKBOX_UNCHECKED)},color:{rgba:[255,255,255,255],multiplier:state.greyedOut?.33:1},rotation:0,origin:{x:0,y:0},scale:4,effects:'None',depth:.4},...base.draws]};}
