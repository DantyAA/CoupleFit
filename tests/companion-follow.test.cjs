const {test} = require('node:test');
const assert = require('node:assert/strict');
let createNavigator, createCompanionFollow;
test.before(async () => {
  ({createNavigator} = await import('../game/pathfinding.mjs'));
  ({createCompanionFollow} = await import('../game/companion-follow.mjs'));
});

test('walks around a house without crossing it and stops near the player', () => {
  const nav = createNavigator({width:500,height:500,radius:12,cellSize:12,
    obstacles:[{x:180,y:120,width:120,height:200}]});
  const follow = createCompanionFollow();
  let position = {x:110,y:220}; const leader = {x:380,y:220}; let moving = false;
  for (let i = 0; i < 1000; i++) {
    const result = follow.update({position,leader,now:i*50,delta:50,navigator:nav});
    assert.ok(nav.segmentClear(position,result.position));
    moving ||= result.moving; position = result.position;
  }
  assert.ok(moving);
  assert.ok(Math.hypot(position.x-leader.x,position.y-leader.y) <= 86);
});

test('no route means waiting, and a changed navigation snapshot allows recovery', () => {
  const wall = createNavigator({width:400,height:400,radius:10,cellSize:10,
    obstacles:[{x:195,y:0,width:10,height:400}]});
  const free = createNavigator({width:400,height:400,radius:10});
  const follow = createCompanionFollow(); const position = {x:80,y:200}, leader = {x:320,y:200};
  let result = follow.update({position,leader,now:0,delta:50,navigator:wall});
  assert.deepEqual(result,{position,moving:false,blocked:true});
  result = follow.update({position,leader,now:50,delta:50,navigator:free});
  assert.equal(result.moving,true);
  assert.ok(free.segmentClear(position,result.position));
});

test('a new obstacle invalidates the route before movement and an invalid start stays still', () => {
  const open = createNavigator({width:400,height:400,radius:10});
  const wall = createNavigator({width:400,height:400,radius:10,cellSize:10,
    obstacles:[{x:195,y:0,width:10,height:400}]});
  const follow = createCompanionFollow(); const leader={x:320,y:200};
  const first=follow.update({position:{x:80,y:200},leader,now:0,delta:50,navigator:open});
  const next=follow.update({position:first.position,leader,now:50,delta:50,navigator:wall});
  assert.deepEqual(next.position,first.position); assert.equal(next.blocked,true);
  const inside=follow.update({position:{x:200,y:200},leader,now:100,delta:50,navigator:wall});
  assert.deepEqual(inside.position,{x:200,y:200}); assert.equal(inside.blocked,true);
});

test('a follower can step out of a new clearance margin without crossing a solid object', () => {
  const nav=createNavigator({width:400,height:400,radius:20,obstacles:[{x:200,y:180,width:40,height:40}]});
  const follow=createCompanionFollow();let position={x:181,y:200};const leader={x:80,y:200};
  for(let i=0;i<20&&!nav.isWalkable(position);i++){
    const next=follow.update({position,leader,now:i*50,delta:50,navigator:nav});
    assert.ok(Math.hypot(next.position.x-position.x,next.position.y-position.y)<=2.251);
    assert.ok(next.position.x<200);
    position=next.position;
  }
  assert.ok(nav.isWalkable(position));
  const blocked=createNavigator({width:400,height:400,radius:20,obstacles:[{x:200,y:180,width:40,height:40}]});
  assert.equal(blocked.findClearanceExit({x:210,y:200}),null);
});

test('clearance recovery never crosses a different obstacle',()=>{
  const nav=createNavigator({width:400,height:400,radius:20,obstacles:[
    {x:200,y:180,width:40,height:40}, {x:160,y:150,width:15,height:100},
    {x:180,y:140,width:80,height:15}, {x:180,y:245,width:80,height:15}
  ]});
  assert.equal(nav.findClearanceExit({x:181,y:200}),null);
});

