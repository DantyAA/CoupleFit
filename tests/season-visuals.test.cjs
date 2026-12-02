const {test}=require('node:test');
const assert=require('node:assert/strict');
let seasonalAtmosphere;
test.before(async()=>({seasonalAtmosphere}=await import('../game/season-visuals.mjs')));

test('seasons supply distinct bounded ambience without a full-screen tint',()=>{
  for(const [season,kind] of Object.entries({spring:'petal',summer:'leaf',autumn:'leaf',winter:'snow'})) {
    const particles=seasonalAtmosphere({season,width:390,height:844,timeMs:500});
    assert.ok(particles.length>0&&particles.length<=28);
    assert.ok(particles.every(p=>p.kind===kind&&p.x>=0&&p.x<390&&p.y>=0&&p.y<844&&p.alpha>0&&p.alpha<1&&p.size>0));
  }
  assert.notEqual(seasonalAtmosphere({season:'summer',width:390,height:844})[0].color,seasonalAtmosphere({season:'autumn',width:390,height:844})[0].color);
});
test('frames are repeatable and depend on elapsed time',()=>{
  const args={season:'spring',width:390,height:844,timeMs:3500};
  assert.deepEqual(seasonalAtmosphere(args),seasonalAtmosphere(args));
  assert.notDeepEqual(seasonalAtmosphere(args),seasonalAtmosphere({...args,timeMs:4500}));
});
test('motion preference disables ambient motion',()=>{
  assert.deepEqual(seasonalAtmosphere({season:'winter',width:390,height:844,reducedMotion:true}),[]);
});
test('rejects unknown seasons, invalid viewport and invalid times',()=>{
  for(const args of [{season:'foo',width:10,height:10},{season:'spring',width:0,height:10},{season:'spring',width:10,height:Infinity},{season:'spring',width:10,height:10,timeMs:-1}])
    assert.throws(()=>seasonalAtmosphere(args),RangeError);
});
