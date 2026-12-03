const test = require('node:test');
const assert = require('node:assert/strict');
const mod = import('../game/ported/terrain/resource-clump.mjs');
const make = (m,id=672,extra={}) => m.createResourceClump({parentSheetIndex:id,width:2,height:2,tile:{x:4,y:7},...extra});
const tool = (type='pickaxe',level=2,swingTicker=1,extra={}) => ({type,level,swingTicker,ownerId:'synthetic-player',...extra});
const context = extra => ({rng:()=>.9,seededRng:()=>.9,meteoriteRng:()=>.9,resolveItem:(id,count)=>({id,count}),...extra});
const counts = r => Object.fromEntries(r.drops.map(d=>[d.itemId,d.count]));

test('default health covers all source groups and rejects unsupported host instances',async()=>{
 const m=await mod;
 for(const [id,h]of [[600,10],[602,20],[622,20],[672,10],[148,20],[752,8],[754,8],[756,8],[758,8],[44,1],[46,1]])assert.equal(make(m,id).health,h);
 assert.equal(m.resourceClumpDefaultHealth(12345),1);
 assert.throws(()=>make(m,12345),TypeError);
 assert.throws(()=>make(m,672,{width:0}),TypeError);
 assert.throws(()=>make(m,672,{health:Infinity}),TypeError);
});

test('left/top-inclusive footprint scales consistently and derived records work',async()=>{
 const m=await mod,s=make(m);
 assert.deepEqual(m.resourceClumpBoundingBox(s),{x:256,y:448,width:128,height:128});
 assert.deepEqual(m.resourceClumpBoundingBox(s,{tileSize:48}),{x:192,y:336,width:96,height:96});
 for(const [x,y,v]of [[4,7,true],[5,8,true],[6,7,false],[4,9,false],[3,8,false]])assert.equal(m.resourceClumpOccupiesTile(s,x,y),v);
 assert.deepEqual(m.resourceClumpBoundingBox({kind:'giant-crop',tile:{x:1,y:2},width:3,height:3}),{x:64,y:128,width:192,height:192});
 assert.equal(m.resourceClumpIsPassable(),false);
});

test('tool gates, damage and wrong-tool swing de-duplication match source order',async()=>{
 const m=await mod;
 for(const [id,type,minimum]of [[600,'axe',1],[602,'axe',2],[622,'pickaxe',3],[148,'pickaxe',3],[672,'pickaxe',2],[752,'pickaxe',0],[754,'pickaxe',0],[756,'pickaxe',0],[758,'pickaxe',0]]){
  const s=make(m,id),wrong=m.performResourceClumpToolAction(s,tool(type==='axe'?'hoe':'axe',3),context());
  assert.equal(wrong.reason,'wrong-tool');assert.equal(wrong.state.health,s.health);assert.equal(wrong.state.shakeTimer,0);assert.equal(wrong.state.lastToolHitTicker,1);
  assert.equal(m.performResourceClumpToolAction(wrong.state,tool(type,minimum),context()).reason,'duplicate-swing');
  if(minimum){const weak=m.performResourceClumpToolAction(s,tool(type,minimum-1),context());assert.equal(weak.reason,'tool-level');assert.equal(weak.state.health,s.health);assert(weak.effects.some(e=>e.type==='player-jitter'));}
  const hit=m.performResourceClumpToolAction(s,tool(type,minimum),context());
  assert.equal(hit.state.health,s.health-Math.max(1,(minimum+1)*.75));assert.equal(hit.state.shakeTimer,100);assert.equal(hit.removed,false);assert.deepEqual(hit.drops,[]);
 }
});

test('null and initial zero swing are ignored without state mutation',async()=>{
 const m=await mod,s=make(m),before=structuredClone(s);
 assert.equal(m.performResourceClumpToolAction(s,null).reason,'no-tool');
 assert.equal(m.performResourceClumpToolAction(s,tool('pickaxe',2,0)).reason,'duplicate-swing');assert.deepEqual(s,before);
});

test('multi-hit stone grants real drop plan only on last hit and cannot repeat',async()=>{
 const m=await mod;let s=make(m);const original=structuredClone(s);
 for(let tick=1;tick<=5;tick++){
  const r=m.performResourceClumpToolAction(s,tool('pickaxe',2,tick),context());
  assert.equal(r.removed,tick===5);assert.deepEqual(counts(r),tick===5?{'(O)390':15}:{});s=r.state;
 }
 assert.equal(s.health,-1.25);assert.equal(s.destroyed,true);assert.deepEqual(original,make(m));
 const retry=m.performResourceClumpToolAction(s,tool('pickaxe',2,6),context());assert.equal(retry.reason,'already-destroyed');assert.deepEqual(retry.drops,[]);
 assert.equal(m.destroyResourceClump(s,tool(),context()).removed,false);
});

test('all rock variants produce source stone counts and cosmetic colors',async()=>{
 const m=await mod;
 for(const id of [148,672,752,754,756,758]){
  const r=m.destroyResourceClump(make(m,id),tool(),context());assert.equal(r.removed,true);assert.equal(counts(r)['(O)390'],id===672?15:10);
  const color=r.effects.find(e=>e.type==='stone-break').color;
  assert.deepEqual(color,id===752?[188,119,98]:id===754?[168,120,95]:id===756||id===758?[67,189,238]:[255,255,255]);
 }
});

