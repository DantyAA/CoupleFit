const test=require('node:test'),assert=require('node:assert/strict');
test('a suspended overdue request is aborted on resume rather than replayed',async()=>{
 const {createBoundedFetch}=await import('../connection-recovery.mjs');let calls=0;const original=Date.now;let now=Date.parse('2026-12-07T02:00:00Z');Date.now=()=>now;
 try{const request=createBoundedFetch((_,options)=>{calls++;return new Promise((resolve,reject)=>options.signal.addEventListener('abort',()=>reject(options.signal.reason),{once:true}))},20000);const pending=request('/synthetic-read');now+=16*60000;request.abortOverdue();await assert.rejects(pending,{name:'TimeoutError'});assert.equal(calls,1);}finally{Date.now=original;}
});
test('resume events share one recovery and can recover again after an error',async()=>{
 const {installForegroundRecovery}=await import('../connection-recovery.mjs');const target=new EventTarget(),doc=new EventTarget();doc.hidden=false;target.navigator={onLine:true};let calls=0,errors=0,release;const original=Date.now;let now=Date.parse('2026-12-07T02:00:00Z');Date.now=()=>now;
 try{const handle=installForegroundRecovery({target,doc,recover:()=>{calls++;return new Promise((resolve,reject)=>{release=reject})},onError:()=>errors++});target.dispatchEvent(new Event('online'));target.dispatchEvent(new Event('focus'));await Promise.resolve();assert.equal(calls,1);release(Error('synthetic outage'));await new Promise(resolve=>setImmediate(resolve));assert.equal(errors,1);now+=16*60000;doc.dispatchEvent(new Event('visibilitychange'));await Promise.resolve();assert.equal(calls,2);handle.close();release(Error('synthetic outage'));await new Promise(resolve=>setImmediate(resolve));}finally{Date.now=original;}
});
