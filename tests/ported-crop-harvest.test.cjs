const {test}=require('node:test'),assert=require('node:assert/strict');
const modules=Promise.all([import('../game/ported/farming/crop-harvest.mjs'),import('../game/ported/farming/crop-data.mjs'),import('../game/ported/farming/current-crop-adapter.mjs'),import('../game/farm-calendar-store.mjs')]);
function stream(values){let i=0;const rng=()=>{assert(i<values.length,'unexpected random draw');return values[i++]};rng.draws=()=>i;return rng;}
test('quality rolls use source branch order and fertilizer guarantees without changing quantity',async()=>{
 const [h]=await modules;
 for(const [ctx,values,expected,draws] of [[{},[.001],2,1],[{},[.5,.001],1,2],[{},[.5,.5],0,2],[{fertilizerLevel:3},[0],4,1],[{fertilizerLevel:3},[.99,.99,.99],1,3]]){
  const rng=stream(values);assert.equal(h.cropHarvestQuality({}, {...ctx,rng}),expected);assert.equal(rng.draws(),draws);
 }
 assert.equal(h.cropHarvestQuality({HarvestMinQuality:2},{rng:stream([.8,.8])}),2);
 assert.equal(h.cropHarvestQuality({HarvestMaxQuality:1},{rng:stream([0])}),1);
});
test('stack ranges, farming-level increments and geometric extras consume only explicit injected random values',async()=>{
 const [h]=await modules;assert.equal(h.cropHarvestQuantity({HarvestMinStack:3,HarvestMaxStack:3}),3);
 assert.equal(h.cropHarvestQuantity({HarvestMinStack:2,HarvestMaxStack:4},{rng:stream([0])}),2);
 assert.equal(h.cropHarvestQuantity({HarvestMinStack:2,HarvestMaxStack:4},{rng:stream([.999])}),4);
 assert.equal(h.cropHarvestQuantity({HarvestMaxIncreasePerFarmingLevel:.5},{farmingLevel:4,rng:stream([.99])}),3);
 const rng=stream([.1,.1,.9]);assert.equal(h.cropHarvestQuantity({ExtraHarvestChance:.5},{rng}),3);assert.equal(rng.draws(),3);
});
test('broken random streams and unsafe counts fail before any caller state can be committed',async()=>{
 const [h]=await modules;for(const v of [-.1,1,NaN,Infinity])assert.throws(()=>h.cropHarvestQuality({},{rng:()=>v}),TypeError);
 assert.throws(()=>h.cropHarvestQuantity({HarvestMaxStack:2}),TypeError);
 assert.throws(()=>h.cropHarvestQuantity({ExtraHarvestChance:.9},{rng:()=>0}),RangeError);
 assert.throws(()=>h.cropHarvestQuantity({HarvestMaxIncreasePerFarmingLevel:2},{farmingLevel:Number.MAX_SAFE_INTEGER,rng:()=>.5}),TypeError);
});
test('regrowth keeps roots, honors zero and refuses an unrepresentable old-save countdown',async()=>{
 const [h]=await modules;assert.deepEqual(h.cropRegrowth({RegrowDays:-1},3),{retain:false,completedDays:null,wateredToday:false});assert.equal(h.cropRegrowth({RegrowDays:0},3).retain,false);
 assert.deepEqual(h.cropRegrowth({RegrowDays:2},3,{rainToday:true}),{retain:true,completedDays:1,wateredToday:true});assert.throws(()=>h.cropRegrowth({RegrowDays:4},3),RangeError);
});
test('hand and scythe methods require the corresponding host interaction',async()=>{
 const [h,d]=await modules;assert.equal(h.cropHarvestMethodAllowed({}),true);assert.equal(h.cropHarvestMethodAllowed({},{usingScythe:true}),false);assert.equal(h.cropHarvestMethodAllowed({HarvestMethod:d.HarvestMethod.Scythe}),false);assert.equal(h.cropHarvestMethodAllowed({HarvestMethod:d.HarvestMethod.Scythe},{usingScythe:true}),true);assert.equal(h.cropHarvestMethodAllowed({},{forcedScythe:true}),true);
});
test('existing live crop yields preserve seasonal bonuses and independent fresh adapter data',async()=>{
 const [h,,a,f]=await modules;const {CROPS}=await import('../game/overworld-systems.mjs');
 for(const [id,old] of Object.entries(CROPS))for(const season of ['spring','summer','autumn','winter'])assert.equal(f.harvestYield(id,season),old.yield+(old.bonusSeasons.includes(season)?1:0));
 assert.equal(h.cropRegrowth(a.currentCropData('strawberry'),2).completedDays,1);assert.throws(()=>f.harvestYield('constructor','spring'),TypeError);assert.throws(()=>f.harvestYield('carrot','Fall'),TypeError);
});
test('batch harvest overflow rolls back every result and later regrowing roots stay saved',async()=>{
 const [,,,f]=await modules;const data=new Map(),storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)},store=f.createFarmCalendarStore({storage});const state=store.load();state.plots.a={crop:'carrot',watered:2,wateredToday:false};state.plots.b={crop:'strawberry',watered:2,wateredToday:false};state.inventory.strawberry=Number.MAX_SAFE_INTEGER;storage.setItem(f.FARM_CALENDAR_SAVE_KEY,JSON.stringify(state));const raw=storage.getItem(f.FARM_CALENDAR_SAVE_KEY);
 assert.throws(()=>store.commit({type:'harvestPlots',plotIds:['a','b']},{expectedRevision:state.revision}),{code:'INVENTORY_LIMIT'});assert.equal(storage.getItem(f.FARM_CALENDAR_SAVE_KEY),raw);
 state.inventory.strawberry=0;storage.setItem(f.FARM_CALENDAR_SAVE_KEY,JSON.stringify(state));const next=store.commit({type:'harvestPlots',plotIds:['a','b']},{expectedRevision:state.revision});assert.equal(next.inventory.carrot,3);assert.equal(next.inventory.strawberry,3);assert.equal(next.plots.a,undefined);assert.deepEqual(next.plots.b,{crop:'strawberry',watered:1,wateredToday:false});assert.deepEqual(store.load(),next);
});
