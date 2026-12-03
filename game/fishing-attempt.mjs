import {createFishingSession} from './ported/fishing/reel-session.mjs';
/** Bind one UI session to one persisted cast. No inventory or storage writes.
 * Wall time is sampled only once; interaction uses the host monotonic clock. */
export function createFishingAttempt({snapshot,wallNow,now}={}){
 const p=snapshot?.pending;
 if(!p||(!Number.isSafeInteger(snapshot.revision)||snapshot.revision<0)||!Number.isSafeInteger(p.castAt)||!Number.isSafeInteger(p.readyAt)||p.readyAt<p.castAt||typeof p.fish!=='string'||!Number.isFinite(wallNow)||!Number.isFinite(now)||now<0)throw new TypeError('A valid persisted cast is required');
 const binding={revision:snapshot.revision,...p},session=createFishingSession({biteDelayMs:Math.max(0,p.readyAt-wallNow),fish:p.fish});
 let invalidated=false,claimed=false;
 session.dispatch({type:'cast',now});
 const matches=current=>Boolean(current?.revision===binding.revision&&current.pending&&['fish','castAt','readyAt'].every(key=>current.pending[key]===binding[key]));
 return Object.freeze({
  state:()=>invalidated?Object.freeze({...session.state(),phase:'cancelled',reason:'interrupted'}):session.state(),matches,
  dispatch(command){if(invalidated||claimed)return session.state();return session.dispatch(command);},
  canClaim(current){return !invalidated&&!claimed&&matches(current)&&session.state().phase==='caught';},
  markClaimed(){if(invalidated||claimed||session.state().phase!=='caught')throw Error('This fishing attempt cannot be claimed');claimed=true;},
  invalidate(){invalidated=true;}
 });
}
