const {test} = require('node:test');
const assert = require('node:assert/strict');
const modulePromise=import('../game/legacy-soil.mjs');
function storage(initial=null) {
 let value=initial;
 return {getItem(){return value},setItem(key,v){value=v}, get raw(){return value}};
}
const code = expected => e => e.code===expected;
test('legacy plots and bounded canonical tiles are preserved idempotently', async()=>{
 const {createLegacySoilStore,isLegacySoilPlotId}=await modulePromise, s=storage(), store=createLegacySoilStore({storage:s});
 const {PLANNED_FARM_BOUNDS}=await import('../game/world-expansion.mjs');
 const {FARM_CELL}=await import('../game/farm-grid.mjs');
 const lastColumn=Math.ceil(PLANNED_FARM_BOUNDS.width/FARM_CELL)-1,lastRow=Math.ceil(PLANNED_FARM_BOUNDS.height/FARM_CELL)-1;
 for(const id of ['field-1','field-12','tile-0-0','tile-49-36',`tile-${lastColumn}-${lastRow}`]) assert.equal(isLegacySoilPlotId(id),true,id);
 for(const id of ['field-0','field-13','field-01',`tile-${lastColumn+1}-0`,`tile-0-${lastRow+1}`,'tile-01-1','tile--1-0','__proto__',null]) assert.equal(isLegacySoilPlotId(id),false,String(id));
 let state=store.preserve('field-1',{expectedRevision:0}); assert.deepEqual(state,{schemaVersion:1,revision:1,plots:['field-1']});
 const raw=s.raw; state=store.preserve('field-1',{expectedRevision:1}); assert.equal(s.raw,raw); assert.equal(state.revision,1);
 assert.throws(()=>store.preserve('field-1',{expectedRevision:0}),code('REVISION_CONFLICT'));
 state.plots.push('field-2'); assert.deepEqual(store.load().plots,['field-1']);
 assert.throws(()=>store.preserve('field-13'),code('INVALID_PLOT'));
 assert.deepEqual(store.preserve('tile-0-0',{expectedRevision:1}).plots,['field-1','tile-0-0']);
});
test('occupied soil cannot be reclaimed; empty soil can be returned to grass',async()=>{
 const {createLegacySoilStore}=await modulePromise, s=storage(), store=createLegacySoilStore({storage:s});
 store.preserve('field-12'); const raw=s.raw;
 assert.throws(()=>store.reclaim('field-12',{expectedRevision:1,occupiedPlotIds:['field-12']}),code('PLOT_OCCUPIED'));
 for(const occupiedPlotIds of [null,['field-1','field-1'],new Array(1),['__proto__']])
  assert.throws(()=>store.reclaim('field-12',{occupiedPlotIds}),code('INVALID_OCCUPANCY'));
 assert.throws(()=>store.reclaim('field-12',{expectedRevision:0,occupiedPlotIds:[]}),code('REVISION_CONFLICT'));
 assert.equal(s.raw,raw);
 assert.deepEqual(store.reclaim('field-12',{expectedRevision:1,occupiedPlotIds:['another_legacy']}),{schemaVersion:1,revision:2,plots:[]});
 assert.throws(()=>store.reclaim('field-12',{occupiedPlotIds:[]}),code('NOT_TILLED'));
});
test('corrupt, unsupported, exhausted, and failing storage never get overwritten',async()=>{
 const {createLegacySoilStore}=await modulePromise;
 for(const [raw,expected] of [['{','CORRUPT_SAVE'],[JSON.stringify({schemaVersion:2,revision:0,plots:[]}),'UNSUPPORTED_SCHEMA'],[JSON.stringify({schemaVersion:1,revision:0,plots:['field-99']}),'CORRUPT_SAVE'],[JSON.stringify({schemaVersion:1,revision:Number.MAX_SAFE_INTEGER,plots:[]}),'REVISION_LIMIT']]) {
  const s=storage(raw),store=createLegacySoilStore({storage:s}); assert.throws(()=>store.preserve('field-1'),code(expected)); assert.equal(s.raw,raw);
 }
 const s=storage();s.setItem=()=>{throw Error('quota')};assert.throws(()=>createLegacySoilStore({storage:s}).preserve('field-1'),code('STORAGE_WRITE'));assert.equal(s.raw,null);
 assert.throws(()=>createLegacySoilStore({storage:{getItem(){throw Error('denied')},setItem(){}}}).load(),code('STORAGE_READ'));
});
test('observed concurrent writes abort instead of replacing the changed snapshot',async()=>{
 const {createLegacySoilStore}=await modulePromise;const original=JSON.stringify({schemaVersion:1,revision:0,plots:[]}), changed=JSON.stringify({schemaVersion:1,revision:1,plots:['field-2']});
 let reads=0, writes=0;const s={getItem(){return ++reads===1?original:changed},setItem(){writes++}};
 assert.throws(()=>createLegacySoilStore({storage:s}).preserve('field-1',{expectedRevision:0}),code('REVISION_CONFLICT'));assert.equal(writes,0);
});

