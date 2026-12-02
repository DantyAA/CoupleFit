const {test}=require('node:test');const assert=require('node:assert/strict');
test('crop appearance follows completed growth, not same-day watering',async()=>{
 const {cropPresentation}=await import('../game/crop-presentation.mjs');
 for(const crop of ['carrot','strawberry','pumpkin']){
  const required=crop==='pumpkin'?3:2;
  for(let n=0;n<=required;n++){
   const dry=cropPresentation({crop,watered:n,wateredToday:false}),wet=cropPresentation({crop,watered:n,wateredToday:true});
   assert.equal(dry.texture,n===0?'seedling':n===required?crop:`${crop}-young`);
   assert.equal(dry.texture,wet.texture);assert.equal(dry.width,wet.width);assert.notEqual(dry.soilTint,wet.soilTint);
   assert.equal(dry.indicator,n===required?'ready':'needs-water');
   assert.equal(wet.indicator,n===required?'ready':null);
  }
 }
 assert(cropPresentation({crop:'pumpkin',watered:2,wateredToday:false}).width>cropPresentation({crop:'pumpkin',watered:1,wateredToday:false}).width);
 for(const plot of [{crop:'carrot',watered:3,wateredToday:false},{crop:'bad',watered:1,wateredToday:false},{crop:'pumpkin',watered:1}])assert.throws(()=>cropPresentation(plot),TypeError);
});
