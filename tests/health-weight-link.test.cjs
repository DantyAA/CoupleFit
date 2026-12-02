const {test}=require('node:test');const assert=require('node:assert/strict');
const modulePromise=import('../game/health-weight-link.mjs');
function memory(){const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)};}
test('weight links require explicit, distinct identities and preserve invalid data',async()=>{
 const {createWeightLinks,WEIGHT_LINKS_KEY}=await modulePromise,storage=memory(),repo=createWeightLinks({storage});
 assert.deepEqual(repo.load(),{schemaVersion:1,self:'manual',partner:'manual'});
 repo.set('self','male');assert.throws(()=>repo.set('partner','male'),/另一位/);
 assert.deepEqual(repo.set('partner','female'),{schemaVersion:1,self:'male',partner:'female'});
 repo.set('self','manual');assert.equal(repo.load().partner,'female');
 for(const raw of ['{broken','{"schemaVersion":2}',JSON.stringify({schemaVersion:1,self:'male',partner:'male'})]){
  storage.setItem(WEIGHT_LINKS_KEY,raw);assert.throws(()=>repo.load());assert.throws(()=>repo.set('self','manual'));assert.equal(storage.getItem(WEIGHT_LINKS_KEY),raw);
 }
});
