const {test}=require('node:test');
const assert=require('node:assert/strict');
const modulePromise=import('../game/cottage-doorway.mjs');
const door={x:525,y:555};
const sample=(distance,extra={})=>({position:{x:door.x,y:door.y+distance},door,...extra});

test('initially inside the doorway never opens until a fresh walk away and back',async()=>{
 const {createCottageDoorway}=await modulePromise,controller=createCottageDoorway();
 for(const distance of [0,20,36,65,36,0])assert.equal(controller.update(sample(distance)),false);
 assert.equal(controller.update(sample(71)),false);
 assert.equal(controller.update(sample(50)),false);
 assert.equal(controller.update(sample(36)),true);
});

test('entry fires once and hysteresis prevents repeated reopening near the door',async()=>{
 const {createCottageDoorway}=await modulePromise,controller=createCottageDoorway();
 assert.equal(controller.update(sample(100)),false);
 assert.equal(controller.update(sample(30)),true);
 for(const distance of [0,30,40,69,70,36])assert.equal(controller.update(sample(distance)),false);
 assert.equal(controller.update(sample(71)),false);
 assert.equal(controller.update(sample(30)),true);
 assert.equal(controller.update(sample(30)),false);
});

test('latch suppresses an exit at the cottage approach and reset forgets prior arming',async()=>{
 const {createCottageDoorway}=await modulePromise,{COTTAGE_LAYOUT}=await import('../game/cottage-layout.mjs');
 const controller=createCottageDoorway();controller.update(sample(100));controller.latch();
 assert.equal(controller.update({position:COTTAGE_LAYOUT.approach,door:COTTAGE_LAYOUT.kitchen}),false);
 assert.equal(controller.update(sample(0)),false);
 controller.update(sample(100));controller.reset();
 assert.equal(controller.update(sample(0)),false);
 controller.update(sample(100));assert.equal(controller.update(sample(20)),true);
});

test('blocked crossing consumes arming and cannot open after unblocking inside',async()=>{
 const {createCottageDoorway}=await modulePromise,controller=createCottageDoorway();
 controller.update(sample(100));
 assert.equal(controller.update(sample(20,{blocked:true})),false);
 assert.equal(controller.update(sample(20)),false);
 assert.equal(controller.update(sample(65)),false);
 assert.equal(controller.update(sample(20)),false);
 controller.update(sample(100));assert.equal(controller.update(sample(20)),true);
});

test('blocked samples cannot rearm even when outside the doorway',async()=>{
 const {createCottageDoorway}=await modulePromise,controller=createCottageDoorway();
 assert.equal(controller.update(sample(100,{blocked:true})),false);
 assert.equal(controller.update(sample(20)),false);
 controller.update(sample(100));
 assert.equal(controller.update(sample(50,{blocked:true})),false);
 assert.equal(controller.update(sample(20)),false);
 controller.update(sample(100));assert.equal(controller.update(sample(20)),true);
});

test('relocating the house onto a person does not reuse the previous door arming',async()=>{
 const {createCottageDoorway}=await modulePromise,controller=createCottageDoorway();
 const movingDoor={...door};
 controller.update(sample(100,{door:movingDoor}));
 movingDoor.x=2808;movingDoor.y=1272;
 assert.equal(controller.update({position:{...movingDoor},door:movingDoor}),false);
 assert.equal(controller.update({position:{...movingDoor},door:movingDoor}),false);
 assert.equal(controller.update({position:{x:movingDoor.x,y:movingDoor.y+71},door:movingDoor}),false);
 assert.equal(controller.update({position:{x:movingDoor.x,y:movingDoor.y+36},door:{...movingDoor}}),true);
});

test('door movement also discards arming when the person remains in the hysteresis band',async()=>{
 const {createCottageDoorway}=await modulePromise,controller=createCottageDoorway();
 controller.update(sample(100));
 const shifted={x:door.x+1,y:door.y};
 assert.equal(controller.update({position:{x:shifted.x,y:shifted.y+50},door:shifted}),false);
 assert.equal(controller.update({position:shifted,door:shifted}),false);
});

test('entry radius is inclusive while rearming requires strictly beyond 70px',async()=>{
 const {createCottageDoorway,COTTAGE_DOORWAY_ENTER_RADIUS,COTTAGE_DOORWAY_REARM_RADIUS}=await modulePromise;
 assert.equal(COTTAGE_DOORWAY_ENTER_RADIUS,36);assert.equal(COTTAGE_DOORWAY_REARM_RADIUS,70);
 const controller=createCottageDoorway(),epsilon=1e-7;
 controller.update(sample(70));assert.equal(controller.update(sample(36)),false);
 controller.update(sample(70+epsilon));
 assert.equal(controller.update(sample(36+epsilon)),false);
 assert.equal(controller.update(sample(36)),true);
 controller.update(sample(70-epsilon));assert.equal(controller.update(sample(36-epsilon)),false);
 controller.update(sample(70+epsilon));assert.equal(controller.update(sample(36-epsilon)),true);
});

test('door distance is radial and does not open at a square corner',async()=>{
 const {createCottageDoorway}=await modulePromise,controller=createCottageDoorway();
 controller.update(sample(100));
 assert.equal(controller.update({position:{x:door.x+30,y:door.y+30},door}),false);
 assert.equal(controller.update({position:{x:door.x+20,y:door.y+20},door}),true);
});

test('invalid samples fail closed and cannot leave stale entry arming',async()=>{
 const {createCottageDoorway}=await modulePromise;
 for(const invalid of [undefined,null,[],{},sample(10,{door:null}),sample(10,{position:{x:NaN,y:555}}),sample(10,{door:{x:525,y:Infinity}}),sample(10,{blocked:'false'}),{position:{x:1e308,y:0},door:{x:-1e308,y:0}}]){
  const controller=createCottageDoorway();controller.update(sample(100));
  assert.equal(controller.update(invalid),false);assert.equal(controller.update(sample(20)),false);
 }
});