test('wood variants preserve profession, experience, seeds and optional task drops',async()=>{
 const m=await mod;
 for(const [id,amount]of [[600,3],[602,10]]){
  const r=m.destroyResourceClump(make(m,id),tool('axe',2,1,{professions:[12]}),context({seededRng:()=>.01,rng:()=>.25,qiBeanRule:true}));
  assert.deepEqual(counts(r),{'(O)709':amount,'(O)292':1,'(O)890':1});assert.equal(r.experience[0].amount,25);assert.equal(r.stats[0].key,'StumpsChopped');
 }
 const remote=m.destroyResourceClump(make(m,600),tool('axe'),context({isLocalPlayer:false}));assert.deepEqual(remote.stats,[]);assert.equal(counts(remote)['(O)709'],2);
 assert.equal(m.destroyResourceClump(make(m,600),null,context()).reason,'tool-required');
});

test('shaving can yield hardwood on a nonfatal hit without main destruction drop',async()=>{
 const m=await mod,s=make(m,602);
 const r=m.performResourceClumpToolAction(s,tool('axe',2,1,{shaving:true}),context({rng:()=>0}));
 assert.equal(r.removed,false);assert.deepEqual(counts(r),{'(O)709':1});assert.equal(r.state.health,17.75);assert.equal(s.health,20);
});

test('meteorite plans three guaranteed stacks and seeded 25 percent extra',async()=>{
 const m=await mod;
 for(const multiplayer of [false,true]){
  const r=m.destroyResourceClump(make(m,622),tool('pickaxe',3),context({multiplayer,meteoriteRng:()=>.249}));
  assert.deepEqual(counts(r),{'(O)386':10,'(O)390':8,'(O)749':2,'(O)74':1});assert.equal(r.effects.find(e=>e.type==='meteorite-break').cells.length,4);
 }
 assert.equal(counts(m.destroyResourceClump(make(m,622),tool(),context({meteoriteRng:()=>.25})))['(O)74'],undefined);
});

test('moss blocks accept non-axe tools and direct null-tool destruction',async()=>{
 const m=await mod;
 for(const id of [44,46]){
  const rolls=[.99,0,.049];
  const r=m.performResourceClumpToolAction(make(m,id),tool('wateringCan',0),context({seededRng:()=>rolls.shift()}));
  assert.equal(r.removed,true);assert.deepEqual(counts(r),{'(O)Moss':3,'(O)771':2,'(O)MossySeed':1});assert.equal(r.experience[0].amount,15);assert.equal(r.state.shakeTimer,500);
  const direct=m.destroyResourceClump(make(m,id),null,context());assert.equal(direct.removed,true);assert.deepEqual(direct.experience,[]);
 }
 const partial=m.performResourceClumpToolAction(make(m,44,{health:3}),tool('other',0),context());assert.equal(partial.state.shakeTimer,100);
});

test('secret note decision precedes main drop and resolver failures do not mutate input',async()=>{
 const m=await mod,s=make(m,672,{health:1}),before=structuredClone(s);
 const r=m.performResourceClumpToolAction(s,tool(),context({secretNotesUnlocked:true,rng:()=>.049,createSecretNote:()=>({id:'synthetic-note'})}));
 assert.equal(r.drops[0].item.id,'synthetic-note');assert.equal(r.drops[1].itemId,'(O)390');
 assert.throws(()=>m.performResourceClumpToolAction(s,tool(),context({resolveItem:()=>null})),/Unresolved/);assert.deepEqual(s,before);
 assert.throws(()=>m.performResourceClumpToolAction(s,tool(),{resolveItem:()=>{throw Error('capacity');}}),/capacity/);assert.deepEqual(s,before);
});

test('tick preserves source stop-on-next-tick order and finite drawing geometry',async()=>{
 const m=await mod,s={...make(m),shakeTimer:100};
 const one=m.tickResourceClump(s,150);assert.equal(one.shakeTimer,-50);assert.equal(one.needsUpdate,true);
 const two=m.tickResourceClump(one,0);assert.equal(two.needsUpdate,false);assert.equal(s.shakeTimer,100);
 assert.equal(m.resourceClumpDrawState(two).offsetX,0);assert(Number.isFinite(m.resourceClumpDrawState(s).offsetX));
 assert.equal(m.resourceClumpTexture(s),'objectSpriteSheet');assert.equal(m.resourceClumpTexture({...s,textureName:'couplefit/rocks'}),'couplefit/rocks');
});

test('only source three resource descriptions handle a new right click',async()=>{
 const m=await mod;
 for(const id of [600,602,622,672,148,752,44]){
  assert.equal(m.resourceClumpUseAction(make(m,id)).handled,false);
  assert.equal(m.resourceClumpUseAction(make(m,id),{justRightClicked:true}).handled,[602,622,672].includes(id));
 }
});

test('invalid injected randomness or missing registry aborts without partial mutation',async()=>{
 const m=await mod,s=make(m,600,{health:1}),before=structuredClone(s);
 for(const value of [-1,1,NaN,Infinity])assert.throws(()=>m.performResourceClumpToolAction(s,tool('axe',1),context({seededRng:()=>value})),/random/);
 assert.throws(()=>m.destroyResourceClump(make(m,622),tool(),context({meteoriteRng:null})),/provider/);
 assert.throws(()=>m.destroyResourceClump(make(m),tool(),{}),/resolver/);
 assert.deepEqual(s,before);
});
