/** Actual DOM settings consume source input rules, while retaining project art.
 * No source UI atlas, settings catalog, audio or persistent options are implied. */
import {createOptionsCheckbox,receiveOptionsCheckboxLeftClick} from './ported/menus/options-checkbox.mjs';
import {createOptionsButton,receiveOptionsButtonLeftClick} from './ported/menus/options-button.mjs';
import {createOptionsSlider,receiveOptionsSliderLeftClick} from './ported/menus/options-slider.mjs';

/** Native range hit-testing/keyboard accessibility; source slider owns its value.
 * The native travel is the actual 152-pixel source track, avoiding a second
 * percent-rounding algorithm that skips values at the right-hand edge. */
export function bindProjectRangeOption(input,{read,write,disabled=()=>false,onRefresh=()=>{}}){
 if(typeof read!=='function'||typeof write!=='function')throw Error('OPTION_BINDING_REQUIRED');
 const providers={setSliderToProperValue:s=>({...s,value:Math.max(0,Math.min(100,Math.round(read()))),greyedOut:Boolean(disabled())}),changeSliderOption:(_id,value)=>write(value)};
 const make=()=>createOptionsSlider({label:input.getAttribute('aria-label')??'',whichOption:0},providers);
 const travel=make().bounds.width-40;
 input.min='0';input.max=String(travel);input.step='1';
 function refresh(){const state=make();input.disabled=state.greyedOut;input.value=String(Math.round(state.value*travel/100));input.setAttribute('aria-valuetext',`${state.value}%`);onRefresh(state.value);return state;}
 const change=()=>{const state=make(),pixel=Number(input.value);if(!Number.isInteger(pixel)||pixel<0||pixel>travel)return;const result=receiveOptionsSliderLeftClick(state,state.bounds.x+pixel,state.bounds.y,providers);input.setAttribute('aria-valuetext',`${result.state.value}%`);onRefresh(result.state.value);};
 input.addEventListener('input',change);refresh();
 return{refresh,dispose(){input.removeEventListener('input',change);}};
}

export function bindProjectBooleanOption(button,{read,write}){
 if(typeof read!=='function'||typeof write!=='function')throw Error('OPTION_BINDING_REQUIRED');
 const click=()=>{
  const soundRequests=[];
  const providers={
   setCheckBoxToProperValue:s=>({...s,isChecked:Boolean(read()),greyedOut:button.disabled}),
   changeCheckBoxOption:(_id,value)=>write(value),
   playSound:name=>soundRequests.push({type:'optionSoundRequested',name})
  };
  const state=createOptionsCheckbox({label:button.textContent,whichOption:0},providers);
  // Native DOM activation has already resolved pointer/keyboard hit testing.
  const result=receiveOptionsCheckboxLeftClick(state,state.bounds.x,state.bounds.y,providers);
  return{...result,intents:[...result.intents,...soundRequests]};
 };
 button.onclick=click;
 return()=>{if(button.onclick===click)button.onclick=null;};
}

export function bindProjectOptionButton(button,action){
 const canvas=button.ownerDocument.createElement('canvas'),context=canvas.getContext('2d');
 if(!context)throw Error('OPTION_TEXT_MEASUREMENT_UNAVAILABLE');
 const click=()=>{
  const state=createOptionsButton(button.textContent,action,{measureFont:(_font,text)=>{
   context.font=button.ownerDocument.defaultView.getComputedStyle(button).font;
   const measured=context.measureText(text);
   return{x:measured.width,y:measured.actualBoundingBoxAscent+measured.actualBoundingBoxDescent};
  }});
  state.greyedOut=button.disabled;
  return receiveOptionsButtonLeftClick(state,Math.trunc(state.bounds.x+state.bounds.width/2),Math.trunc(state.bounds.y+state.bounds.height/2));
 };
 button.onclick=click;
 return()=>{if(button.onclick===click)button.onclick=null;};
}
