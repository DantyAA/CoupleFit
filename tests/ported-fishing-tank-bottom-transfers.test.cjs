const assert = require('node:assert/strict');
const test = require('node:test');

const transferModule = import('../game/ported/fishing/tank-bottom-transfers.mjs');
const slots = Object.freeze([
  Object.freeze({id:'left',category:'bottom'}),Object.freeze({id:'spare',category:'bottom'}),
  Object.freeze({id:'right',category:'decoration'})
]);
const capacity = Object.freeze({fish:3,bottom:1,decoration:1});
const catalog = Object.freeze({
  'test-critter':Object.freeze({category:'bottom'}),'test-decoration':Object.freeze({category:'decoration'}),
  'test-material':Object.freeze({category:'material'})
});
const keys = {homeId:'home',furnitureId:'tank'};
const tank = Object.freeze({...keys,revision:5,contents:Object.freeze([])});
const inventory = Object.freeze({'test-critter':2,'test-decoration':1,'test-material':7});
const start = Object.freeze({tank,slots,capacity,catalog,inventory,inventoryRevision:10,canAdd:() => true});
const expectation = state => ({...keys,expectedRevision:state.tank.revision,expectedInventoryRevision:state.inventoryRevision});
const putCritter = Object.freeze({type:'place',slotId:'left',itemId:'test-critter'});
const putDecoration = Object.freeze({type:'place',slotId:'right',itemId:'test-decoration'});

test('bottom and decoration moves propose one real unit and a revision increment for both sides', async () => {
  const {applyTankBottomTransfer} = await transferModule;
  const place = applyTankBottomTransfer(start,putCritter,expectation(start));
  assert.deepEqual(place.tank,{...keys,revision:6,contents:[{slotId:'left',itemId:'test-critter'}]});
  assert.deepEqual(place.inventory,{...inventory,'test-critter':1});
  assert.equal(place.inventoryRevision,11);
  const afterCritter = {...start,...place};
  const afterBoth = {...afterCritter,...applyTankBottomTransfer(afterCritter,putDecoration,expectation(afterCritter))};
  let inspected;
  const take = applyTankBottomTransfer({...afterBoth,canAdd(id,quantity,current) {
    inspected = {id,quantity,current};
    return Object.isFrozen(current);
  }},{type:'take',slotId:'left'},expectation(afterBoth));
  assert.deepEqual(inspected,{id:'test-critter',quantity:1,current:{...inventory,'test-critter':1,'test-decoration':0}});
  assert.deepEqual(take.tank,{...keys,revision:8,contents:[{slotId:'right',itemId:'test-decoration'}]});
  assert.deepEqual(take.inventory,{...inventory,'test-decoration':0});
  assert.equal(take.inventoryRevision,13);
  assert.equal(tank.contents.length,0);
  assert.equal(inventory['test-critter'],2);
});

test('wrong scope, stale writes, full categories, duplicate slots and unauthorized items do not transfer', async () => {
  const {applyTankBottomTransfer} = await transferModule;
  const held = {...start,...applyTankBottomTransfer(start,putCritter,expectation(start))};
  const before = JSON.stringify(held);
  const expectReject = (input,command,options,code) => assert.throws(() => applyTankBottomTransfer(input,command,options),{code});
  expectReject(held,putCritter,expectation(start),'REVISION_CONFLICT');
  expectReject(held,putCritter,{...expectation(held),expectedInventoryRevision:10},'INVENTORY_REVISION_CONFLICT');
  expectReject(held,putCritter,{...expectation(held),homeId:'another-home'},'TANK_SCOPE_MISMATCH');
  expectReject(held,putCritter,{...expectation(held),furnitureId:'another-tank'},'TANK_SCOPE_MISMATCH');
  expectReject(held,putCritter,expectation(held),'BOTTOM_SLOT_OCCUPIED');
  expectReject(held,{...putCritter,slotId:'spare'},expectation(held),'CATEGORY_FULL');
  expectReject(held,{...putDecoration,itemId:'test-critter'},expectation(held),'BOTTOM_CATEGORY_MISMATCH');
  expectReject(held,{...putDecoration,itemId:'test-material'},expectation(held),'UNKNOWN_ITEM');
  expectReject(held,{...putDecoration,itemId:'silverMinnow'},expectation(held),'UNKNOWN_ITEM');
  expectReject(held,{...putDecoration,slotId:'missing'},expectation(held),'UNKNOWN_BOTTOM_SLOT');
  expectReject({...held,inventory:{...inventory,'test-decoration':0}},putDecoration,expectation(held),'NO_ITEM');
  assert.equal(JSON.stringify(held),before);
});

test('taking from a real slot returns nothing when the destination is full and rejects fabricated or duplicate contents', async () => {
  const {applyTankBottomTransfer} = await transferModule;
  const held = {...start,...applyTankBottomTransfer(start,putCritter,expectation(start))};
  const take = {type:'take',slotId:'left'};
  const before = JSON.stringify(held);
  assert.throws(() => applyTankBottomTransfer({...held,canAdd:() => false},take,expectation(held)),{code:'INVENTORY_LIMIT'});
  assert.throws(() => applyTankBottomTransfer({...held,inventory:{...inventory,'test-critter':Number.MAX_SAFE_INTEGER}},take,expectation(held)),{code:'INVENTORY_LIMIT'});
  assert.throws(() => applyTankBottomTransfer(held,{...take,slotId:'right'},expectation(held)),{code:'EMPTY_SLOT'});
  assert.throws(() => applyTankBottomTransfer(held,{...take,itemId:'test-decoration'},expectation(held)),{code:'INVALID_COMMAND'});
  const contents = [...held.tank.contents,...held.tank.contents];
  assert.throws(() => applyTankBottomTransfer({...held,tank:{...held.tank,contents}},take,expectation(held)),{code:'INVALID_BOTTOM_CONTENTS'});
  assert.equal(JSON.stringify(held),before);
});
