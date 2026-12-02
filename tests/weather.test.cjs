const {test}=require('node:test');const assert=require('node:assert/strict');
test('rain follows game days in warm seasons, never winter or real time',async()=>{
 const {weatherForDay}=await import('../game/weather.mjs');
 for(const season of ['spring','summer','autumn']){assert.equal(weatherForDay({year:1,season,day:6}),'rain');assert.equal(weatherForDay({year:1,season,day:7}),'clear')}
 assert.equal(weatherForDay({year:1,season:'winter',day:6}),'clear');assert.throws(()=>weatherForDay({year:0,season:'spring',day:6}),TypeError);
});
