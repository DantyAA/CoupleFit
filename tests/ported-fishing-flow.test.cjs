const {test} = require('node:test');
const assert = require('node:assert/strict');

test('a bound catch can stock a pond and a display tank without double-crediting the fish rack', async () => {
  const {createFishingAttempt} = await import('../game/fishing-attempt.mjs');
  const {createFishingStore, FISH, FISHING_SAVE_KEY} = await import('../game/fishing-store.mjs');
  const {withFarmWriteLock} = await import('../game/farm-write-lock.mjs');
  const {createFishPond, fishPondView, applyFishPondCommand} = await import('../game/ported/fishing/pond-rules.mjs');
  const {createFishTank, fishTankView, applyFishTankCommand} = await import('../game/ported/fishing/fish-tank-rules.mjs');

  const fish = 'silverMinnow';
  const initialInventory = Object.fromEntries(Object.keys(FISH).map(id => [id, 0]));
  initialInventory[fish] = 1;
  initialInventory.goldenCarp = 1;
  const memory = new Map([[FISHING_SAVE_KEY, JSON.stringify({
    schemaVersion: 1, revision: 0, pending: null, inventory: initialInventory,
  })]]);
  const storeWrites = [];
  let locked = false;
  const locks = {
    async request(name, {mode}, operation) {
      assert.equal(mode, 'exclusive');
      assert.equal(locked, false);
      locked = true;
      try {
        return await operation({name});
      } finally {
        locked = false;
      }
    },
  };
  const underLock = operation => withFarmWriteLock(operation, {locks});
  const rolls = [0, 0.5];
  const store = createFishingStore({
    storage: {
      getItem: key => memory.get(key) ?? null,
      setItem(key, value) {
        assert.equal(locked, true);
        storeWrites.push(key);
        memory.set(key, value);
      },
    },
    random: () => rolls.shift(),
  });

  const wallAtCast = 1000;
  const cast = await underLock(() => store.commit({type: 'cast'}, {
    expectedRevision: store.load().revision, now: wallAtCast,
  }));
  const attempt = createFishingAttempt({snapshot: cast, wallNow: wallAtCast, now: 0});
  let now = cast.pending.readyAt - wallAtCast;
  assert.equal(cast.pending.fish, fish);
  assert.equal(attempt.canClaim(store.load()), false);
  assert.equal(attempt.dispatch({type: 'tick', now}).phase, 'bite');
  assert.equal(attempt.dispatch({type: 'hook', now}).phase, 'reeling');
  for (let step = 0; step < 450 && attempt.state().phase === 'reeling'; step++) {
    const {tension, reeling} = attempt.state();
    if (tension >= 0.65 && reeling) attempt.dispatch({type: 'reel-stop', now});
    if (tension <= 0.24 && !reeling) attempt.dispatch({type: 'reel-start', now});
    now += 50;
    attempt.dispatch({type: 'tick', now});
  }
  assert.equal(attempt.state().phase, 'caught');
  assert.deepEqual(store.load().inventory, initialInventory);

  const claim = () => underLock(() => {
    const current = store.load();
    if (!attempt.canClaim(current)) return null;
    const next = store.commit({type: 'reel'}, {expectedRevision: current.revision, now: wallAtCast + now});
    attempt.markClaimed();
    return next;
  });
  const landed = await claim();
  assert.deepEqual(landed.inventory, {...initialInventory, [fish]: 2});
  assert.equal(landed.pending, null);
  assert.equal(await claim(), null);
  const landedRaw = memory.get(FISHING_SAVE_KEY);

  // A synthetic host hands the one resulting fish rack through both rule sets.
  // It models a single committed snapshot under a lock, without adding a game store.
  const scope = {homeId: 'main-cottage', furnitureId: 'interior-3'};
  let host = {
    inventory: landed.inventory,
    inventoryRevision: landed.revision,
    pond: createFishPond({id: 'pond-1'}),
    tank: createFishTank(scope),
  };
  const hostWrites = [];
  function hostWrite(label, calculate) {
    const expectedInventoryRevision = host.inventoryRevision;
    return underLock(() => {
      assert.equal(host.inventoryRevision, expectedInventoryRevision);
      const next = calculate(host, expectedInventoryRevision);
      host = {...host, ...next, inventoryRevision: expectedInventoryRevision + 1};
      hostWrites.push(label);
    });
  }
  function pondCommand(command, calendar) {
    const expectedRevision = host.pond.revision;
    return hostWrite('pond:' + command.type, current =>
      applyFishPondCommand(current, command, {calendar, expectedRevision}));
  }
  function tankCommand(command) {
    const expectedRevision = host.tank.revision;
    return hostWrite('tank:' + command.type, (current, expectedInventoryRevision) =>
      applyFishTankCommand(current, command, {...scope, expectedRevision, expectedInventoryRevision}));
  }

  const summer = day => ({year: 1, season: 'summer', day});
  await pondCommand({type: 'stock', fish}, summer(1));
  await pondCommand({type: 'stock', fish}, summer(1));
  assert.equal(host.inventory[fish], 0);
  assert.equal(fishPondView(host.pond, {calendar: summer(2)}).readyFish, null);
  assert.equal(fishPondView(host.pond, {calendar: summer(3)}).readyFish, fish);
  await pondCommand({type: 'collect'}, summer(3));
  assert.equal(host.inventory[fish], 1);
  await assert.rejects(pondCommand({type: 'collect'}, summer(3)), {code: 'NOT_READY'});

  await tankCommand({type: 'place', slot: 2, fish});
  assert.deepEqual(fishTankView(host.tank).slots, [null, null, fish]);
  assert.equal(host.inventory[fish], 0);
  await tankCommand({type: 'take', slot: 2});
  assert.deepEqual(fishTankView(host.tank).slots, [null, null, null]);
  await pondCommand({type: 'withdraw'}, summer(3));
  await pondCommand({type: 'withdraw'}, summer(3));

  assert.equal(fishPondView(host.pond, {calendar: summer(3)}).usedSlots, 0);
  assert.deepEqual(host.inventory, {...initialInventory, [fish]: initialInventory[fish] + 2});
  assert.equal(memory.get(FISHING_SAVE_KEY), landedRaw);
  assert.deepEqual(storeWrites, [FISHING_SAVE_KEY, FISHING_SAVE_KEY]);
  assert.deepEqual(hostWrites, [
    'pond:stock', 'pond:stock', 'pond:collect', 'tank:place', 'tank:take', 'pond:withdraw', 'pond:withdraw',
  ]);
});
