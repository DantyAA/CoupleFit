const {test}=require('node:test');const assert=require('node:assert/strict');
const modules=Promise.all([import('../game/ported/farming/season.mjs'),import('../game/ported/farming/crop-data.mjs'),import('../game/ported/farming/crop-growth.mjs'),import('../game/ported/farming/current-crop-adapter.mjs')]);
test('season enum preserves original indices and existing autumn save representation',async()=>{
 const [s]=await modules;assert.deepEqual(Object.values(s.Season),[0,1,2,3]);assert.equal(s.seasonName(s.Season.Fall),'autumn');assert.equal(s.seasonName('Fall'),'autumn');assert.equal(s.seasonName('autumn'),'autumn');for(const v of [-1,4,1.5,null,'fall','__proto__'])assert.throws(()=>s.seasonName(v),TypeError);
});
test('crop metadata adapts defaults, clones mutable source data, and keeps our registered textures',async()=>{
 const [,d,,adapter]=await modules;const input={Seasons:[0,'Fall'],DaysInPhase:[1,0,2],HarvestItemId:'produce',Texture:'our-crop',CustomFields:{note:'local'}};const next=d.normalizeCropData(input);
 assert.equal(next.NeedsWatering,true);assert.equal(next.RegrowDays,-1);assert.equal(next.HarvestMethod,d.HarvestMethod.Grab);assert.deepEqual(next.Seasons,['spring','autumn']);assert.deepEqual(next.DaysInPhase,[1,0,2]);assert.equal(next.HarvestMinStack,1);assert.equal(next.HarvestMaxQuality,null);
 input.DaysInPhase[0]=7;input.CustomFields.note='mutated';assert.equal(next.DaysInPhase[0],1);assert.equal(next.CustomFields.note,'local');assert(Object.isFrozen(next));assert(Object.isFrozen(next.CustomFields));assert.equal(d.customTextureName(next,'other'),'our-crop');assert.equal(d.customTextureName(next,'our-crop'),null);assert.equal(d.customTextureName({Texture:'  '},'default'),null);
 for(const id of ['carrot','strawberry','pumpkin'])assert.equal(adapter.currentCropData(id).Texture,id);assert.equal(adapter.currentCropData('strawberry').RegrowDays,1);assert.throws(()=>adapter.currentCropData('constructor'),TypeError);
});
test('malformed source metadata fails without evaluating source conditions or rewriting data',async()=>{
 const [,d]=await modules;for(const input of [{ExtraHarvestChance:1},{DaysInPhase:[-1]},{DaysInPhase:[Number.MAX_SAFE_INTEGER,1]},{HarvestMethod:8},{RegrowDays:-2},{NeedsWatering:'yes'},{HarvestMinStack:2,HarvestMaxStack:1},{CustomFields:{x:1}},{unknown:1},{PlantableLocationRules:[{Id:'r',Result:1},{Id:'r',Result:2}]}])assert.throws(()=>d.normalizeCropData(input),TypeError);
 const rule={Id:'our.rule',Condition:'not executable JS',PlantedIn:d.PlantableRuleContext.GardenPot,Result:d.PlantableResult.Allow};assert.equal(d.plantableRuleApplies(rule,false),false);assert.equal(d.plantableRuleApplies(rule,true),true);
 assert.deepEqual(d.resolvePlantableRules([rule],{isGardenPot:true,conditions:{},defaultAllowed:true}),{allowed:false,unresolved:'not executable JS'});
 assert.deepEqual(d.resolvePlantableRules([rule],{isGardenPot:true,conditions:{'not executable JS':true},defaultAllowed:false}),{allowed:true,message:null});
 assert.deepEqual(d.resolvePlantableRules([{Id:'deny',Result:2,DeniedMessage:'blocked'}],{isGardenPot:false,conditions:{},defaultAllowed:true}),{allowed:false,message:'blocked'});
 assert.deepEqual(d.resolvePlantableRules([{Id:'default',DeniedMessage:'normal restriction'}],{isGardenPot:false,conditions:{},defaultAllowed:false}),{allowed:false,message:'normal restriction'});
 assert.deepEqual(d.resolvePlantableRules([{Id:'first',Result:1},{Id:'second',Result:2}],{isGardenPot:false,conditions:{},defaultAllowed:false}),{allowed:true,message:null});
});
test('phase boundaries, zero-length stages and delayed growth are deterministic',async()=>{
 const [,,g]=await modules;assert.deepEqual(g.cropGrowthStage([1,0,2],0),{phase:0,dayOfPhase:0,ready:false,totalDays:3});assert.deepEqual(g.cropGrowthStage([1,0,2],1),{phase:2,dayOfPhase:0,ready:false,totalDays:3});assert.equal(g.cropGrowthStage([1,0,2],2).ready,false);assert.equal(g.cropGrowthStage([1,0,2],3).ready,true);assert.equal(g.cropGrowthStage([0],0).ready,true);
 assert.deepEqual(g.advanceCropProgress({completedDays:0,wateredToday:false},{requiredDays:3,rainTomorrow:true}),{completedDays:0,wateredToday:true});assert.deepEqual(g.advanceCropProgress({completedDays:0,wateredToday:false},{requiredDays:3,needsWatering:false}),{completedDays:1,wateredToday:false});
 for(const n of [-1,1.5,Infinity])assert.throws(()=>g.cropGrowthStage([1,2],n),TypeError);
});
test('live catalog adapter retains every existing crop transition across watering, rain and maturity',async()=>{
 const [,,g,adapter]=await modules;const {CROPS}=await import('../game/overworld-systems.mjs');
 for(const [id,old] of Object.entries(CROPS))for(let days=0;days<=old.waters;days++)for(const wateredToday of [false,true])for(const rainTomorrow of [false,true]){
  const data=adapter.currentCropData(id),actual=g.advanceCropProgress({completedDays:days,wateredToday},{requiredDays:old.waters,needsWatering:data.NeedsWatering,rainTomorrow});
  const expectedDays=wateredToday?Math.min(old.waters,days+1):days;
  assert.deepEqual(actual,{completedDays:expectedDays,wateredToday:rainTomorrow&&expectedDays<old.waters});assert.equal(g.cropGrowthStage(data.DaysInPhase,days).ready,days>=old.waters);assert.equal(data.HarvestMinStack,old.yield);assert.equal(data.HarvestMaxStack,old.yield);
 }
});
