const test=require('node:test');
const assert=require('node:assert/strict');
const scoreModule=import('../daily-score.mjs');
function report(sleep,intake){
 const mealRecordStatus=Object.fromEntries(['breakfast','lunch','dinner'].map(k=>[k,{photoCount:1}]));
 return {sleep,mealRecordStatus,weightPhotoCount:1,measurement:{weight:65,unit:'kg'},
  energyExpenditure:{mode:'total',totalMin:1800,totalMax:2000},
  analysis:{judgment:{nutrition:{score:80.25,basis:'蔬果和豆类都有记录'},activity:{score:null,basis:'未填运动'},context:{score:82.5,basis:'作息和三餐安排稳定'}}},
  mealEnergy:Object.keys(mealRecordStatus).map(kind=>({kind,result:{minKcal:intake/3,maxKcal:intake/3}}))};
}
test('continuous sleep and AI scores use their declared weights',async()=>{
 const {dailyScore}=await scoreModule;
 const first=dailyScore(report(6.8,1900)),second=dailyScore(report(6.9,1900));
 assert.equal(first.parts.find(part=>part.label==='主睡时长').points,5.83);
 assert.equal(second.parts.find(part=>part.label==='主睡时长').points,5.91);
 assert.equal(first.parts.find(part=>part.label==='摄入与营养质量').points,9.63);
 assert.match(first.formula,/9\.63/);
 assert.equal(first.available,26);
});
test('main sleep uses actual timestamps and regularity uses personal history across midnight',async()=>{
 const {dailyScore}=await scoreModule;
 const row=report(9,1900);
 row.sleepSessions=[{kind:'night',start:'2026-12-07T23:50',end:'2026-12-08T06:50'},{kind:'nap',start:'2026-12-08T13:00',end:'2026-12-08T15:00'}];
 const prior=[{sleepSessions:[{kind:'night',start:'2026-12-07T00:05',end:'2026-12-07T07:05'}]},{sleepSessions:[{kind:'night',start:'2026-12-06T00:10',end:'2026-12-06T07:10'}]}];
 const score=dailyScore(row,prior);
 assert.equal(score.parts.find(part=>part.label==='主睡时长').points,6);
 assert.match(score.parts.find(part=>part.label==='主睡时长').basis,/7\.00 小时/);
 assert.equal(score.parts.find(part=>part.label==='入睡规律').points,2);
 assert.equal(score.parts.find(part=>part.label==='起床规律').points,2);
});
test('large deficits do not outscore maintenance and missing evidence does not count as zero',async()=>{
 const {dailyScore}=await scoreModule;
 assert.ok(dailyScore(report(7,1140)).points<dailyScore(report(7,1900)).points);
 assert.ok(dailyScore(report(7,1710)).points>dailyScore(report(7,1900)).points);
 assert.equal(dailyScore(report(7,1710)).parts.reduce((sum,p)=>sum+p.max,0),100);
 const unknown=report(7,1900);
 unknown.mealEnergy.pop();
 assert.equal(dailyScore(unknown).parts.find(p=>p.label==='减脂能量匹配').points,null);
 assert.equal(dailyScore(unknown).available,18);
});
test('weight alone never creates an energy score',async()=>{
 const {dailyScore}=await scoreModule;
 const row=report(7,1900);
 row.energyExpenditure={mode:'unknown',activityRecorded:false};
 assert.equal(dailyScore(row).parts.find(p=>p.label==='减脂能量匹配').available,0);
 assert.match(dailyScore(row).parts.find(p=>p.label==='减脂能量匹配').basis,/全天消耗/);
});

test('body trends account for 55 points and require two windows of paired measurements',async()=>{
 const {dailyScore}=await scoreModule;
 const today={day:'2026-12-08',measurement:{weight:79.5,unit:'kg',bodyFat:24.5}};
 const sample=(day,weight,bodyFat)=>({day,measurement:{weight,unit:'kg',bodyFat}});
 const prior=[sample('2026-12-07',79.5,24.5),sample('2026-12-06',79.5,24.5),
  sample('2026-11-30',80,25),sample('2026-11-29',80,25),sample('2026-11-28',80,25)];
 assert.equal(dailyScore(today,prior).available,55);
 assert.equal(dailyScore(today,prior).parts[0].max,40);
 assert.equal(dailyScore(today,prior).parts[1].max,15);
 assert.equal(dailyScore(today,prior.slice(0,4)).parts[0].points,null);
});

test('partial scores normalize to 100 without changing evidence weights',async()=>{
 const {dailyScore}=await scoreModule;
 const score=dailyScore(report(7,1900));
 assert.equal(score.available,26);assert.equal(score.points,22.30);
 assert.equal(score.percent,85.77);assert.equal(score.label,'85.77/100');
 assert.match(score.normalization,/22.30 ÷ 26 × 100 = 85.77/);
 const empty=dailyScore({});assert.equal(empty.percent,null);assert.equal(empty.available,0);
 assert.equal(empty.label,'暂无参考分');
 const full=report(7,1710);full.analysis.judgment.nutrition.score=100;full.analysis.judgment.context.score=100;
 assert.equal(dailyScore(full).percent,100);
});

test('deficit tolerance, capped relative exercise and recovery',async()=>{
 const {dailyScore}=await scoreModule;
 const points=(r,label)=>dailyScore(r).parts.find(p=>p.label===label).points;
 assert.equal(points(report(7,1520),'减脂能量匹配'),8);
 assert.equal(points(report(7,1330),'减脂能量匹配'),6);
 const exercise=(kcal,base=2000)=>{
  const r=report(7,1800);
  r.analysis.judgment.activity={score:80,basis:'合成训练或主动恢复'};
  r.energyExpenditure={mode:'split',naturalMin:base,naturalMax:base,exerciseMin:kcal,exerciseMax:kcal};
  return points(r,'运动与恢复');
 };
 assert.equal(exercise(200),12);
 assert.equal(exercise(270,1500),exercise(360));
 assert.equal(exercise(10),exercise(0));
 assert.equal(exercise(400),13.6);
 assert.equal(exercise(800),exercise(400));
 assert.equal(exercise(0),12);
});

test('single-domain days stay unranked and trends do not affect execution',async()=>{
 const {dailyScore}=await scoreModule;
 assert.equal(dailyScore({sleep:8}).percent,null);
 const rows=Array.from({length:7},(_,i)=>({...report(7,1700),day:'2026-12-0'+(i+1),measurement:{weight:70,unit:'kg',bodyFat:22}}));
 const before=dailyScore(rows[6]),after=dailyScore(rows[6],rows.slice(0,6));
 assert.equal(before.dailyPercent,after.dailyPercent);
 assert.equal(before.trendPoints,null);
 assert.equal(after.available,after.dailyMax+55);
 assert.match(after.parts[0].basis,/初步趋势/);
 const missing=report(7,1700);
 missing.mealRecordStatus.snack={notes:'recorded'};
 assert.equal(dailyScore(missing).percent,null);
});
