const {test}=require('node:test');
const assert=require('node:assert/strict');
const care=require('../pet-care.js');
test('old pets migrate without replacing name or unknown data',()=>{
 const raw={name:'旧名字',legacy:'keep'};const pet=care.normalize(raw,'默认','rabbit');
 assert.equal(pet.name,'旧名字');assert.equal(pet.legacy,'keep');assert.equal(pet.cleanliness,70);assert.deepEqual(raw,{name:'旧名字',legacy:'keep'});
});
test('care benefits once per day and action, without click farming or duplicate memories',()=>{
 let pet=care.normalize({},'合成宠物','cat');
 pet=care.care(pet,'pat','2026-12-02').pet;
 for(let i=0;i<100;i++){const result=care.care(pet,'pat','2026-12-02');assert.equal(result.gained,false);pet=result.pet;}
 assert.equal(pet.affinity,3);assert.equal(pet.memories.length,1);
 const bath=care.care(pet,'bath','2026-12-02');assert.equal(bath.gained,true);assert.equal(bath.pet.cleanliness,82);
 assert.equal(care.care(bath.pet,'pat','2026-12-03').pet.affinity,8);
});
test('each adopted pet keeps its own care and serialization does not decay offline',()=>{
 const first=care.care(care.normalize({},'一号','rabbit'),'bath','2026-12-02').pet;
 const second=care.normalize({},'二号','cat');assert.equal(second.affinity,0);
 const restored=care.normalize(JSON.parse(JSON.stringify(first)),'','rabbit');assert.deepEqual(restored,first);
 assert.equal(care.care(restored,'rest','2027-12-02').pet.cleanliness,82);
});
test('values stay bounded and corrupt numbers recover',()=>{
 let pet=care.normalize({affinity:999,mood:NaN,cleanliness:-8},'测试','cat');
 assert.equal(pet.affinity,100);assert.equal(pet.mood,65);assert.equal(pet.cleanliness,0);
 for(const action of Object.keys(care.actions))pet=care.care(pet,action,'2026-12-02').pet;
 assert.ok(pet.mood<=100);assert.equal(pet.affinity,100);assert.throws(()=>care.care(pet,'unknown','2026-12-02'));
});