test('target changes are rate limited, long frame times cannot cause jumps', () => {
  const real=createNavigator({width:1000,height:1000}); let calls=0;
  const nav={...real,findPath(...args){calls++;return real.findPath(...args)}};
  const follow=createCompanionFollow(); let position={x:100,y:200};
  for(let i=0;i<10;i++) {
    const r=follow.update({position,leader:{x:500+i*20,y:200},now:i*50,delta:1000,navigator:nav});
    assert.ok(Math.hypot(r.position.x-position.x,r.position.y-position.y)<=10.501);
    position=r.position;
  }
  assert.equal(calls,1);
  follow.update({position,leader:{x:800,y:200},now:700,delta:50,navigator:nav});
  assert.equal(calls,2);
});

test('hysteresis prevents following from restarting for small player movement', () => {
  const nav=createNavigator({width:500,height:500}); const follow=createCompanionFollow();
  const position={x:100,y:100};
  for (const x of [190,205,212]) assert.equal(follow.update({position,leader:{x,y:100},now:x,delta:30,navigator:nav}).moving,false);
  assert.equal(follow.update({position,leader:{x:230,y:100},now:230,delta:30,navigator:nav}).moving,true);
});

test('companion eases into its walk and slows near its destination', () => {
  const nav = {isWalkable:()=>true, segmentClear:()=>true, findPath:(_start,goal)=>[goal]};
  const follow = createCompanionFollow();
  let position={x:0,y:0}; const leader={x:300,y:0}, steps=[];
  for (let i=0;i<200;i++) {
    const result=follow.update({position,leader,now:i*50,delta:50,navigator:nav});
    const step=Math.hypot(result.position.x-position.x,result.position.y-position.y);
    if (step) steps.push(step);
    position=result.position;
    if (steps.length && !result.moving) break;
  }
  const fastest=Math.max(...steps);
  assert.ok(steps[0] < fastest / 2, 'starts gradually');
  assert.ok(steps.at(-1) < fastest / 2, 'slows on approach');
  assert.ok(Math.hypot(position.x-leader.x,position.y-leader.y) <= 85.01);
});

test('a stale route cannot move a companion through the leader personal space', () => {
  const nav={isWalkable:()=>true,segmentClear:()=>true,findPath:(_start,goal)=>[goal]};
  const follow=createCompanionFollow({speed:130,stopDistance:60,resumeDistance:90});
  const first=follow.update({position:{x:0,y:0},leader:{x:300,y:0},now:0,delta:100,navigator:nav});
  const leader={x:68,y:0};
  const next=follow.update({position:first.position,leader,now:100,delta:100,navigator:nav});
  assert.ok(next.moving);
  assert.ok(Math.hypot(next.position.x-leader.x,next.position.y-leader.y)>=60-1e-8);
  const stopped=follow.update({position:next.position,leader,now:200,delta:100,navigator:nav});
  assert.equal(stopped.moving,false);
});

test('the cat inspects a crop from within its follow radius and leaves when the player moves away', () => {
  const nav = {isWalkable:()=>true, segmentClear:()=>true, findPath:(_start,goal)=>[goal]};
  const follow = createCompanionFollow({speed:130,stopDistance:60,resumeDistance:90,farmCuriosity:true,rng:()=>0});
  const farmInterests = Object.freeze([Object.freeze({id:'carrot',kind:'ready',x:202,y:100})]);
  let position = {x:160,y:100};
  const leader = {x:100,y:100};
  let result;
  let frame = 0;
  for (;frame<150;frame++) {
    result = follow.update({position,leader,now:frame*100,delta:100,navigator:nav,farmInterests});
    position = result.position;
    assert.ok(Math.hypot(position.x-leader.x,position.y-leader.y) <= 90);
    if (result.lookAt) break;
  }
  assert.equal(result.farmPose,'look');
  assert.deepEqual(result.lookAt,{x:202,y:100});
  assert.ok(Math.hypot(position.x-202,position.y-100) >= 19);
  const next = follow.update({position,leader:{x:25,y:100},now:(frame+1)*100,delta:100,navigator:nav,farmInterests});
  assert.equal(next.farmPose,undefined);
  assert.ok(next.moving && next.position.x < position.x);
});

