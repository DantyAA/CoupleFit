/** NetMutex.cs provider protocol, NOT a network transport or multiplayer claim.
 * Owner reads/writes must use the host's actual replicated authority. Callbacks
 * are native closures and therefore stay outside JSON save state. */
export const NET_MUTEX_NO_OWNER='-1';
export const NET_MUTEX_FIELDS=Object.freeze({name:'NetMutex',owner:{interpolationWait:false},lockRequest:{interpolationWait:false}});
function fail(code){const e=new Error(code);e.code=code;throw e;}
function fn(value,key){if(typeof value!=='function')fail('NET_MUTEX_PROVIDER_REQUIRED:'+key);return value;}
/** NetLong values are canonical strings, avoiding JS unsafe integer truncation. */
export function netMutexPlayerId(value){if(typeof value==='number'&&!Number.isSafeInteger(value))fail('NET_MUTEX_INT64_REQUIRED');if(!['string','number','bigint'].includes(typeof value)||typeof value==='string'&&!/^-?(0|[1-9]\d*)$/.test(value))fail('NET_MUTEX_INT64_REQUIRED');let id;try{id=BigInt(value);}catch{fail('NET_MUTEX_INT64_REQUIRED');}if(id<-(1n<<63n)||id>=(1n<<63n))fail('NET_MUTEX_INT64_REQUIRED');return String(id);}
function callback(value){if(value!==null&&value!==undefined&&typeof value!=='function')fail('NET_MUTEX_CALLBACK_REQUIRED');return value??null;}
export function createNetMutex({transport,authority}={}){
 if(!transport||!authority)fail('NET_MUTEX_BOUND_PROVIDERS_REQUIRED');
 for(const key of ['getOwner','setOwner','markOwnerDirty','fireLockRequest','pollLockRequests'])fn(transport[key],key);
 for(const key of ['getLocalPlayerId','isMaster'])fn(authority[key],key);
 let prevOwner=NET_MUTEX_NO_OWNER,onLockAcquired=null,onLockFailed=null;
 const owner=()=>netMutexPlayerId(transport.getOwner()),local=()=>{const id=netMutexPlayerId(authority.getLocalPlayerId());if(id===NET_MUTEX_NO_OWNER)fail('NET_MUTEX_LOCAL_PLAYER_REQUIRED');return id;};
 const master=()=>{const value=authority.isMaster();if(typeof value!=='boolean')fail('NET_MUTEX_MASTER_RESULT_REQUIRED');return value;};
 function receiveLockRequest(playerId){const id=netMutexPlayerId(playerId);if(id===NET_MUTEX_NO_OWNER)fail('NET_MUTEX_REQUEST_PLAYER_REQUIRED');if(master()&&(owner()===NET_MUTEX_NO_OWNER||owner()===id)){transport.setOwner(id);transport.markOwnerDirty();}}
 function requestLock(acquired=null,failed=null){acquired=callback(acquired);failed=callback(failed);const id=local();if(owner()===id){acquired?.();return;}if(owner()!==NET_MUTEX_NO_OWNER){failed?.();return;}transport.fireLockRequest(id);onLockAcquired=acquired;onLockFailed=failed;}
 function releaseLock(){transport.setOwner(NET_MUTEX_NO_OWNER);onLockFailed=null;onLockAcquired=null;}
 function isLocked(){return owner()!==NET_MUTEX_NO_OWNER;}
 function isLockHeld(){return owner()===local();}
 function update(farmers){
  if(!Array.isArray(farmers))fail('NET_MUTEX_FARMERS_REQUIRED');
  // Transport Poll must synchronously drain the delivered queue into handler;
  // asynchronous delivery belongs to the transport before this frame's Poll.
  transport.pollLockRequests(receiveLockRequest);
  if(owner()!==prevOwner){
   if(owner()===local()&&onLockAcquired!==null)onLockAcquired();
   if(owner()!==local()&&onLockFailed!==null)onLockFailed();
   onLockAcquired=null;onLockFailed=null;prevOwner=owner();
  }
  if(master()&&owner()!==NET_MUTEX_NO_OWNER){
   const active=farmers.some(farmer=>{
    if(!farmer||!Object.hasOwn(farmer,'id')||!Object.hasOwn(farmer,'locationBeforeForcedEvent'))fail('NET_MUTEX_FARMER_PROJECTION_REQUIRED');
    return netMutexPlayerId(farmer.id)===owner()&&farmer.locationBeforeForcedEvent===null;
   });
   if(!active)releaseLock();
  }
 }
 function updateLocation(location){if(!location||!Array.isArray(location.farmers))fail('NET_MUTEX_LOCATION_FARMERS_REQUIRED');update(location.farmers);}
 function snapshot(){return{owner:owner(),prevOwner,pendingAcquired:onLockAcquired!==null,pendingFailed:onLockFailed!==null};}
 return{requestLock,releaseLock,isLocked,isLockHeld,update,updateLocation,snapshot};
}