// Expanded farm land is canonical history too. Never reintroduce the old
// 50-column / 37-row limit: doing so would make newly planted soil unreadable.
test('expanded east and south plots survive preservation, reload and independent reclaim',async()=>{
 const {createLegacySoilStore,isLegacySoilPlotId}=await modulePromise;
 const s=storage(),store=createLegacySoilStore({storage:s});
 const plots=['tile-50-0','tile-0-37','tile-74-49'];
 for(const plot of plots){
  assert.equal(isLegacySoilPlotId(plot),true,plot);
  store.preserve(plot);
 }
 const raw=s.raw,reloaded=createLegacySoilStore({storage:s});
 assert.deepEqual(reloaded.load().plots,plots);
 assert.equal(reloaded.preserve('tile-74-49',{expectedRevision:3}).revision,3);
 assert.equal(s.raw,raw,'duplicate preservation must not rewrite expanded soil');
 assert.throws(()=>reloaded.reclaim('tile-74-49',{expectedRevision:3,occupiedPlotIds:['tile-74-49']}),code('PLOT_OCCUPIED'));
 assert.equal(s.raw,raw,'occupied expanded plots must not be reclaimed');
 assert.deepEqual(reloaded.reclaim('tile-74-49',{expectedRevision:3,occupiedPlotIds:[]}).plots,plots.slice(0,2));
});

test('outside expanded bounds and noncanonical coordinates never load or write',async()=>{
 const {createLegacySoilStore,isLegacySoilPlotId}=await modulePromise;
 const invalid=['tile-75-0','tile-0-50','tile-75-50','tile-9999-9999','tile-074-49','tile-74-049','tile-74-49suffix','tile-74-49\n'];
 for(const plot of invalid){
  assert.equal(isLegacySoilPlotId(plot),false,JSON.stringify(plot));
  const s=storage(),store=createLegacySoilStore({storage:s});store.preserve('field-1');const before=s.raw;
  assert.throws(()=>store.preserve(plot),code('INVALID_PLOT'));
  assert.throws(()=>store.reclaim(plot,{occupiedPlotIds:[]}),code('INVALID_PLOT'));
  assert.equal(s.raw,before,'invalid coordinates must not change existing soil');
  const corrupt=JSON.stringify({schemaVersion:1,revision:2,plots:['field-1',plot]});
  const unreadable=storage(corrupt),bad=createLegacySoilStore({storage:unreadable});
  assert.throws(()=>bad.load(),code('CORRUPT_SAVE'));
  assert.throws(()=>bad.preserve('field-2'),code('CORRUPT_SAVE'));
  assert.equal(unreadable.raw,corrupt,'invalid saves must not be repaired by data loss');
 }
});
