const {test}=require('node:test');const assert=require('node:assert/strict');
test('rain follows game days in warm seasons, never winter or real time',async()=>{
 const {weatherForDay}=await import('../game/weather.mjs');
 for(const season of ['spring','summer','autumn']){assert.equal(weatherForDay({year:1,season,day:6}),'rain');assert.equal(weatherForDay({year:1,season,day:7}),'clear')}
 assert.equal(weatherForDay({year:1,season:'winter',day:6}),'clear');assert.throws(()=>weatherForDay({year:0,season:'spring',day:6}),TypeError);
});
test('forecast handles season and year boundaries without changing input',async()=>{
 const {nextWeather}=await import('../game/weather.mjs');const day={year:1,season:'spring',day:5};assert.deepEqual(nextWeather(day),{year:1,season:'spring',day:6,weather:'rain'});assert.deepEqual(day,{year:1,season:'spring',day:5});
 assert.deepEqual(nextWeather({year:1,season:'winter',day:28}),{year:2,season:'spring',day:1,weather:'clear'});assert.equal(nextWeather({year:Number.MAX_SAFE_INTEGER,season:'winter',day:28}),null);
});
