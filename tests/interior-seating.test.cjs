const {test}=require('node:test');const assert=require('node:assert/strict');
test('source room seating selects nearest free seat, follows rotation and preserves room ownership',async()=>{
 const {createInteriorLayout}=await import('../game/interior-layout.mjs');const {planInteriorSeat}=await import('../game/interior-seating-host.mjs');
 const room=createInteriorLayout({homeId:'main-cottage'});room.nextId=3;room.furniture=[{id:'interior-1',kind:'chair',x:2,y:2,rotation:0},{id:'interior-2',kind:'bench',x:5,y:3,rotation:0}];const raw=JSON.stringify(room);
 const plan=args=>planInteriorSeat({room,actorId:'self',furnitureId:'interior-1',actorPosition:{x:2.5,y:3.5},...args});
 assert.equal(plan().direction,2);assert.deepEqual(plan().position,{x:2.5,y:2.5});
 assert.throws(()=>plan({occupied:[{actorId:'partner',seat:0}]}),/OCCUPIED_OR_TOO_FAR/);assert.throws(()=>plan({actorPosition:{x:.5,y:.5}}),/OCCUPIED_OR_TOO_FAR/);
 const bench=plan({furnitureId:'interior-2',actorPosition:{x:5.5,y:4.5},occupied:[{actorId:'partner',seat:0}]});assert.equal(bench.seat,1);assert.deepEqual(bench.position,{x:6.5,y:3.5});
 assert.throws(()=>plan({furnitureId:'interior-2',actorPosition:{x:5.5,y:4.5},occupied:[{actorId:'partner',seat:0},{actorId:'other',seat:1}]}),/OCCUPIED_OR_TOO_FAR/);
 assert.equal(JSON.stringify(room),raw);room.furniture[1].rotation=90;const side=plan({furnitureId:'interior-2',actorPosition:{x:5.5,y:5.5}});assert.equal(side.direction,1);assert.equal(side.seat,1);assert.deepEqual(side.position,{x:5.5,y:4.5});
});
