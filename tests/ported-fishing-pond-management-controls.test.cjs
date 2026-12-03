const {test} = require('node:test');
const assert = require('node:assert/strict');
const {setImmediate: flush} = require('node:timers/promises');

let createPondManagementControls;
test.before(async () => {
  ({createPondManagementControls} = await import('../game/ported/fishing/pond-management-controls.mjs'));
});

class TestElement extends EventTarget {
  children = [];
  textContent = '';
  dataset = {};
  attributes = {};
  append(...children) { this.children.push(...children); }
  setAttribute(name,value) { this.attributes[name]=String(value); }
  click() { this.dispatchEvent(new Event('click')); }
}
const document = {createElement: () => new TestElement()};
const pondId = 'east-pond';
const quote = {pondId, stage: 1, capacity: 6, minAdults: 4, itemId: 'stone', quantity: 2};

function view() {
  return {
    pondId, pondRevision: 3, facilityRevision: 9,
    habitat: {
      pondId, pondRevision: 3, revision: 0, inventoryRevision: 4, itemName: '石材',
      nextRequest: {request: quote, adults: 4, owned: 2, canConfirm: true},
    },
    production: {
      pondId, revision: 7, inventoryRevision: 4, canCollect: true,
      pending: {itemId: 'pond_roe', itemName: '鱼卵', quantity: 2},
    },
  };
}

function fixture(callbacks = {}) {
  const unavailable = () => assert.fail('Unexpected submit');
  const controls = createPondManagementControls({
    pondId, document, onConfirmUpgrade: unavailable, onCollectProduce: unavailable, ...callbacks,
  });
  const [upgrade, collect] = controls.element.children;
  const status=controls.element.children.find(child=>child.attributes.role==='status');
  assert.ok(status,'The pond panel must expose its live status element');
  controls.render(view());
  return {
    ...controls, status,
    upgradeDetail: upgrade.children[0], collectDetail: collect.children[0],
    upgradeButton: upgrade.children[1], collectButton: collect.children[1],
  };
}

test('upgrade renders the requirement and submits once using the displayed revisions and exact quote', async () => {
  let finish;
  const calls = [];
  const host = fixture({onConfirmUpgrade(action) {
    calls.push(action);
    return new Promise(resolve => { finish = resolve; });
  }});
  assert.match(host.upgradeDetail.textContent, /6 格.*4 条成鱼.*2 份石材.*已拥有 2 份/);
  assert.equal(host.collectDetail.textContent, '待领取 鱼卵 × 2');

  host.upgradeButton.click();
  host.upgradeButton.click();
  host.collectButton.click();
  assert.equal(calls.length, 1);
  const {signal, ...action} = calls[0];
  assert.equal(signal.aborted, false);
  assert.deepEqual(action, {
    pondId, expectedPondRevision: 3, expectedFacilityRevision: 9,
    expectedRevision: 0, expectedInventoryRevision: 4,
    command: {type: 'confirmUpgrade', request: quote},
  });
  assert.equal(host.upgradeButton.disabled, true);
  assert.equal(host.collectButton.disabled, true);
  assert.equal(host.status.textContent, '');
  assert.match(host.upgradeDetail.textContent, /已拥有 2 份/);

  const saved = view();
  saved.pondRevision = 4;
  saved.habitat = {...saved.habitat, pondRevision: 4, revision: 1, inventoryRevision: 5, nextRequest: null};
  finish(saved);
  await flush();
  assert.equal(host.status.textContent, '已扩容。');
  assert.equal(host.element.children[0].hidden, true);
  assert.equal(host.collectButton.disabled, false);
});

test('production stays available on write error or unconfirmed readback and clears only on saved readback', async () => {
  let calls = 0;
  const host = fixture({async onCollectProduce(action) {
    calls++;
    assert.deepEqual(action.command, {type: 'collect'});
    assert.equal(action.expectedRevision, 7);
    assert.equal(action.expectedInventoryRevision, 4);
    if (calls === 1) throw new Error('库存已满。');
    const saved = view();
    if (calls === 3) saved.production = {...saved.production, revision: 8, inventoryRevision: 5, pending: null};
    return saved;
  }});

  host.collectButton.click();
  await flush();
  assert.equal(host.status.textContent, '库存已满。');
  assert.equal(host.collectDetail.textContent, '待领取 鱼卵 × 2');
  host.collectButton.click();
  await flush();
  assert.match(host.status.textContent, /无法确认/);
  assert.equal(host.collectDetail.textContent, '待领取 鱼卵 × 2');
  host.collectButton.click();
  await flush();
  assert.equal(host.status.textContent, '已领取产物。');
  assert.equal(host.collectDetail.textContent, '暂无待领产物。');
  assert.equal(host.collectButton.hidden, true);
});

test('a newer host render supersedes an old response, and closing aborts queued work', async () => {
  let response;
  let signal;
  const host = fixture({onCollectProduce(request) {
    signal = request.signal;
    return new Promise(resolve => { response = resolve; });
  }});

  host.collectButton.click();
  const newer = view();
  newer.production = {...newer.production, revision: 9, pending: {...newer.production.pending, quantity: 1}};
  host.render(newer);
  const old = view();
  old.production = {...old.production, revision: 8, pending: null};
  response(old);
  await flush();
  assert.equal(host.collectDetail.textContent, '待领取 鱼卵 × 1');
  assert.equal(host.status.textContent, '');

  host.collectButton.click();
  host.close();
  assert.equal(signal.aborted, true);
  response(old);
  await flush();
  assert.equal(host.element.hidden, true);
  assert.equal(host.status.textContent, '');
});