test('the cat visits a visible crop instead of looking through solid scenery', () => {
  const navigator = createNavigator({width:300,height:240,radius:2,cellSize:12,obstacles:[
    {x:138,y:88,width:24,height:4}, {x:138,y:108,width:24,height:4},
    {x:138,y:92,width:4,height:16}, {x:158,y:92,width:4,height:16},
  ]});
  const hidden = {id:'hidden',kind:'ready',x:150,y:100};
  const visible = {id:'visible',kind:'seedling',x:116,y:146};
  const leader = {x:100,y:100};
  let position = {x:118,y:100};
  const blockedView = {x:126,y:100};
  assert.ok(navigator.findPath(position,blockedView)?.length);
  assert.ok(navigator.isWalkable(hidden));
  assert.equal(navigator.segmentClear(blockedView,hidden),false);

  const follow = createCompanionFollow({speed:130,stopDistance:60,resumeDistance:90,farmCuriosity:true,rng:()=>0});
  let observation;
  for (let now=0;now<13000;now+=100) {
    const frame = follow.update({position,leader,now,delta:100,navigator,farmInterests:[hidden,visible]});
    assert.notEqual(frame.interestId,'hidden');
    position = frame.position;
    if (frame.lookAt) { observation = frame; break; }
  }
  assert.equal(observation?.interestId,'visible');
  assert.deepEqual(observation.lookAt,{x:visible.x,y:visible.y});
  assert.ok(navigator.segmentClear(observation.position,visible));
});

test('the cat skips routes outside its leash and only looks back after an observed crop disappears', () => {
  const nav = {isWalkable:()=>true,segmentClear:()=>true,findPath:(_start,goal)=>goal.x>100?[{x:260,y:100},goal]:[goal]};
  const follow = createCompanionFollow({speed:130,stopDistance:60,resumeDistance:90,farmCuriosity:true,rng:()=>0});
  const leader = {x:100,y:100};
  const farmInterests = [{id:'blocked',kind:'ready',x:150,y:100},{id:'watered',kind:'watered',x:60,y:100}];
  let position = {x:84,y:100};
  let now = 0;
  function frame(interests, owner = leader, delta = 100) {
    const result = follow.update({position,leader:owner,now:now+=delta,delta,navigator:nav,farmInterests:interests});
    position = result.position;
    return result;
  }
  let result;
  for (let i=0;i<110;i++) {
    result = frame(farmInterests);
    if (result.lookAt) break;
    assert.notEqual(result.interestId,'blocked');
  }
  assert.equal(result.farmPose,'sniff');
  assert.equal(result.interestId,'watered');
  const observationSpot = {...position};
  const glance = frame([]);
  assert.equal(glance.farmPose,'look');
  assert.equal(glance.interestId,undefined);
  assert.equal(glance.moving,false);
  assert.deepEqual(glance.position,observationSpot);
  assert.deepEqual(glance.lookAt,leader);
  const shiftedOwner = {x:106,y:100};
  const cappedGlance = frame([],shiftedOwner,10000);
  assert.deepEqual(cappedGlance.lookAt,shiftedOwner);
  assert.deepEqual(cappedGlance.position,observationSpot);
  for (let i=0;i<12;i++) result = frame([]);
  assert.equal(result.lookAt,undefined);
  assert.deepEqual(result.position,observationSpot);

  const replacement = [{id:'new',kind:'seedling',x:35,y:100}];
  for (let i=0;i<30;i++) {
    result = frame(replacement);
    if (result.interestId === 'new') break;
  }
  assert.equal(result.farmPose,'walk');
  const approachSpot = {...position};
  const cancelled = frame([]);
  assert.equal(cancelled.lookAt,undefined);
  assert.equal(cancelled.interestId,undefined);
  assert.deepEqual(cancelled.position,approachSpot);
});

