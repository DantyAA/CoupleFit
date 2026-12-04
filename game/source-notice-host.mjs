/** Actual DOM notices consume HUDMessage lifetime/alpha. Project styling stays
 * native; this owns no item, mail, health record or persistent state. */
import {createHUDMessage,updateHUDMessage} from './ported/world/hud-message.mjs';
export function createSourceNoticeHost(element,{getFallback=()=>'',reducedMotion=()=>false,requestFrame=fn=>requestAnimationFrame(fn),cancelFrame=id=>cancelAnimationFrame(id)}={}){
 let state=null,frame=null,last=null,accumulator=0,step=0,destroyed=false;
 function stop(){if(frame!==null)cancelFrame(frame);frame=null;last=null;accumulator=0;step=0;}
 function clear(){stop();state=null;element.style.opacity='';}
 function tick(time){
  frame=null;if(destroyed||!state)return;
  const fallback=getFallback();
  if(fallback){element.textContent=fallback;clear();return;}
  // Independent storage/account errors must never be faded by an older toast.
  if(element.textContent!==state.message){clear();return;}
  if(last!==null)accumulator+=Math.max(0,Math.min(100,time-last));last=time;
  while(accumulator+1e-6>=1000/60){
   const elapsed=Math.floor((step+1)*1000/60)-Math.floor(step*1000/60);step++;
   const r=updateHUDMessage(state,{elapsedMilliseconds:elapsed});state=r.state;accumulator-=1000/60;
   if(r.expired){element.textContent='';clear();return;}
  }
  element.style.opacity=String(reducedMotion()?1:Math.max(0,state.transparency));
  frame=requestFrame(tick);
 }
 return{show(message){if(destroyed)return;stop();state=createHUDMessage(String(message??''));element.textContent=state.message;element.style.opacity='1';frame=requestFrame(tick);},clear,destroy(){if(destroyed)return;destroyed=true;clear();}};
}
