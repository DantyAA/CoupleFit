const {test}=require('node:test');const assert=require('node:assert/strict');
const memory=()=>{const data=new Map();return {data,getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)}};
test('requires explicit opt-in and reads only the local adopted cat',async()=>{
 const {createLocalHealthCatView,LOCAL_HEALTH_CAT_LINK_KEY,LOCAL_HEALTH_PET_KEY}=await import('../game/local-health-cat.mjs');
 const storage=memory(),view=createLocalHealthCatView({storage});assert.deepEqual(view.read(),{enabled:false,profile:null});assert.throws(()=>view.setEnabled(true),{code:'MISSING_CAT'});
 const original=JSON.stringify({active:'1f430',owned:{'1f430':{name:'兔子',xp:70},'1f431':{name:'小雪',xp:65}},coins:123});storage.setItem(LOCAL_HEALTH_PET_KEY,original);
 assert.deepEqual(view.setEnabled(true),{enabled:true,profile:{name:'小雪',xp:65,level:3}});assert.equal(storage.getItem(LOCAL_HEALTH_PET_KEY),original);
 assert.deepEqual(JSON.parse(storage.getItem(LOCAL_HEALTH_CAT_LINK_KEY)),{schemaVersion:1,enabled:true});
 const next=JSON.parse(original);next.owned['1f431'].xp=95;storage.setItem(LOCAL_HEALTH_PET_KEY,JSON.stringify(next));assert.equal(view.read().profile.level,4);
 view.setEnabled(false);assert.equal(view.read().enabled,false);assert.equal(storage.getItem(LOCAL_HEALTH_PET_KEY),JSON.stringify(next));
});
test('hidden growth never reads the diary until the player opts in',async()=>{
 const {createLocalHealthCatView,LOCAL_HEALTH_CAT_LINK_KEY,LOCAL_HEALTH_PET_KEY}=await import('../game/local-health-cat.mjs');
 const storage=memory(),read=storage.getItem;
 let diaryReads=0;
 storage.getItem=key=>{if(key===LOCAL_HEALTH_PET_KEY)diaryReads++;return read(key)};
 const view=createLocalHealthCatView({storage});
 storage.setItem(LOCAL_HEALTH_PET_KEY,'{bad');
 assert.deepEqual(view.read(),{enabled:false,profile:null});
 view.setEnabled(false);
 assert.deepEqual(view.read(),{enabled:false,profile:null});
 assert.equal(diaryReads,0);
 assert.throws(()=>view.setEnabled(true),{code:'INVALID_SOURCE'});
 assert.equal(diaryReads,1);
 assert.equal(read(LOCAL_HEALTH_CAT_LINK_KEY),'{"schemaVersion":1,"enabled":false}');
 assert.equal(read(LOCAL_HEALTH_PET_KEY),'{bad');
});
test('malformed or unreadable data cannot overwrite either save',async()=>{
 const {createLocalHealthCatView,LOCAL_HEALTH_CAT_LINK_KEY,LOCAL_HEALTH_PET_KEY}=await import('../game/local-health-cat.mjs');
 const storage=memory(),view=createLocalHealthCatView({storage});storage.setItem(LOCAL_HEALTH_CAT_LINK_KEY,'{bad');storage.setItem(LOCAL_HEALTH_PET_KEY,'{bad');
 assert.throws(()=>view.setEnabled(false),{code:'INVALID_LINK'});assert.equal(storage.getItem(LOCAL_HEALTH_CAT_LINK_KEY),'{bad');assert.equal(storage.getItem(LOCAL_HEALTH_PET_KEY),'{bad');
 storage.setItem(LOCAL_HEALTH_CAT_LINK_KEY,JSON.stringify({schemaVersion:1,enabled:false}));assert.throws(()=>view.setEnabled(true),{code:'INVALID_SOURCE'});
 storage.setItem(LOCAL_HEALTH_PET_KEY,JSON.stringify({owned:{'1f431':{name:'猫',xp:-1}}}));assert.throws(()=>view.setEnabled(true),{code:'INVALID_SOURCE'});
});
test('disabling remains possible when the source becomes corrupt',async()=>{
 const {createLocalHealthCatView,LOCAL_HEALTH_CAT_LINK_KEY,LOCAL_HEALTH_PET_KEY}=await import('../game/local-health-cat.mjs');
 const storage=memory(),view=createLocalHealthCatView({storage});
 storage.setItem(LOCAL_HEALTH_CAT_LINK_KEY,JSON.stringify({schemaVersion:1,enabled:true}));storage.setItem(LOCAL_HEALTH_PET_KEY,'{bad');
 assert.throws(()=>view.read(),{code:'INVALID_SOURCE'});assert.equal(view.readEnabled(),true);
 assert.deepEqual(view.setEnabled(false),{enabled:false,profile:null});assert.equal(view.readEnabled(),false);assert.equal(storage.getItem(LOCAL_HEALTH_PET_KEY),'{bad');
});