test('a wandering cat pauses and watches when the nearby player moves', () => {
  const nav = {isWalkable:()=>true, segmentClear:()=>true, findPath:(_start,goal)=>[goal]};
  const follow = createCompanionFollow({speed:130,stopDistance:60,resumeDistance:90,autonomous:true,rng:()=>0});
  let position = {x:140,y:100};
  let leader = {x:100,y:100};
  let now = 0;
  function frame() {
    const result = follow.update({position,leader,now,delta:100,navigator:nav});
    now += 100;
    position = result.position;
    return result;
  }

  for (let i=0;i<20;i++) frame();
  assert.ok(frame().moving);
  const stoppedAt = position;
  leader = {x:113,y:100};
  const glance = frame();
  assert.deepEqual(glance.lookAt,leader);
  assert.deepEqual(glance.position,stoppedAt);
  assert.equal(glance.moving,false);
  for (let i=0;i<10;i++) assert.equal(frame().moving,false);

  leader = {x:15,y:100};
  const following = frame();
  assert.equal(following.lookAt,undefined);
  assert.ok(following.position.x < stoppedAt.x);
});

test('after a short walk, the cat settles and turns towards its player', () => {
  const nav = {isWalkable:()=>true, segmentClear:()=>true, findPath:(_start,goal)=>[goal]};
  const follow = createCompanionFollow({speed:130,stopDistance:60,resumeDistance:90,autonomous:true,rng:()=>0});
  const leader = {x:100,y:100};
  let position = {x:140,y:100};
  let walked = false;
  let rest;
  for (let i=0;i<60;i++) {
    const frame = follow.update({position,leader,now:i*100,delta:100,navigator:nav});
    position = frame.position;
    walked ||= frame.moving;
    if (walked && frame.lookAt) { rest = frame; break; }
  }
  assert.ok(rest);
  assert.equal(rest.moving,false);
  assert.ok(rest.position.x > 150);
  assert.deepEqual(rest.lookAt,leader);
});

test('the farm cat visits a reachable spot beside furniture and abandons it after removal', async () => {
  const {createFurnitureNavigation, getFurniturePetInterests} = await import('../game/furniture-collision.mjs');
  const setup = objects => createFurnitureNavigation({
    width:900, height:900, cellSize:12, radius:20, objects
  }).navigator;
  const bench = {id:'rest-seat', kind:'bench', tileId:'tile-10-10', orientation:'side'};
  const navigator = setup([bench]);
  const [interest] = getFurniturePetInterests(navigator);
  assert.equal(interest.id,'furniture:rest-seat');
  assert.equal(navigator.isWalkable(interest),false);
  assert.ok(interest.approachPoints.every(point => navigator.isWalkable(point)));
  assert.ok(Object.isFrozen(interest.approachPoints));

  const follow = createCompanionFollow({speed:130, stopDistance:60, resumeDistance:90, farmCuriosity:true, rng:()=>0});
  const leader = {x:420,y:504};
  let position = {x:440,y:504};
  let frame = 0;
  let rest;
  for (;frame<160;frame++) {
    const next = follow.update({position, leader, now:frame*100, delta:100, navigator, farmInterests:[]});
    assert.ok(navigator.segmentClear(position,next.position));
    position = next.position;
    if (next.farmPose === 'rest') {
      rest = next;
      break;
    }
  }
  assert.ok(rest);
  assert.equal(rest.interestId, interest.id);
  assert.deepEqual(rest.lookAt,{x:504,y:504});
  assert.ok(interest.approachPoints.some(point => Math.hypot(point.x-position.x,point.y-position.y)<=5));

  const removed = setup([]);
  assert.deepEqual(getFurniturePetInterests(removed),[]);
  assert.deepEqual(getFurniturePetInterests(navigator),[interest]);
  const afterRemoval = follow.update({position, leader, now:(frame+1)*100, delta:100, navigator:removed, farmInterests:[]});
  assert.equal(afterRemoval.farmPose,undefined);
  assert.deepEqual(afterRemoval.position,position);
});

