const {test}=require('node:test');
const assert=require('node:assert/strict');
const functions=import('../game/pet-farm-wish.mjs');

async function setup() {
  const {createFarmWishBook,FARM_WISH_KEY}=await functions;
  const map=new Map();
  const storage={getItem:key=>map.get(key)??null,setItem:(key,value)=>map.set(key,value)};
  const book=createFarmWishBook(storage);
  return {book,storage,map,key:FARM_WISH_KEY,createFarmWishBook};
}

test('a farm wish can be paused, switched, and completed from actual saved memories',async()=>{
  const {book,storage,createFarmWishBook}=await setup();
  assert.equal(book.read().active,null);
  book.apply({type:'choose',id:'garden',expectedRevision:0});
  assert.throws(()=>book.apply({type:'finish',id:'garden',expectedRevision:1,readMemories:()=>['first_hello']}),/真实的陪伴瞬间/);
  assert.equal(book.read().revision,1);
  book.apply({type:'pause',expectedRevision:1});
  book.apply({type:'choose',id:'harvest',expectedRevision:2});
  book.apply({type:'choose',id:'garden',expectedRevision:3});
  const finished=book.apply({
    type:'finish',id:'garden',expectedRevision:4,
    readMemories:()=>['first_hello','garden_beginning']
  });
  assert.equal(finished.active,null);
  assert.deepEqual(finished.finished,['garden']);
  assert.deepEqual(createFarmWishBook(storage).read(),finished);
  assert.throws(()=>book.apply({type:'choose',id:'garden',expectedRevision:5}),/已完成/);
});

test('a stale wish cannot overwrite a different choice and damaged records are preserved',async()=>{
  const {book,map,key}=await setup();
  book.apply({type:'choose',id:'harvest',expectedRevision:0});
  assert.throws(()=>book.apply({type:'choose',id:'garden',expectedRevision:0}),/其他页面更新/);
  assert.equal(book.read().active,'harvest');

  map.set(key,'{"version":15}');
  assert.throws(()=>book.apply({type:'pause',expectedRevision:1}),/原内容已保留/);
  assert.equal(map.get(key),'{"version":15}');
});
