const test=require('node:test');
const assert=require('node:assert/strict');
const scoreModule=import('../daily-score.mjs');
function report(sleep, intake){
 const mealRecordStatus=Object.fromEntries(['breakfast','lunch','dinner'].map(k=>[k,{photoCount:1}]));
 return {sleep,mealRecordStatus,weightPhotoCount:1,measurement:{weight:65,unit:'kg'},
  energyExpenditure:{mode:'total',totalMin:1800,totalMax:2000},
  mealEnergy:Object.keys(mealRecordStatus).map(kind=>({kind,result:{minKcal:intake/3,maxKcal:intake/3}}))};
}
test('small differences in recorded hours produce small differences in score',async()=>{
 const {dailyScore}=await scoreModule;
 assert.equal(dailyScore(report(6.8,1900)).label,'99.00/100');
 assert.equal(dailyScore(report(6.9,1900)).label,'99.50/100');
 assert.match(dailyScore(report(6.93,1900)).formula,/25.00 \+ 34.65 \+ 40.00 = 99.65/);
 assert.equal(dailyScore(report(7,1900)).label,'100.00/100');
});
test('a large deficit does not outscore maintenance and missing kcal does not count as zero',async()=>{
 const {dailyScore}=await scoreModule;
 assert.equal(dailyScore(report(7,1140)).label,'70.00/100');
 const unknown=report(7,1900);
 unknown.mealEnergy.pop();
 assert.equal(dailyScore(unknown).label,'60.00/60（可计算项）');
 assert.equal(dailyScore(unknown).parts[2].points,null);
});
test('existing body weight feeds the energy fallback when watch expenditure is absent',async()=>{
 const {dailyScore}=await scoreModule;
 const row=report(7,1900);
 row.energyExpenditure={mode:'unknown',activityRecorded:false};
 assert.equal(dailyScore(row).available,100);
 assert.match(dailyScore(row).parts[2].basis,/全天消耗/);
});