test('the farm cat notices a crop change early but finishes an observation without reacting twice', () => {
  const navigator = {isWalkable:()=>true, segmentClear:()=>true, findPath:(_start,goal)=>[goal]};
  const follow = createCompanionFollow({speed:130,stopDistance:60,resumeDistance:90,farmCuriosity:true,rng:()=>0});
  const leader = {x:100,y:100};
  const crop = {id:'older',kind:'growing',x:146,y:100};
  const newCrop = {id:'new',kind:'seedling',x:162,y:100};
  let position = {x:120,y:100};
  let now = 0;
  function frame(farmInterests) {
    const result = follow.update({position,leader,now,delta:100,navigator,farmInterests});
    position = result.position;
    now += 100;
    return result;
  }

  // A fresh array with the same initial crop is still a baseline, not an event.
  for (let i=0;i<20;i++) assert.equal(frame([{...crop}]).interestId,undefined);

  let arrived;
  for (let i=0;i<34;i++) {
    const result = frame([crop,{...newCrop}]);
    assert.notEqual(result.interestId,'older');
    if (result.farmPose === 'sniff') { arrived = result; break; }
  }
  assert.equal(arrived?.interestId,'new');

  const ripened = {...newCrop,kind:'ready'};
  const continuing = frame([crop,ripened]);
  assert.equal(continuing.interestId,'new');
  assert.equal(continuing.farmPose,'sniff');
  assert.deepEqual(continuing.position,arrived.position);

  for (let i=0;i<64;i++) {
    const result = frame([crop,{...ripened}]);
    assert.notEqual(result.farmPose,'look');
  }
});

test('the farm cat quietly visits only a visible lawn bloom and moves on when it stops blooming', async () => {
  const {createGarden} = await import('../game/garden-rules.mjs');
  const {getPetFlowerInterests} = await import('../game/pet-flower-interests.mjs');
  const calendar = {year:1,season:'spring',day:1};
  const garden = createGarden(calendar);
  const plant = {id:'flower-1',kind:'gazania',tileId:'tile-2-2',growth:3,settledDay:garden.lastDay,wateredDay:-1};
  const buildings = {
    garden:{
      ...garden,
      nextId:4,
      planterBeds:['object-1'],
      plants:[
        plant,
        {id:'flower-2',kind:'gazania',planterId:'object-1',growth:3,settledDay:garden.lastDay,wateredDay:-1},
        {...plant,id:'flower-3',tileId:'tile-3-3',growth:1}
      ]
    }
  };
  const before = structuredClone(buildings);
  const blooms = getPetFlowerInterests({buildings,calendar});
  assert.deepEqual(blooms,[{id:'garden:flower-1',kind:'flower',x:120,y:120}]);
  assert.ok(Object.isFrozen(blooms) && Object.isFrozen(blooms[0]));
  assert.deepEqual(buildings,before);
  assert.deepEqual(getPetFlowerInterests({buildings:{},calendar}),[]);
  assert.deepEqual(getPetFlowerInterests({buildings:{garden:{}},calendar}),[]);
  assert.deepEqual(getPetFlowerInterests({buildings,calendar:{...calendar,day:0}}),[]);

  const options = {width:240,height:240,radius:0,cellSize:12};
  const open = createNavigator(options);
  const hidden = createNavigator({...options,obstacles:[{x:113,y:113,width:14,height:14}]});
  const follower = createCompanionFollow({speed:130,stopDistance:60,resumeDistance:90,farmCuriosity:true,rng:()=>0});
  const leader = {x:60,y:120};
  let position = {x:80,y:120};
  let now = 0;
  function frame(farmInterests, navigator) {
    const result = follower.update({position,leader,now,delta:100,navigator,farmInterests});
    position = result.position;
    now += 100;
    return result;
  }

  for (let i=0;i<100;i++) assert.equal(frame(blooms,hidden).interestId,undefined);
  frame([],open);
  for (let i=0;i<25;i++) assert.equal(frame(blooms,open).interestId,undefined);
  let observation;
  for (let i=0;i<90;i++) {
    const result = frame(blooms,open);
    if (result.farmPose === 'look') { observation = result; break; }
  }
  assert.equal(observation?.interestId,'garden:flower-1');
  assert.deepEqual(observation.lookAt,{x:120,y:120});
  assert.ok(open.segmentClear(observation.position,blooms[0]));

  const past = structuredClone(buildings);
  past.garden.plants[0].growth = 2;
  const after = getPetFlowerInterests({buildings:past,calendar});
  assert.deepEqual(after,[]);
  const cancelled = frame(after,open);
  assert.equal(cancelled.lookAt,undefined);
  assert.equal(cancelled.interestId,undefined);
  assert.deepEqual(cancelled.position,observation.position);
});
