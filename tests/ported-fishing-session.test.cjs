const {test} = require('node:test');
const assert = require('node:assert/strict');

let createFishingSession;
let FISH;
test.before(async () => {
  ({createFishingSession} = await import('../game/ported/fishing/reel-session.mjs'));
  ({FISH} = await import('../game/fishing-store.mjs'));
});

function hook(session, start = 0) {
  assert.equal(session.dispatch({type:'cast',now:start}).phase,'waiting');
  assert.equal(session.dispatch({type:'tick',now:start + 1400}).phase,'bite');
  assert.equal(session.dispatch({type:'hook',now:start + 1420}).phase,'reeling');
  return start + 1420;
}

test('only a timely hook starts reeling and holding/resting produces one stable catch result', () => {
  let rolls = 0;
  const session = createFishingSession({random:() => { rolls++; return 0; }});
  assert.equal(session.state().phase,'ready');
  assert.equal(session.dispatch({type:'cast',now:0}).phase,'waiting');
  assert.equal(session.dispatch({type:'hook',now:100}).phase,'waiting');
  assert.equal(session.dispatch({type:'cast',now:200}).phase,'waiting');
  assert.equal(session.dispatch({type:'reset',now:300}).phase,'waiting');
  assert.equal(rolls,1);
  assert.equal(session.dispatch({type:'tick',now:1399}).phase,'waiting');
  assert.equal(session.dispatch({type:'tick',now:1400}).phase,'bite');
  const hooked = session.dispatch({type:'hook',now:1450});
  assert.equal(hooked.phase,'reeling');
  assert.equal(hooked.progress,0);
  assert.equal(hooked.reeling,false);

  let now = 1450;
  let breaks = 0;
  const start = session.dispatch({type:'reel-start',now});
  for (let i=0;i<20;i++) assert.equal(session.dispatch({type:'reel-start',now}),start);
  for (let i=0;i<300 && session.state().phase === 'reeling';i++) {
    const state = session.state();
    if (state.reeling && state.tension >= 0.65) {
      session.dispatch({type:'reel-stop',now});
      breaks++;
    } else if (!state.reeling && state.tension <= 0.24) {
      session.dispatch({type:'reel-start',now});
    }
    session.dispatch({type:'tick',now:now += 50});
    const {tension,progress} = session.state();
    assert.ok(tension >= 0 && tension <= 1 && progress >= 0 && progress <= 1);
  }

  const caught = session.state();
  assert.ok(breaks > 0);
  assert.equal(caught.phase,'caught');
  assert.equal(caught.progress,1);
  assert.deepEqual(caught.result,{kind:'caught'});
  assert.ok(Object.isFrozen(caught) && Object.isFrozen(caught.result));
  for (const type of ['tick','cast','hook','reel-start','reel-stop','cancel'])
    assert.equal(session.dispatch({type,now:now += 10}),caught);
  assert.equal(rolls,1);
  assert.equal(session.dispatch({type:'reset',now}).phase,'ready');
  assert.equal(session.state().result,undefined);
  hook(session,now);
  assert.equal(rolls,2);
});

test('late input, excessive tension, and elapsed time after interruption cannot yield a catch', () => {
  const session = createFishingSession({random:() => 0});
  session.dispatch({type:'cast',now:0});
  const missed = session.dispatch({type:'hook',now:2550});
  assert.equal(missed.phase,'escaped');
  assert.equal(missed.reason,'missed-bite');
  assert.equal(missed.result,undefined);

  session.dispatch({type:'reset',now:2550});
  let now = hook(session,2550);
  session.dispatch({type:'reel-start',now});
  for (let i=0;i<60 && session.state().phase === 'reeling';i++)
    session.dispatch({type:'tick',now:now += 50});
  assert.equal(session.state().reason,'line-snapped');
  assert.equal(session.state().result,undefined);

  session.dispatch({type:'reset',now});
  now = hook(session,now);
  session.dispatch({type:'reel-start',now});
  session.dispatch({type:'tick',now:now += 200});
  const interrupted = session.dispatch({type:'tick',now:now += 10000});
  assert.equal(interrupted.phase,'escaped');
  assert.equal(interrupted.reason,'interrupted');
  assert.equal(interrupted.result,undefined);
});

