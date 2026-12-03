const {test}=require('node:test');
const assert=require('node:assert/strict');
const load=()=>import('../game/ported/world-date.mjs');
test('all 112 dates round-trip, stay immutable, and advance across years',async()=>{
 const d=await load();
 for(const year of [1,2,100,Number.MAX_SAFE_INTEGER])for(let index=0;index<112;index++){
  const date={year,season:['spring','summer','autumn','winter'][Math.floor(index/28)],day:index%28+1};
  Object.freeze(date);
  const ordinal=(BigInt(year)-1n)*112n+BigInt(index);
  assert.equal(d.totalDaysBigInt(date),ordinal);
  assert.deepEqual(d.dateFromTotalDays(ordinal),date);
  assert.equal(d.gameWeekday(date),(index+1)%7);
  assert.equal(d.compareGameDates(date,{...date}),0);
  if(year!==Number.MAX_SAFE_INTEGER||index!==111){
   const next=d.advanceGameDate(date);
   assert.equal(d.totalDaysBigInt(next),ordinal+1n);
   assert.equal(d.compareGameDates(date,next),-1);
   assert.equal(d.compareGameDates(next,date),1);
   assert.deepEqual(d.advanceGameDate(next,-1),date);
  }
 }
});
test('source ordinals and Sunday week boundaries are zero based',async()=>{
 const d=await load();
 assert.deepEqual(d.dateFromTotalDays(0),{year:1,season:'spring',day:1});
 assert.deepEqual(d.gameWeeks(d.dateFromTotalDays(0)),{weeks:0n,sundayWeeks:0n});
 assert.deepEqual(d.gameWeeks(d.dateFromTotalDays(6)),{weeks:0n,sundayWeeks:1n});
 assert.deepEqual(d.gameWeeks(d.dateFromTotalDays(7)),{weeks:1n,sundayWeeks:1n});
 assert.deepEqual(d.dateFromTotalDays(56),{year:1,season:'autumn',day:1});
});
test('weekday helper preserves source int32 parsing without weakening date validation',async()=>{
 const d=await load();
 for(const [text,expected] of [['Mon',1],['mONDAY',1],['Sunday',0],['28',0],['29',1],[' -1 ',-1],['+7',0],['-2147483648',-2],['2147483648',null],[' Mon ',null],['',null],[null,null]])assert.equal(d.parseGameWeekday(text),expected);
 for(const date of [{year:0,season:'spring',day:1},{year:1,season:'fall',day:1},{year:1,season:'spring',day:29},{year:1.5,season:'spring',day:1}])assert.throws(()=>d.totalDaysBigInt(date),TypeError);
});
test('date limits reject overflow instead of rounding huge year ordinals',async()=>{
 const d=await load(),last={year:Number.MAX_SAFE_INTEGER,season:'winter',day:28};
 assert.throws(()=>d.advanceGameDate(last),RangeError);
 assert.throws(()=>d.totalDays(last),RangeError);
 assert.throws(()=>d.dateFromTotalDays(-1),RangeError);
 assert.throws(()=>d.dateFromTotalDays(Number.MAX_SAFE_INTEGER+1),TypeError);
 assert.throws(()=>d.advanceGameDate(d.dateFromTotalDays(0),-1),RangeError);
 assert.throws(()=>d.advanceGameDate(last,0.5),TypeError);
});
test('live garden and resource clocks agree with shared date and preserve their error types',async()=>{
 const d=await load(),{gardenDay}=await import('../game/garden-rules.mjs'),{resourceDay}=await import('../game/building-store.mjs');
 for(let i=0;i<224;i++){
  const date=d.dateFromTotalDays(i);
  assert.equal(gardenDay(date),i);assert.equal(resourceDay(date),i);
 }
 const huge={year:Number.MAX_SAFE_INTEGER,season:'spring',day:1};
 assert.throws(()=>gardenDay(huge),TypeError);
 assert.throws(()=>resourceDay(huge),error=>error.code==='INVALID_DAY');
});
