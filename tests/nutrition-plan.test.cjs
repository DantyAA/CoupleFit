const test=require('node:test');
const assert=require('node:assert/strict');
test('goal estimates and exclusions',async()=>{
 const {nutritionPlan}=await import('../nutrition-plan.mjs');
 const calculate=changes=>nutritionPlan({height:165,weight:65,target:62,sex:'女',age:30,activity:1.375,date:'2027-03-07',...changes},'2026-12-07');
 assert.deepEqual(calculate(),{maintenance:1884,kcal:1627,days:90,protein:81,fat:54,carbs:203});
 assert.equal(calculate({target:65}).kcal,1884);
 assert.equal(calculate({target:68}).kcal,2141);
 assert.ok(calculate({sex:'男'}).kcal>1627);
 assert.ok(calculate({activity:1.55}).kcal>1627);
 for(const input of [{age:17},{target:48},{activity:''},{date:'2026-12-06'},{date:'2026-12-08'},{date:'2027-02-30'},{weight:''},{sex:''}]){
  assert.ok(calculate(input).error);
 }
 const {earliest}=calculate({date:'2026-12-08'});
 assert.ok(calculate({date:earliest}).kcal);
});
