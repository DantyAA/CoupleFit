const {test}=require('node:test');const assert=require('node:assert/strict');
const farm={pet:{interactions:0},plots:{},inventory:{carrot:0,strawberry:0,pumpkin:0},dishes:{carrot_soup:0,strawberry_jam:0}};
function memory(raw=null){const data=new Map();if(raw!==null)data.set('couplefit-island-memories-v1',raw);return {getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)}}
test('moments require actual farm state and remain saved after the condition changes',async()=>{
 const {createIslandMemories}=await import('../game/island-memories.mjs');const storage=memory(),journal=createIslandMemories({storage});
 assert.throws(()=>journal.save('first_hello',{farm,expectedRevision:0}),/还没有发生/);assert.equal(storage.getItem('couplefit-island-memories-v1'),null);
 const visited=structuredClone(farm);visited.pet.interactions=1;let state=journal.save('first_hello',{farm:visited,expectedRevision:0});assert.deepEqual(state.saved,['first_hello']);
 assert.deepEqual(journal.load().saved,['first_hello']);assert.throws(()=>journal.save('garden_beginning',{farm,expectedRevision:0}),/已变化/);
 const planted=structuredClone(farm);planted.plots.x={crop:'carrot'};state=journal.save('garden_beginning',{farm:planted,expectedRevision:1});assert.deepEqual(state.saved,['first_hello','garden_beginning']);
});
test('corrupt records, unknown entries and storage failures do not overwrite data',async()=>{
 const {createIslandMemories}=await import('../game/island-memories.mjs');const corrupt=memory('{bad'),journal=createIslandMemories({storage:corrupt});assert.throws(()=>journal.load(),/原内容已保留/);assert.throws(()=>journal.save('first_hello',{farm,expectedRevision:0}));assert.equal(corrupt.getItem('couplefit-island-memories-v1'),'{bad');
 const broken={getItem:()=>null,setItem:()=>{throw Error('full')}};assert.throws(()=>createIslandMemories({storage:broken}).save('first_hello',{farm:{...farm,pet:{interactions:1}},expectedRevision:0}),/未保存/);
});
test('observed moments remain available after a crop is removed, without rewriting saved keepsakes',async()=>{
 const {createIslandMemories,ISLAND_MEMORY_EVENTS_KEY}=await import('../game/island-memories.mjs');const storage=memory(),journal=createIslandMemories({storage});
 journal.observe('garden_beginning');journal.observe('garden_beginning');assert.deepEqual(journal.load().observed,['garden_beginning']);assert.equal(JSON.parse(storage.getItem(ISLAND_MEMORY_EVENTS_KEY)).revision,1);
 const result=journal.save('garden_beginning',{farm,expectedRevision:0});assert.deepEqual(result.saved,['garden_beginning']);assert.deepEqual(journal.load().saved,['garden_beginning']);
});
test('damaged observed events remain untouched',async()=>{
 const {createIslandMemories,ISLAND_MEMORY_EVENTS_KEY}=await import('../game/island-memories.mjs');const storage=memory();storage.setItem(ISLAND_MEMORY_EVENTS_KEY,'{bad');const journal=createIslandMemories({storage});assert.throws(()=>journal.observe('first_hello'),/原内容已保留/);assert.equal(storage.getItem(ISLAND_MEMORY_EVENTS_KEY),'{bad');
});
