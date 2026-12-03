const {test}=require('node:test'),assert=require('node:assert/strict');
const mods=Promise.all([import('../game/fishing-attempt.mjs'),import('../game/fishing-store.mjs')]);
function finish(attempt,now){attempt.dispatch({type:'tick',now});attempt.dispatch({type:'hook',now});for(let i=0;i<450&&attempt.state().phase==='reeling';i++){
 const s=attempt.state();if(s.tension>=.65&&s.reeling)attempt.dispatch({type:'reel-stop',now});else if(s.tension<=.24&&!s.reeling)attempt.dispatch({type:'reel-start',now});attempt.dispatch({type:'tick',now:now+=50});
 }assert.equal(attempt.state().phase,'caught');return now;}
const cast=()=>({revision:4,pending:{fish:'silverMinnow',castAt:100,readyAt:4500}});
test('binding uses the existing cast bite time and one monotonic session',async()=>{
 const [m]=await mods,s=cast(),a=m.createFishingAttempt({snapshot:s,wallNow:100,now:10});assert.equal(a.state().phase,'waiting');assert.equal(a.dispatch({type:'tick',now:4409}).phase,'waiting');assert.equal(a.dispatch({type:'tick',now:4410}).phase,'bite');assert.equal(a.canClaim(s),false);assert.equal(a.matches({...s,revision:5}),false);
 finish(a,4410);assert.equal(a.canClaim(s),true);for(const pending of [{...s.pending,fish:'goldenCarp'},{...s.pending,castAt:101},{...s.pending,readyAt:4501},null])assert.equal(a.canClaim({...s,pending}),false);
 a.markClaimed();assert.equal(a.canClaim(s),false);assert.throws(()=>a.markClaimed());
});
test('close, focus loss or cancel invalidate even a finished catch before it can be persisted',async()=>{
 const [m]=await mods,s=cast(),a=m.createFishingAttempt({snapshot:s,wallNow:4500,now:20});finish(a,20);assert(a.canClaim(s));a.invalidate();assert.equal(a.canClaim(s),false);assert.equal(a.state().phase,'cancelled');assert.throws(()=>a.markClaimed());a.dispatch({type:'reset',now:99999});assert.equal(a.canClaim(s),false);
});
test('only an explicitly completed bound attempt can credit a saved fish once, and failed storage is retryable',async()=>{
 const [m,f]=await mods,data=new Map();let failWrite=false;const storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>{if(failWrite)throw Error('quota');data.set(k,v)}};const store=f.createFishingStore({storage,random:()=>0}),s=store.commit({type:'cast'},{expectedRevision:0,now:100}),a=m.createFishingAttempt({snapshot:s,wallNow:100,now:0});const raw=data.get(f.FISHING_SAVE_KEY);
 assert.equal(a.canClaim(s),false);assert.equal(data.get(f.FISHING_SAVE_KEY),raw);finish(a,s.pending.readyAt-100);failWrite=true;
 assert.throws(()=>store.commit({type:'reel'},{expectedRevision:s.revision,now:s.pending.readyAt+5000}),{code:'STORAGE_WRITE'});assert(a.canClaim(store.load()));assert.equal(data.get(f.FISHING_SAVE_KEY),raw);
 failWrite=false;const next=store.commit({type:'reel'},{expectedRevision:s.revision,now:s.pending.readyAt+5000});a.markClaimed();assert.equal(next.inventory.silverMinnow,1);assert.equal(next.pending,null);assert.equal(a.canClaim(next),false);assert.throws(()=>store.commit({type:'reel'},{expectedRevision:s.revision,now:99999}),{code:'REVISION_CONFLICT'});
});
test('source delay override preserves default preview behavior and rejects invalid inputs',async()=>{
 const {createFishingSession}=await import('../game/ported/fishing/reel-session.mjs');for(const delay of [-1,NaN,Infinity])assert.throws(()=>createFishingSession({biteDelayMs:delay}),TypeError);
 const s=createFishingSession({biteDelayMs:4500,random:()=>{throw Error('do not reroll saved delay')}});s.dispatch({type:'cast',now:0});assert.equal(s.dispatch({type:'tick',now:4499}).phase,'waiting');assert.equal(s.dispatch({type:'tick',now:4500}).phase,'bite');
});
