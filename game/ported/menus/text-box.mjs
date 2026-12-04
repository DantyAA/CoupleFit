/** TextBox.cs executable state/input/draw plans. Native UI, fonts, filtering,
 * subscriber authority and event handlers are explicit host capabilities. */
import {assertSourceKeyboardSubscriber,bindSourceTextBoxEvent} from '../input/keyboard-subscriber.mjs';
const clone=structuredClone;
const call=(p,k,...args)=>{if(typeof p[k]!=='function')throw Error('TEXT_BOX_PROVIDER_REQUIRED:'+k);return p[k](...args);};
const measured=(s,text,p)=>{const m=call(p,'measureFont',s.font,text);if(!Number.isFinite(m?.x)||!Number.isFinite(m?.y))throw Error('TEXT_BOX_MEASURE_REQUIRED');return m;};
export function createSourceTextBox({id,texture=null,caretTexture=null,font,color}){
 if(typeof id!=='string'||!id||!font||!Array.isArray(color)||color.length!==4)throw Error('TEXT_BOX_ID_FONT_COLOR_REQUIRED');
 return{id,texture:clone(texture),caretTexture:clone(caretTexture),font:clone(font),textColor:clone(color),numbersOnly:false,textLimit:-1,limitWidth:true,text:'',showKeyboard:false,selected:false,x:0,y:0,width:texture?.width??0,height:texture?.height??0,passwordBox:false,titleText:null};
}
export function setSourceTextBoxText(input,value,p={}){
 const s=clone(input);s.text=value??'';if(typeof s.text!=='string')throw Error('TEXT_BOX_TEXT_REQUIRED');
 // Source setter filters again on every recursive shortening, using UTF-16 units.
 for(let count=0;s.text!=='';count++){
  if(count>10000)throw Error('TEXT_BOX_FILTER_DID_NOT_CONVERGE');
  s.text=call(p,'filterDirtyWords',s.text);if(typeof s.text!=='string')throw Error('TEXT_BOX_FILTER_STRING_REQUIRED');
  if(!s.limitWidth||measured(s,s.text,p).x<=s.width-21)break;
  s.text=s.text.slice(0,-1);
 }
 return s;
}
export function setSourceTextBoxSelected(input,value,p={}){
 if(typeof value!=='boolean')throw Error('TEXT_BOX_SELECTION_REQUIRED');const s=clone(input),intents=[];
 if(s.selected===value)return{state:s,intents};s.selected=value;s.showKeyboard=value;
 if(value)intents.push({type:'setKeyboardSubscriber',id:s.id});
 else{
  const active=call(p,'isSteamKeyboardActive');if(typeof active!=='boolean')throw Error('TEXT_BOX_STEAM_STATE_REQUIRED');
  if(active)intents.push({type:'cancelSteamKeyboard'});
  if(call(p,'getKeyboardSubscriberId')===s.id)intents.push({type:'setKeyboardSubscriber',id:null});
 }
 return{state:s,intents};
}
export const selectSourceTextBox=(s,p={})=>setSourceTextBoxSelected(s,true,p);
export function updateSourceTextBox(input,p={}){
 const point=call(p,'getMousePosition'),s=input;if(!Number.isFinite(point?.x)||!Number.isFinite(point?.y))throw Error('TEXT_BOX_MOUSE_REQUIRED');
 const r=setSourceTextBoxSelected(s,point.x>=s.x&&point.x<s.x+s.width&&point.y>=s.y&&point.y<s.y+s.height,p);
 if(r.state.showKeyboard){const c=call(p,'getInputContext');if(typeof c?.gamepadControls!=='boolean'||typeof c.lastCursorMotionWasMouse!=='boolean')throw Error('TEXT_BOX_INPUT_CONTEXT_REQUIRED');if(c.gamepadControls&&!c.lastCursorMotionWasMouse)r.intents.push({type:'showTextEntry',id:s.id});r.state.showKeyboard=false;}
 return r;
}
export function drawSourceTextBox(input,{totalMilliseconds,drawShadow=true},p={}){
 if(!Number.isFinite(totalMilliseconds)||input.width<0)throw Error('TEXT_BOX_DRAW_GEOMETRY_REQUIRED');const s=clone(input),draws=[];
 let text=s.passwordBox?'•'.repeat(s.text.length):s.text;
 if(s.texture){for(const [dest,source]of [[{x:s.x,y:s.y,width:16,height:s.height},{x:0,y:0,width:16,height:s.height}],[{x:s.x+16,y:s.y,width:s.width-32,height:s.height},{x:16,y:0,width:4,height:s.height}],[{x:s.x+s.width-16,y:s.y,width:16,height:s.height},{x:s.texture.width-16,y:0,width:16,height:s.height}]])draws.push({type:'texture',texture:s.texture,destination:dest,sourceRect:source,color:[255,255,255,255]});}
 else draws.push({type:'dialogueBox',x:s.x-32,y:s.y-102,width:s.width+80,height:s.height,speaker:false,drawOnlyBox:true});
 let size=measured(s,text,p);while(size.x>s.width){if(!text.length)throw Error('TEXT_BOX_EMPTY_FONT_TOO_WIDE');text=text.slice(1);size=measured(s,text,p);}
 if(totalMilliseconds%1000>=500&&s.selected)draws.push({type:'solidCaret',rect:{x:s.x+16+Math.trunc(size.x)+2,y:s.y+8,width:4,height:32},color:s.textColor});
 draws.push({type:drawShadow?'textWithShadow':'text',text,font:s.font,position:{x:s.x+16,y:s.y+(s.texture?12:8)},color:s.textColor,...(!drawShadow?{rotation:0,scale:1,depth:.99}: {})});return{state:s,draws,intents:[]};
}
const inputResult=s=>({state:clone(s),intents:[]});
export function receiveTextBoxCharacter(input,char,p={}){
 if(typeof char!=='string'||char.length!==1)throw Error('TEXT_BOX_UTF16_CHARACTER_REQUIRED');const r=inputResult(input),s=r.state;
 if(!s.selected||s.numbersOnly&&!/^\p{Nd}$/u.test(char)||s.textLimit!==-1&&s.text.length>=s.textLimit)return r;
 if(call(p,'getGameMode')!==3){const cues={'+':'slimeHit','*':'hammer','=':'coin','<':'crystal','$':'money'};if(char==='"')return r;r.intents.push({type:'sound',cue:cues[char]??'cowboy_monsterhit',...(char==='<'?{pitch:0}:{})});}
 r.state=setSourceTextBoxText(s,s.text+char,p);return r;
}
function isInt32(text){const t=text.trim();if(!/^[+-]?[0-9]+$/.test(t))return false;const n=BigInt(t);return n>=-2147483648n&&n<=2147483647n;}
export function receiveTextBoxString(input,text,p={}){
 if(typeof text!=='string')throw Error('TEXT_BOX_TEXT_REQUIRED');const r=inputResult(input),s=r.state;
 if(s.selected&&(!s.numbersOnly||isInt32(text))&&(s.textLimit===-1||s.text.length<s.textLimit))r.state=setSourceTextBoxText(s,s.text+text,p);
 return r;
}
function eventResult(s,event,p){const handler=call(p,'getTextBoxEventHandler',s.id,event);if(handler===null)return null;const result=bindSourceTextBoxEvent(handler)(clone(s));if(result===undefined)return{state:s,intents:[]};if(!result?.state||!Array.isArray(result.intents))throw Error('TEXT_BOX_EVENT_RESULT_REQUIRED');return result;}
export function receiveTextBoxCommand(input,command,p={}){
 const r=inputResult(input),s=r.state;if(!s.selected)return r;
 if(command==='\b'&&s.text.length){const event=eventResult(s,'backspace',p);if(event)return event;r.state=setSourceTextBoxText(s,s.text.slice(0,-1),p);if(call(p,'getGameMode')!==3)r.intents.push({type:'sound',cue:'tinyWhip'});}
 else if(command==='\r'||command==='\t')return eventResult(s,command==='\r'?'enter':'tab',p)??r;
 return r;
}
export const receiveTextBoxSpecialInput=(s,key)=>inputResult(s);
export function hoverSourceTextBox(s,x,y){return{state:clone(s),intents:x>s.x&&x<s.x+s.width&&y>s.y&&y<s.y+s.height?[{type:'setFreeCursorDrag'}]:[]};}

/** Actual subscriber bridge; caller owns transient textbox state and ordered
 * native effects. No text is persisted or sent to another account here. */
export function createTextBoxSubscriber({readState,commitState,applyIntents,providers}){
 if(![readState,commitState,applyIntents].every(f=>typeof f==='function'))throw Error('TEXT_BOX_STATE_AUTHORITY_REQUIRED');
 const run=r=>{commitState(r.state);applyIntents(r.intents);return r;};
 return assertSourceKeyboardSubscriber({get selected(){return readState().selected;},set selected(value){run(setSourceTextBoxSelected(readState(),value,providers));},receiveCharacter:value=>run(receiveTextBoxCharacter(readState(),value,providers)),receiveString:value=>run(receiveTextBoxString(readState(),value,providers)),receiveCommand:value=>run(receiveTextBoxCommand(readState(),value,providers)),receiveSpecial:value=>run(receiveTextBoxSpecialInput(readState(),value))});
}
