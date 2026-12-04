/** Actual DOM settings consume source input rules, while retaining project art.
 * No source UI atlas, settings catalog, audio or persistent options are implied. */
import {createOptionsCheckbox,receiveOptionsCheckboxLeftClick} from './ported/menus/options-checkbox.mjs';
import {createOptionsButton,receiveOptionsButtonLeftClick} from './ported/menus/options-button.mjs';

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
