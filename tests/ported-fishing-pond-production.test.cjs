const {test} = require('node:test');
const assert = require('node:assert/strict');

let createFishPond, fishPondView, applyFishPondCommand, FISH, WORKSHOP_PRODUCTS;
let createPondProduction, advancePondProduction, applyPondProductionCommand;
test.before(async () => {
  ({createFishPond, fishPondView, applyFishPondCommand} = await import('../game/ported/fishing/pond-rules.mjs'));
  ({FISH} = await import('../game/fishing-store.mjs'));
  ({WORKSHOP_PRODUCTS} = await import('../game/life-workshop.mjs'));
  ({createPondProduction, advancePondProduction, applyPondProductionCommand} =
    await import('../game/ported/fishing/pond-production.mjs'));
});

const spring = day => ({year:1,season:'spring',day});
const winterEnd = {year:1,season:'winter',day:28};
const newYear = {year:2,season:'spring',day:1};
const pebble = {species:'silverMinnow',minAdults:2,itemId:'pebble_ornament',chance:0.5,minQuantity:2,maxQuantity:4};
const higher = {...pebble,minAdults:3,itemId:'woven_coaster',chance:1};

function stockPond() {
  const inventory = Object.fromEntries(Object.keys(FISH).map(fish => [fish, fish === 'silverMinnow' ? 2 : 0]));
  let current = {pond:createFishPond({id:'east-pond'}),inventory};
  for (let count=0;count<2;count++) {
    current = applyFishPondCommand(current,{type:'stock',fish:'silverMinnow'},
      {calendar:spring(1),expectedRevision:current.pond.revision});
  }
  return current.pond;
}

function context(pond, state, calendar) {
  const view = fishPondView(pond,{calendar});
  return {
    args:{state,pond:view,catalog:WORKSHOP_PRODUCTS},
    options:{calendar,expectedRevision:state.revision,expectedPondRevision:view.revision}
  };
}

test('eligible production uses actual adults and one stable draw per processed date', () => {
  const pond = stockPond();
  const state = createPondProduction({pondId:pond.id});
  const {args, options} = context(pond,state,spring(4));
  assert.equal(args.pond.readyFish,'silverMinnow');
  assert.equal(args.pond.adults,2);
  const calls = [];
  const rules = [higher, {...pebble,species:'goldenCarp',chance:1}, pebble];
  const rollForDay = (...key) => { calls.push(key); return 0.25; };
  const produced = advancePondProduction({...args,rules,rollForDay},options);
  assert.deepEqual(produced.pending,{itemId:'pebble_ornament',quantity:3,producedDay:3});
  assert.deepEqual(calls,[['east-pond',3]]);
  assert.equal(state.pending,null);

  const same = context(pond,produced,spring(4));
  assert.equal(advancePondProduction({...same.args,rules,rollForDay},same.options),produced);
  const yearsLater = context(pond,produced,newYear);
  const retained = advancePondProduction({...yearsLater.args,rules,rollForDay},yearsLater.options);
  assert.equal(retained.lastDay,112);
  assert.deepEqual(retained.pending,produced.pending);
  assert.deepEqual(calls,[['east-pond',3]]);
});

test('a miss is recorded without backlog, and no eligible adult threshold means no draw', () => {
  const pond = stockPond();
  const initial = createPondProduction({pondId:pond.id});
  const early = context(pond,initial,spring(4));
  const tooFewAdults = advancePondProduction({...early.args,rules:[higher]},early.options);
  assert.equal(tooFewAdults.lastDay,3);
  assert.equal(tooFewAdults.pending,null);

  const calls = [];
  const afterGap = context(pond,tooFewAdults,newYear);
  const miss = advancePondProduction({
    ...afterGap.args,rules:[pebble],
    rollForDay:(...key) => { calls.push(key); return 0.5; }
  },afterGap.options);
  assert.equal(miss.lastDay,112);
  assert.equal(miss.pending,null);
  assert.deepEqual(calls,[['east-pond',112]]);
  const replay = context(pond,miss,newYear);
  assert.equal(advancePondProduction({...replay.args,rules:[pebble]},replay.options),miss);
  assert.throws(() => advancePondProduction({...early.args,rules:[{...pebble,itemId:'unregistered'}]},early.options),
    {code:'UNKNOWN_ITEM'});
});

test('only an explicit capacity-checked collection may clear the slot and change inventory', () => {
  const pond = stockPond();
  const initial = context(pond,createPondProduction({pondId:pond.id}),spring(4));
  const produced = advancePondProduction({...initial.args,rules:[pebble],rollForDay:() => 0},initial.options);
  const {args, options} = context(pond,produced,winterEnd);
  const inventory = {pebble_ornament:1,woven_coaster:2};
  const input = {...args,inventory,inventoryRevision:7,canAdd:(id, quantity, snapshot) => snapshot[id] + quantity <= 3};
  const expected = {...options,expectedInventoryRevision:7};

  assert.equal(applyPondProductionCommand(input,{type:'cancel'},expected),null);
  assert.throws(() => applyPondProductionCommand(input,{type:'collect'},{...expected,expectedRevision:0}),
    {code:'REVISION_CONFLICT'});
  assert.throws(() => applyPondProductionCommand(input,{type:'collect'},{...expected,expectedInventoryRevision:6}),
    {code:'INVENTORY_REVISION_CONFLICT'});
  assert.throws(() => applyPondProductionCommand({...input,canAdd:() => false},{type:'collect'},expected),
    {code:'INVENTORY_LIMIT'});
  assert.throws(() => applyPondProductionCommand({...input,inventory:{pebble_ornament:Number.MAX_SAFE_INTEGER}},
    {type:'collect'},expected),{code:'INVENTORY_LIMIT'});
  assert.deepEqual(inventory,{pebble_ornament:1,woven_coaster:2});
  assert.deepEqual(produced.pending,{itemId:'pebble_ornament',quantity:2,producedDay:3});

  const collected = applyPondProductionCommand(input,{type:'collect'},expected);
  assert.deepEqual(collected.inventory,{pebble_ornament:3,woven_coaster:2});
  assert.equal(collected.state.pending,null);
  assert.equal(collected.state.lastDay,111);
  const alreadyProcessed = context(pond,collected.state,winterEnd);
  assert.equal(advancePondProduction({...alreadyProcessed.args,rules:[pebble]},alreadyProcessed.options),collected.state);
  assert.throws(() => applyPondProductionCommand({...input,...collected},{type:'collect'},expected),
    {code:'REVISION_CONFLICT'});
  const next = context(pond,collected.state,newYear);
  const producedNext = advancePondProduction({...next.args,rules:[pebble],rollForDay:() => 0},next.options);
  assert.equal(producedNext.pending.producedDay,112);
});
