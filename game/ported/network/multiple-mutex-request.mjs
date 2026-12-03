/** MultipleMutexRequest.cs native callback coordinator. These handles must be
 * backed by actual NetMutex providers; this module grants no authority itself. */
function fail(code){const e=new Error(code);e.code=code;throw e;}
export function createMultipleMutexRequest(mutexes,successCallback=null,failureCallback=null){
 // Both source overloads construct List<NetMutex>(mutexes): null is invalid at
 // construction, rather than fabricating an empty successful acquisition.
 if(!Array.isArray(mutexes))fail('MULTIPLE_MUTEX_LIST_REQUIRED');
 for(const mutex of mutexes)if(!mutex||!['isLocked','requestLock','releaseLock'].every(key=>typeof mutex[key]==='function'))fail('MULTIPLE_MUTEX_HANDLE_REQUIRED');
 for(const callback of [successCallback,failureCallback])if(callback!==null&&typeof callback!=='function')fail('MULTIPLE_MUTEX_CALLBACK_REQUIRED');
 let reportedCount=0,acquiredLocks=[],mutexList=[...mutexes];
 const request={requestMutexes,onLockAcquired,onLockFailed,finalize,releaseLocks,snapshot};
 function requestMutexes(){
  if(mutexList===null){failureCallback?.(request);return;}
  if(mutexList.length===0){successCallback?.(request);return;}
  for(const mutex of mutexList)if(mutex.isLocked()){failureCallback?.(request);return;}
  for(const mutex of mutexList)mutex.requestLock(()=>onLockAcquired(mutex),()=>onLockFailed(mutex));
 }
 function onLockAcquired(mutex){reportedCount++;acquiredLocks.push(mutex);if(reportedCount>=mutexList.length)finalize();}
 function onLockFailed(mutex){reportedCount++;if(reportedCount>=mutexList.length)finalize();}
 function finalize(){if(acquiredLocks.length<mutexList.length){releaseLocks();if(failureCallback===null)fail('MULTIPLE_MUTEX_FAILURE_CALLBACK_REQUIRED');failureCallback(request);}else{if(successCallback===null)fail('MULTIPLE_MUTEX_SUCCESS_CALLBACK_REQUIRED');successCallback(request);}}
 function releaseLocks(){for(const mutex of acquiredLocks)mutex.releaseLock();acquiredLocks=[];}
 function snapshot(){return{reportedCount,requestedCount:mutexList?.length??null,acquiredIndices:acquiredLocks.map(mutex=>mutexList.indexOf(mutex))};}
 requestMutexes();return request;
}