test('a cancelled attempt and a player who never reels produce no result', () => {
  const session = createFishingSession({random:() => 0});
  let now = hook(session);
  session.dispatch({type:'reel-start',now});
  const cancelled = session.dispatch({type:'cancel',now:now += 10000});
  assert.equal(cancelled.phase,'cancelled');
  assert.equal(cancelled.reason,'cancelled');
  assert.equal(cancelled.result,undefined);
  assert.equal(cancelled.progress,0);
  assert.equal(session.dispatch({type:'hook',now}),cancelled);

  session.dispatch({type:'reset',now});
  now = hook(session,now);
  for (let i=0;i<240;i++) session.dispatch({type:'tick',now:now += 100});
  assert.equal(session.state().reason,'fight-timeout');
  assert.equal(session.state().result,undefined);
  assert.throws(() => session.dispatch({type:'tick',now:now - 1}),TypeError);
});

test('the same hold and release have the same pull at different frame intervals for each species', () => {
  function sample(frameLengths,fish) {
    const session = createFishingSession({random:() => 0,fish});
    let now = hook(session);
    session.dispatch({type:'reel-start',now});
    for (const elapsed of frameLengths) session.dispatch({type:'tick',now:now += elapsed});
    const held = session.dispatch({type:'reel-stop',now});
    for (const elapsed of frameLengths) session.dispatch({type:'tick',now:now += elapsed});
    return [held,session.state()];
  }

  for (const fish of [undefined,...Object.keys(FISH)]) {
    const coarse = sample([100],fish);
    const fine = sample([16,17,27,40],fish);
    assert.ok(coarse[0].tension > 0.24 && coarse[0].progress > 0);
    assert.ok(coarse[1].tension < coarse[0].tension && coarse[1].progress < coarse[0].progress);
    if (fish === undefined) {
      assert.deepEqual(coarse.map(({tension,progress}) => [tension,progress]),[
        [0.29470197987851054,0.037], [0.26067003522634935,0.0325]
      ]);
    }
    for (const [index, frame] of coarse.entries()) {
      assert.equal(frame.phase,'reeling');
      assert.equal(fine[index].phase,'reeling');
      assert.ok(Math.abs(frame.tension - fine[index].tension) < 1e-12,fish);
      assert.ok(Math.abs(frame.progress - fine[index].progress) < 1e-12,fish);
    }
  }
});

test('each registered species has a distinct duel and can be caught by alternating holds and releases', () => {
  const pulls = new Set();
  const rates = new Set();
  for (const fish of Object.keys(FISH)) {
    const session = createFishingSession({fish,biteDelayMs:1400,random:() => assert.fail('a prepared cast must not reroll')});
    let now = hook(session);
    session.dispatch({type:'reel-start',now});
    const firstPulse = session.dispatch({type:'tick',now:now += 100});
    pulls.add(firstPulse.tension.toFixed(10));
    rates.add(firstPulse.progress.toFixed(10));
    let releases = 0;
    for (let i = 0; i < 300 && session.state().phase === 'reeling'; i++) {
      const state = session.state();
      if (state.reeling && state.tension >= .65) {
        session.dispatch({type:'reel-stop',now});
        releases++;
      } else if (!state.reeling && state.tension <= .24) session.dispatch({type:'reel-start',now});
      session.dispatch({type:'tick',now:now += 50});
    }
    assert.ok(releases > 0,fish);
    assert.equal(session.state().phase,'caught',fish);
    assert.deepEqual(session.state().result,{kind:'caught'});
    assert.equal(Object.hasOwn(session.state(),'fish'),false);
  }
  assert.equal(pulls.size,Object.keys(FISH).length);
  assert.equal(rates.size,Object.keys(FISH).length);
});

test('species are validated on construction without accessing persistent data', t => {
  const previous = Object.getOwnPropertyDescriptor(globalThis,'localStorage');
  Object.defineProperty(globalThis,'localStorage',{configurable:true,get() { assert.fail('fishing session must not read storage'); }});
  t.after(() => previous ? Object.defineProperty(globalThis,'localStorage',previous) : delete globalThis.localStorage);
  for (const fish of ['unknown','constructor',null]) assert.throws(() => createFishingSession({fish}),/Unknown fishing species/);
  const session = createFishingSession({fish:'starlightEel',random:() => 0});
  assert.deepEqual(session.state(),{phase:'ready',tension:0,progress:0,reeling:false});
  const now = hook(session);
  session.dispatch({type:'reel-start',now});
  assert.equal(session.dispatch({type:'tick',now:now+601}).reason,'interrupted');
});
